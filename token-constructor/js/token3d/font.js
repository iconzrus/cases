// Стычельный подход к надписи: кириллического трафаретного шрифта на Google
// Fonts нет, поэтому берём жирный display-шрифт Russo One (TTF через CDN) и
// добавляем металлические перемычки 0,6 мм через «островки» букв (см. textToCut).
import * as opentype from 'opentype.js';

const FONT_URLS = [
  new URL('../../vendor/fonts/RussoOne-Regular.ttf', import.meta.url).href,
  'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/russoone/RussoOne-Regular.ttf',
];

let fontPromise = null;
export function loadStencilFont() {
  if (!fontPromise) {
    fontPromise = (async () => {
      for (const url of FONT_URLS) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const font = opentype.parse(await res.arrayBuffer());
          if (font.charToGlyph('Ы') && font.charToGlyph('О')) return font;
        } catch { /* следующий URL */ }
      }
      return null;
    })();
  }
  return fontPromise;
}
