/**
 * Checks the content files (content/*.json) against the Pages CMS schema (.pages.yml) before
 * every build: a missing text, a wrong type, a photo that is not in public/media or a key the
 * CMS does not know stops the build with a clear message. On GitHub, the site then simply stays
 * on its previous version: a bad edit never breaks the live site.
 *
 * Usage: node scripts/content-check.mjs   (the build runs it automatically)
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const TEXT_TYPES = new Set(['string', 'text', 'rich-text', 'code', 'date', 'uuid']);
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  value === '' ||
  value === false ||
  (Array.isArray(value) && value.every(isEmpty)) ||
  (isObject(value) && Object.values(value).every(isEmpty));

/** Every "file" entry of the config, groups included. */
function fileEntries(items, out = []) {
  for (const item of items ?? []) {
    if (item.type === 'group') fileEntries(item.items, out);
    else if (item.type === 'file') out.push(item);
  }
  return out;
}

function mediaLibraries(media) {
  if (!media) return [];
  if (typeof media === 'string') return [{ name: 'default', input: media, output: `/${media}` }];
  return Array.isArray(media) ? media : [{ name: 'default', ...media }];
}

/**
 * @param {string} root repository folder
 * @returns {{ errors: string[], data: Record<string, unknown>, media: Set<string> }}
 */
