/**
 * Last step of `npm run build`: writes the whole page into dist/index.html (search engines, AI
 * assistants and link previews read the text without running any JavaScript; React then takes
 * the page over), plus 404.html, robots.txt, sitemap.xml (with every photo of the page, for
 * Google Images) and site.webmanifest.
 *
 * Environment (set by GitHub Actions): SITE_URL, e.g. https://squelinki.github.io/portfolio,
 * and BASE_PATH, e.g. /portfolio.
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const ssrEntry = join(root, 'dist-ssr', 'entry-server.js');
const siteUrl = (process.env.SITE_URL ?? '').replace(/\/+$/, '');
const base = `${(process.env.BASE_PATH ?? '').replace(/\/+$/, '')}/`;
const site = JSON.parse(readFileSync(join(root, 'content', 'site.json'), 'utf8'));
const indexing = site.seo.indexing !== false;
const today = new Date().toISOString().slice(0, 10);
const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

if (!existsSync(ssrEntry)) throw new Error('dist-ssr/entry-server.js introuvable : lance `npm run build`.');
const { render } = await import(pathToFileURL(ssrEntry).href);

// 1. The page, pre-rendered.
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const marker = '<div id="root"></div>';
if (!template.includes(marker)) throw new Error('dist/index.html : <div id="root"></div> introuvable.');
const app = render();
if (!app.includes('<h1')) throw new Error('Pré-rendu : le titre principal (h1) manque.');

// Fonts of the first screen, requested at once (no late swap of the big title).
const assets = existsSync(join(dist, 'assets')) ? readdirSync(join(dist, 'assets')) : [];
const preloads = ['rubik-700', 'noto-sans-400']
  .map((name) => assets.find((file) => file.startsWith(`${name}-`) && /\.woff2?$/.test(file)))
  .filter(Boolean)
  .map((file) => `<link rel="preload" href="${base}assets/${file}" as="font" type="font/${file.endsWith('2') ? 'woff2' : 'woff'}" crossorigin />`)
  .join('\n    ');

let html = template.replace(marker, () => `<div id="root">${app}</div>`);
if (preloads) html = html.replace('</title>', () => `</title>\n    ${preloads}`);
writeFileSync(join(dist, 'index.html'), html);

// 2. 404 page (GitHub Pages serves it for any unknown address).
writeFileSync(
  join(dist, '404.html'),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Not on the programme · ${escapeHtml(site.name)}</title>
    <link rel="icon" type="image/png" href="${base}icons/favicon-48.png" />
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 2rem;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #fff;
        background: radial-gradient(60rem 30rem at 80% 0%, rgb(255 138 160 / 0.22), transparent 60%),
          linear-gradient(160deg, #0b1f45, #06122c); }
      main { max-width: 34rem; text-align: center; }
      p.slot { display: inline-block; margin: 0 0 1.4rem; padding: 0.35rem 0.8rem; border-radius: 99px;
        background: rgb(255 255 255 / 0.1); font: 700 0.8rem ui-monospace, monospace; letter-spacing: 0.08em; }
      h1 { margin: 0 0 1rem; font-size: clamp(2rem, 6vw, 3.2rem); line-height: 1.05; }
      a { display: inline-block; margin-top: 1.6rem; padding: 0.85rem 1.5rem; border-radius: 99px; color: #06122c;
        background: linear-gradient(90deg, #8db4fd, #ff8aa0); font-weight: 700; text-decoration: none; }
      a:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main>
      <p class="slot">404 · LOST BACKSTAGE</p>
      <h1>This page is not on the programme.</h1>
      <p>The address may have changed. Everything is on the main page.</p>
      <a href="${base}">Back to the doors</a>
    </main>
  </body>
</html>
`,
);

// 3. robots.txt and sitemap.xml (the sitemap needs the public address: given by GitHub Actions).
// The sitemap lists every photo of the pre-rendered page (the <img> tags), so Google Images finds
// them all with the page they belong to.
const robots = indexing
  ? `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`
  : 'User-agent: *\nDisallow: /\n';
writeFileSync(join(dist, 'robots.txt'), robots);
let imageCount = 0;
if (siteUrl && indexing) {
  const origin = new URL(siteUrl).origin;
  const images = [
    ...new Set(
      [...app.matchAll(/<img\b[^>]*?\ssrc="([^"]+)"/g)]
        .map((match) => match[1].replace(/&amp;/g, '&'))
        .filter((src) => !src.startsWith('data:'))
        .map((src) => (/^https?:/.test(src) ? src : `${origin}${src.startsWith('/') ? '' : '/'}${src}`)),
    ),
  ];
  imageCount = images.length;
  const imageTags = images.map((src) => `\n    <image:image>\n      <image:loc>${escapeHtml(src)}</image:loc>\n    </image:image>`).join('');
  writeFileSync(
    join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${escapeHtml(`${siteUrl}/`)}</loc>
    <lastmod>${today}</lastmod>${imageTags}
  </url>
</urlset>
`,
  );
}

// 4. Web app manifest (name and icons when the site is added to a home screen).
writeFileSync(
  join(dist, 'site.webmanifest'),
  `${JSON.stringify(
    {
      name: `${site.name} · Portfolio`,
      short_name: site.name,
      description: site.seo.description,
      lang: 'en',
      start_url: base,
      scope: base,
      display: 'browser',
      background_color: '#06122c',
      theme_color: '#06122c',
      icons: [
        { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
        { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
        { src: `${base}icons/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  )}\n`,
);

rmSync(join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(
  `✓ Pré-rendu : ${Math.round(html.length / 1024)} Ko de HTML${siteUrl ? ` pour ${siteUrl}/` : ''}, 404.html, robots.txt${
    siteUrl && indexing ? `, sitemap.xml (${imageCount} photo${imageCount > 1 ? 's' : ''})` : ''
  }, site.webmanifest.`,
);
