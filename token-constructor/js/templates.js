// Карточка игрока: собственный дизайн без сторонних брендов и логотипов.
// Канва 640×900, слот лица — круг Ø360 (SLOT.rx/ry), рисуется программно в sport.js.
export const W = 640, H = 900;
export const SLOT = { cx: 320, cy: 400, rx: 180, ry: 180 };
export const POSITIONS = ['НАП', 'ПЗ', 'ЗАЩ', 'ВР'];
// 6 фиксированных статов, порядок: [строка 1: лево, право], [строка 2...], [строка 3...]
export const STAT_ROWS = [
  [['СКР', 97], ['ДРБ', 95]],
  [['УДР', 98], ['ЗАЩ', 60]],
  [['ПАС', 92], ['ФИЗ', 88]],
];
export const RATING = '99';

export const TEMPLATES = [
  {
    id: 'gold', name: 'Золото', skin: 0.62,
    bg: ['#f7e7a1', '#c9a43a', '#8a6a1c'],
    text: '#2b2210', accent: '#8a6a1c',
    divider: 'rgba(43,34,16,.5)', ring: 'rgba(43,34,16,.5)',
    slotBg: 'rgba(43,34,16,.12)', silhouette: 'rgba(43,34,16,.28)',
  },
  {
    id: 'night', name: 'Ночь', skin: 0.6,
    bg: ['#1b2a4a', '#0e1526'],
    text: '#e8f0ff', accent: '#4fd1ff',
    divider: 'rgba(79,209,255,.55)', ring: 'rgba(2,8,20,.6)',
    slotBg: 'rgba(79,209,255,.08)', silhouette: 'rgba(232,240,255,.22)',
  },
];

export function getTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}