export function checkContent(root) {
  const errors = [];
  const data = {};
  const media = new Set();
  const configPath = join(root, '.pages.yml');
  if (!existsSync(configPath)) return { errors: ['.pages.yml introuvable'], data, media };
  const config = YAML.parse(readFileSync(configPath, 'utf8'));
  const components = config.components ?? {};
  const libraries = mediaLibraries(config.media);

  const resolveField = (field, where) => {
    if (!field.component) return field;
    const base = components[field.component];
    if (!base) {
      errors.push(`${where} : composant « ${field.component} » absent de .pages.yml`);
      return { ...field, type: 'string' };
    }
    const { component: _unused, ...rest } = field;
    return { ...base, ...rest };
  };

  const checkMedia = (field, value, where) => {
    const name = field.options?.media;
    const library = name ? libraries.find((lib) => lib.name === name) : libraries[0];
    if (!library) {
      errors.push(`${where} : médiathèque « ${name} » absente de .pages.yml`);
      return;
    }
    const prefix = `${String(library.output).replace(/\/$/, '')}/`;
    if (!value.startsWith(prefix)) {
      errors.push(`${where} : « ${value} » devrait commencer par ${prefix}`);
      return;
    }
    const file = join(root, library.input, value.slice(prefix.length));
    if (!existsSync(file)) errors.push(`${where} : fichier introuvable (${library.input}/${value.slice(prefix.length)})`);
    const allowed = field.options?.extensions ?? library.extensions;
    const ext = value.split('.').pop()?.toLowerCase();
    if (allowed && ext && !allowed.map((e) => String(e).toLowerCase()).includes(ext)) {
      errors.push(`${where} : extension .${ext} non autorisée (${allowed.join(', ')})`);
    }
    media.add(value);
  };

  const checkOne = (field, value, where) => {
    const type = field.type;
    if (TEXT_TYPES.has(type)) {
      if (typeof value !== 'string') return errors.push(`${where} : texte attendu`);
      if (field.required && value.trim() === '') return errors.push(`${where} : obligatoire`);
      const pattern = typeof field.pattern === 'string' ? { regex: field.pattern } : field.pattern;
      if (pattern?.regex && value !== '' && !new RegExp(pattern.regex).test(value)) {
        errors.push(`${where} : « ${value} » — ${pattern.message ?? `format attendu ${pattern.regex}`}`);
      }
      return;
    }
    if (type === 'select') {
      const values = (field.options?.values ?? []).map((v) => (isObject(v) ? String(v.name ?? v.value) : String(v)));
      const list = field.options?.multiple ? value : [value];
      if (!Array.isArray(list)) return errors.push(`${where} : liste de choix attendue`);
      for (const item of list) if (!values.includes(String(item))) errors.push(`${where} : « ${item} » n’est pas un choix possible (${values.join(', ')})`);
      return;
    }
    if (type === 'image' || type === 'file') {
      const list = field.options?.multiple ? value : [value];
      if (!Array.isArray(list)) return errors.push(`${where} : liste de fichiers attendue`);
      for (const item of list) {
        if (typeof item !== 'string' || item === '') {
          if (field.required) errors.push(`${where} : fichier obligatoire`);
          continue;
        }
        checkMedia(field, item, where);
      }
      return;
    }
    if (type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) return errors.push(`${where} : nombre attendu`);
      if (field.options?.min !== undefined && value < field.options.min) errors.push(`${where} : minimum ${field.options.min}`);
      if (field.options?.max !== undefined && value > field.options.max) errors.push(`${where} : maximum ${field.options.max}`);
      return;
    }
    if (type === 'boolean') {
      if (typeof value !== 'boolean') errors.push(`${where} : oui/non attendu`);
      return;
    }
    if (type === 'object') {
      if (!isObject(value)) return errors.push(`${where} : groupe de champs attendu`);
      // Like Pages CMS: the fields of an optional group only count once the group has content.
      if (!field.required && isEmpty(value)) return;
      checkFields(field.fields ?? [], value, where);
      return;
    }
    errors.push(`${where} : type « ${type} » non pris en charge par ce contrôle`);
  };

  const checkFields = (fields, value, where) => {
    const known = new Set();
    for (const raw of fields) {
      const field = resolveField(raw, `${where} › ${raw.name}`);
      known.add(field.name);
      const path = `${where} › ${field.name}`;
      const item = value[field.name];
      if (item === undefined || item === null) {
        if (field.required) errors.push(`${path} : obligatoire`);
        continue;
      }
      if (field.list) {
        if (!Array.isArray(item)) {
          errors.push(`${path} : liste attendue`);
          continue;
        }
        const limits = isObject(field.list) ? field.list : {};
        if (limits.min !== undefined && item.length < limits.min) errors.push(`${path} : au moins ${limits.min} élément(s)`);
        if (limits.max !== undefined && item.length > limits.max) errors.push(`${path} : au plus ${limits.max} élément(s)`);
        if (field.required && item.length === 0) errors.push(`${path} : au moins un élément`);
        item.forEach((entry, index) => checkOne(field, entry, `${path} [${index + 1}]`));
      } else {
        checkOne(field, item, path);
      }
    }
    for (const key of Object.keys(value)) {
      if (!known.has(key)) errors.push(`${where} › ${key} : clé absente de .pages.yml (le CMS ne saurait pas l’éditer)`);
    }
  };

  for (const entry of fileEntries(config.content)) {
    const file = join(root, entry.path);
    if (!existsSync(file)) {
      errors.push(`${entry.path} : fichier introuvable`);
      continue;
    }
    let value;
    try {
      value = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
      errors.push(`${entry.path} : JSON illisible (${error.message})`);
      continue;
    }
    data[entry.path] = value;
    if (!isObject(value)) {
      errors.push(`${entry.path} : un objet JSON est attendu`);
      continue;
    }
    checkFields(entry.fields ?? [], value, entry.path);
  }
  return { errors, data, media };
}

/** Throws with every problem listed (used by the Vite build). */
export function assertContent(root) {
  const result = checkContent(root);
  if (result.errors.length) {
    throw new Error(
      `Contenu à corriger avant la mise en ligne (${result.errors.length}) :\n- ${result.errors.join('\n- ')}\n` +
        'Corrige ces champs dans Pages CMS (ou dans content/*.json), puis relance.',
    );
  }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const { errors, data, media } = checkContent(root);
  if (errors.length) {
    console.error(`✗ ${errors.length} problème(s) dans le contenu :\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`✓ Contenu valide : ${Object.keys(data).length} fichiers, ${media.size} médias.`);
}
