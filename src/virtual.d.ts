/** Modules generated at build time by the site-content plugin (scripts/vite-site.mjs). */
declare module 'virtual:media' {
  /** URL of a file from public/media (CMS path such as /media/photos/x.webp). */
  export function media(path: string | undefined): string;
  /** Pixel size of an image from public/media, read at build time. */
  export function mediaSize(path: string | undefined): { width: number; height: number } | undefined;
  /**
   * A photo ready for <img>: the web versions made by scripts/web-images.py (srcSet, largest one in
   * src, tiny blurred preview) or, without them, the original file. Size: 1080 × 720 if unknown.
   */
  export function picture(path: string | undefined): {
    src: string;
    srcSet: string | undefined;
    placeholder: string | undefined;
    width: number;
    height: number;
  };
}

/** Year of the build (define in vite.config.ts): the year written in the pre-rendered page. */
declare const __BUILD_YEAR__: number;

declare module 'virtual:qr' {
  /** QR code of the LinkedIn link from content/site.json: one string per row, 1 = dark module. */
  export const qrLinkedIn: readonly string[];
}
