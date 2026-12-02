import localFont from 'next/font/local';

/*
 * Brand typography (Guidelines §04): Sora = display/headlines/numbers, Inter = text/interface,
 * Readex Pro = Arabic. Sora and Readex Pro are the files supplied in Typeography.zip (variable TTFs,
 * all weights preserved). Inter is required by the guidelines but was not in the supplied font pack,
 * so it is self-hosted from the official OFL release (@fontsource-variable/inter) — no Google CDN.
 */
export const sora = localFont({
  src: '../fonts/sora/Sora-VariableFont_wght.ttf',
  weight: '100 800',
  style: 'normal',
  variable: '--font-sora',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const readexPro = localFont({
  src: '../fonts/readex-pro/ReadexPro-VariableFont_HEXP-wght.ttf',
  weight: '160 700',
  style: 'normal',
  variable: '--font-readex',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const inter = localFont({
  src: [
    { path: '../fonts/inter/inter-latin-wght-normal.woff2', weight: '100 900', style: 'normal' },
    { path: '../fonts/inter/inter-latin-ext-wght-normal.woff2', weight: '100 900', style: 'normal' },
  ],
  variable: '--font-inter',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});
