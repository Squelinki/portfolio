/**
 * Vite plugins of the portfolio.
 *
 * - siteContent(): checks content/*.json against .pages.yml before each build, serves the
 *   generated modules `virtual:media` (URL and size of every file of public/media, plus the web
 *   versions of the photos listed in public/media/web/manifest.json by scripts/web-images.py) and
 *   `virtual:qr` (QR code of the LinkedIn link), and writes the <head>: title, description,
 *   social cards, canonical URL, structured data (JSON-LD) for Google, icons.
 * - singleFile(): for the preview only, inlines everything into one HTML file that opens with
 *   a double-click.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { assertContent } from './content-check.mjs';
import { imageSize } from './image-size.mjs';

const require = createRequire(import.meta.url);

const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  ico: 'image/x-icon',
  mp4: 'video/mp4',
  webm: 'video/webm',
};
const IMAGE = /\.(jpe?g|png|webp|gif)$/i;
const VIRTUAL = { media: 'virtual:media', qr: 'virtual:qr' };
const resolved = (id) => `\0${id}`;

export const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Every /media/… path used by the content (the SEO image is only used in the <head>). */
function mediaPaths(value, out = new Set(), key = '') {
  if (key === 'seo') return out;
  if (typeof value === 'string') {
    if (value.startsWith('/media/')) out.add(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => mediaPaths(item, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) mediaPaths(v, out, k);
  }
  return out;
}

/** QR code of `url`, as rows of 0/1, read back with the ZXing decoder before use. */
export function qrRows(url) {
  const ZX = require('@zxing/library');
  const matrix = ZX.QRCodeEncoder.encode(url, ZX.QRCodeDecoderErrorCorrectionLevel.M, new Map()).getMatrix();
  const n = matrix.getWidth();
  const rows = [];
  for (let y = 0; y < n; y += 1) {
    let row = '';
    for (let x = 0; x < n; x += 1) row += matrix.get(x, y) === 1 ? '1' : '0';
    rows.push(row);
  }
  const scale = 4;
  const quiet = 4;
  const size = (n + quiet * 2) * scale;
  const lum = new Uint8ClampedArray(size * size).fill(255);
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1)
      if (rows[y][x] === '1')
        for (let dy = 0; dy < scale; dy += 1)
          for (let dx = 0; dx < scale; dx += 1) lum[((y + quiet) * scale + dy) * size + (x + quiet) * scale + dx] = 0;
  const bitmap = new ZX.BinaryBitmap(new ZX.HybridBinarizer(new ZX.RGBLuminanceSource(lum, size, size)));
  const decoded = new ZX.QRCodeReader().decode(bitmap).getText();
  if (decoded !== url) throw new Error(`QR code: relu « ${decoded} » au lieu de « ${url} »`);
  return rows;
}

/**
 * Web versions of the photos (written by scripts/web-images.py before the build, on GitHub).
 * @returns {Record<string, { width: number, height: number, variants: [number, string][], placeholder: string | null }>}
 */
