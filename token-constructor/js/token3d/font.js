// Стычельный подход к надписи: кириллического трафаретного шрифта на Google
// Fonts нет, поэтому берём жирный display-шрифт Russo One (TTF через CDN) и
// добавляем металлические перемычки 0,6 мм через «островки» букв (см. textToCut).
import * as opentype from 'opentype.js';

const FONT_URLS = [
  'https://cdn.jsdelivr.net/npm/@expo-google-fonts/russo-one@0.2.3/RussoOne_400Regular.ttf',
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
