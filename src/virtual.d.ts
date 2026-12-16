/** Modules generated at build time by the site-content plugin (scripts/vite-site.mjs). */
declare module 'virtual:media' {
  /** URL of a file from public/media (CMS path such as /media/photos/x.webp). */
  export function media(path: string | undefined): string;
  /** Pixel size of an image from public/media, read at build time. */
  export function mediaSize(path: string | undefined): { width: number; height: number } | undefined;
}

declare module 'virtual:qr' {
  /** QR code of the LinkedIn link from content/site.json: one string per row, 1 = dark module. */
  export const qrLinkedIn: readonly string[];
}