export function readPictures(root) {
  const file = join(root, 'public', 'media', 'web', 'manifest.json');
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

/** Largest web version of a photo (what the page shows to search engines), or the original. */
export const largestPicture = (pictures, path) => pictures[path]?.variants.at(-1)?.[1] ?? path;

/** Name of a school without its city ("ESIEA, Ivry-sur-Seine" → "ESIEA"). */
const schoolName = (school) => String(school).split(',')[0].trim();

/** schema.org data for Google: a profile page about a person. */
export function structuredData({ content, siteUrl, buildDate, pictures = {} }) {
  const site = content['content/site.json'];
  const about = content['content/about.json'];
  const education = content['content/education.json'];
  const skills = content['content/skills.json'];
  const page = siteUrl ? `${siteUrl}/` : undefined;
  const absolute = (path) => (siteUrl && path ? `${siteUrl}${path}` : undefined);
  const portraitUrl = absolute(largestPicture(pictures, site.portrait));
  const portraitSize = pictures[site.portrait];
  const portrait = portraitUrl && {
    '@type': 'ImageObject',
    '@id': `${page}#portrait`,
    url: portraitUrl,
    contentUrl: portraitUrl,
    ...(portraitSize ? { width: portraitSize.width, height: portraitSize.height } : {}),
    caption: about?.portrait?.alt || site.name,
  };
  const schools = [...new Set([education.degree.school, ...education.earlier.map((item) => item.school)].map(schoolName))];
  const person = {
    '@type': 'Person',
    '@id': page ? `${page}#person` : '#person',
    name: site.name,
    givenName: site.firstName,
    familyName: site.lastName,
    jobTitle: site.role,
    description: site.seo.description,
    url: page,
    image: portrait || undefined,
    worksFor: { '@type': 'Organization', name: site.company },
    address: { '@type': 'PostalAddress', addressLocality: site.city },
    alumniOf: schools.map((name) => ({ '@type': 'EducationalOrganization', name })),
    knowsLanguage: skills.languages.map((language) => language.name),
    knowsAbout: skills.setlist,
    hasCredential: skills.certs.map((cert) => ({ '@type': 'EducationalOccupationalCredential', name: cert.name })),
    sameAs: [site.linkedin],
  };
  const graph = [
    {
      '@type': 'ProfilePage',
      '@id': page ? `${page}#page` : '#page',
      url: page,
      name: site.seo.title,
      description: site.seo.description,
      inLanguage: 'en',
      dateModified: buildDate,
      mainEntity: { '@id': person['@id'] },
      ...(portrait ? { primaryImageOfPage: { '@id': portrait['@id'] } } : {}),
    },
    person,
  ];
  if (page) graph.push({ '@type': 'WebSite', '@id': `${page}#website`, url: page, name: site.name, inLanguage: 'en' });
  return { '@context': 'https://schema.org', '@graph': graph };
}

/**
 * @param {{ root: string, preview: boolean, siteUrl?: string, base: string }} options
 *   siteUrl: public address of the site without the final / (GitHub Actions passes it).
 */
export function siteContent({ root, preview, siteUrl = '', base }) {
  let content = {};
  let media = new Set();
  let pictures = {};
  const load = () => {
    const result = assertContent(root);
    content = result.data;
    media = mediaPaths(content);
    pictures = readPictures(root);
    return result;
  };

  const mediaModule = () => {
    const sizes = {};
    const inline = {};
    const webVersions = {};
    for (const path of [...media].sort()) {
      const file = join(root, 'public', path);
      if (IMAGE.test(path)) {
        const size = imageSize(file);
        if (size) sizes[path] = [size.width, size.height];
      }
      // Web versions (not in the single-file preview, which inlines the originals).
      const picture = !preview && pictures[path];
      if (picture?.variants?.length) {
        sizes[path] = [picture.width, picture.height];
        webVersions[path] = { variants: picture.variants, placeholder: picture.placeholder ?? null };
      }
      if (preview) {
        const mime = MIME[path.split('.').pop().toLowerCase()] ?? 'application/octet-stream';
        inline[path] = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
      }
    }
    return [
      `const base = import.meta.env.BASE_URL;`,
      `const sizes = ${JSON.stringify(sizes)};`,
      `const inline = ${JSON.stringify(inline)};`,
      `const web = ${JSON.stringify(webVersions)};`,
      `const url = (path) => base + path.replace(/^\\//, '');`,
      `export function media(path) {`,
      `  if (!path) return '';`,
      `  if (/^(https?:|data:|blob:)/.test(path)) return path;`,
      `  return inline[path] ?? url(path);`,
      `}`,
      `export function mediaSize(path) {`,
      `  const size = path ? sizes[path] : undefined;`,
      `  return size ? { width: size[0], height: size[1] } : undefined;`,
      `}`,
      `export function picture(path) {`,
      `  const size = mediaSize(path) ?? { width: 1080, height: 720 };`,
      `  const entry = path ? web[path] : undefined;`,
      `  if (!entry) return { src: media(path), srcSet: undefined, placeholder: undefined, ...size };`,
      `  const variants = entry.variants;`,
      `  return {`,
      `    src: url(variants[variants.length - 1][1]),`,
      `    srcSet: variants.map(([w, file]) => url(file) + ' ' + w + 'w').join(', '),`,
      `    placeholder: entry.placeholder ?? undefined,`,
      `    ...size,`,
      `  };`,
      `}`,
    ].join('\n');
  };

  const headTags = () => {
    const site = content['content/site.json'];
    const seo = site.seo;
    const page = siteUrl ? `${siteUrl}/` : '';
    const tags = [];
    const meta = (attr, key, value) => value && tags.push(`<meta ${attr}="${key}" content="${escapeHtml(value)}" />`);
    tags.push(`<title>${escapeHtml(seo.title)}</title>`);
    meta('name', 'description', seo.description);
    meta('name', 'author', site.name);
    meta('name', 'robots', seo.indexing === false ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    if (page) tags.push(`<link rel="canonical" href="${escapeHtml(page)}" />`);
    meta('property', 'og:type', 'profile');
    meta('property', 'og:site_name', site.name);
    meta('property', 'og:title', seo.title);
    meta('property', 'og:description', seo.description);
    meta('property', 'og:locale', 'en_GB');
    meta('property', 'profile:first_name', site.firstName);
    meta('property', 'profile:last_name', site.lastName);
    meta('name', 'twitter:card', page ? 'summary_large_image' : 'summary');
    meta('name', 'twitter:title', seo.title);
    meta('name', 'twitter:description', seo.description);
    if (page) {
      const image = `${siteUrl}${seo.image}`;
      const size = imageSize(join(root, 'public', seo.image));
      meta('property', 'og:url', page);
      meta('property', 'og:image', image);
      if (size) {
        meta('property', 'og:image:width', String(size.width));
        meta('property', 'og:image:height', String(size.height));
      }
      meta('property', 'og:image:alt', seo.imageAlt);
      meta('name', 'twitter:image', image);
      meta('name', 'twitter:image:alt', seo.imageAlt);
    }
    // The CMS asks for the code alone, but a whole pasted <meta … content="…"> tag works too.
    const code = (value) => (/content\s*=\s*["']([^"']*)["']/i.exec(value ?? '')?.[1] ?? value ?? '').trim();
    meta('name', 'google-site-verification', code(seo.googleVerification));
    meta('name', 'msvalidate.01', code(seo.bingVerification));
    if (preview) {
      const icon = readFileSync(join(root, 'public', 'icons', 'favicon-48.png')).toString('base64');
      tags.push(`<link rel="icon" type="image/png" href="data:image/png;base64,${icon}" />`);
    } else {
      tags.push(`<link rel="icon" type="image/png" sizes="48x48" href="${base}icons/favicon-48.png" />`);
      tags.push(`<link rel="icon" type="image/png" sizes="192x192" href="${base}icons/icon-192.png" />`);
      tags.push(`<link rel="apple-touch-icon" href="${base}icons/apple-touch-icon.png" />`);
      tags.push(`<link rel="manifest" href="${base}site.webmanifest" />`);
    }
    tags.push(`<link rel="preconnect" href="https://cdn.jsdelivr.net" />`);
    // Date AND time, in UTC ("2026-12-17T08:47:44Z"): Search Console reads a date alone ("2026-12-17")
    // as an invalid datetime value for the ProfilePage "dateModified" (non-critical issue, 17/12/2026).
    const buildDate = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const data = structuredData({ content, siteUrl, buildDate, pictures });
    tags.push(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
    return tags.join('\n    ');
  };

  return {
    name: 'site-content',
    buildStart() {
      const { data, media: files } = load();
      this.info?.(`contenu valide : ${Object.keys(data).length} fichiers, ${files.size} médias`);
    },
    resolveId(id) {
      if (id === VIRTUAL.media || id === VIRTUAL.qr) return resolved(id);
      return null;
    },
    load(id) {
      if (id === resolved(VIRTUAL.media)) return mediaModule();
      if (id === resolved(VIRTUAL.qr)) {
        const rows = qrRows(content['content/site.json'].linkedin);
        return `export const qrLinkedIn = ${JSON.stringify(rows)};`;
      }
      return null;
    },
    transformIndexHtml(html) {
      return html.replace('<!--site-head-->', headTags());
    },
    // Dev server: an edit in content/ or public/media reloads the page with the new content.
    handleHotUpdate({ file, server }) {
      const normalized = file.replace(/\\/g, '/');
      if (!normalized.includes('/content/') && !normalized.includes('/public/media/') && !normalized.endsWith('.pages.yml')) return;
      try {
        load();
      } catch (error) {
        server.config.logger.error(String(error.message ?? error));
        return [];
      }
      for (const id of [resolved(VIRTUAL.media), resolved(VIRTUAL.qr)]) {
        const mod = server.moduleGraph.getModuleById(id);
        if (mod) server.moduleGraph.invalidateModule(mod);
      }
      server.ws.send({ type: 'full-reload' });
      return [];
    },
  };
}

/**
 * Produces a single self-contained HTML file (preview): JS, CSS, fonts and images are inlined.
 */
export function singleFile() {
  return {
    name: 'single-file',
    apply: 'build',
    enforce: 'post',
    // order 'post': after Vite's own bundle work (e.g. the preload helper of dynamic imports).
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const htmlFile = Object.values(bundle).find((item) => item.type === 'asset' && item.fileName.endsWith('.html'));
        if (!htmlFile || htmlFile.type !== 'asset') return;
        let html = String(htmlFile.source);

        for (const [key, item] of Object.entries(bundle)) {
          const name = item.fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          if (item.type === 'chunk') {
            // Escape sequences that would close the <script> tag too early.
            const code = item.code.replace(/<(\/script|!--)/gi, '\\x3C$1');
            const tag = new RegExp(`<script[^>]*src="[^"]*${name}"[^>]*></script>`);
            if (tag.test(html)) {
              html = html.replace(tag, () => `<script type="module">${code}</script>`);
              delete bundle[key];
            }
          } else if (item.fileName.endsWith('.css')) {
            const tag = new RegExp(`<link[^>]*href="[^"]*${name}"[^>]*>`);
            if (tag.test(html)) {
              html = html.replace(tag, () => `<style>${String(item.source)}</style>`);
              delete bundle[key];
            }
          } else if (item !== htmlFile) {
            const mime = MIME[item.fileName.split('.').pop()?.toLowerCase() ?? ''];
            if (mime && html.includes(item.fileName)) {
              const data = Buffer.from(item.source).toString('base64');
              html = html.split(`./${item.fileName}`).join(`data:${mime};base64,${data}`);
              delete bundle[key];
            }
          }
        }
        htmlFile.source = html;
      },
    },
  };
}
