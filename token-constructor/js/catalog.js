// Каталог рисунков для прорезки. SVG — Tabler Icons filled (MIT), assets/designs/.
export const CATEGORIES = ['Все', 'Животные', 'Символы', 'Спорт'];

export const DESIGNS = [
  { id: 'paw', name: 'Лапа', cat: 'Животные', file: 'paw.svg' },
  { id: 'butterfly', name: 'Бабочка', cat: 'Животные', file: 'butterfly.svg' },
  { id: 'fishbone', name: 'Рыбка', cat: 'Животные', file: 'feather.svg' },
  { id: 'heart', name: 'Сердце', cat: 'Символы', file: 'heart.svg' },
  { id: 'star', name: 'Звезда', cat: 'Символы', file: 'star.svg' },
  { id: 'starArmy', name: 'Звезда армейская', cat: 'Символы', file: 'star-army.svg' },
  { id: 'crown', name: 'Корона', cat: 'Символы', file: 'crown.svg' },
  { id: 'clover', name: 'Клевер', cat: 'Символы', file: 'clover.svg' },
  { id: 'medal', name: 'Медаль', cat: 'Спорт', file: 'award.svg' },
  { id: 'trophy', name: 'Кубок', cat: 'Спорт', file: 'trophy.svg' },
  { id: 'barbell', name: 'Штанга', cat: 'Спорт', file: 'barbell.svg' },
];

export function getDesign(id) {
  return DESIGNS.find((d) => d.id === id);
}

export function designUrl(design) {
  return `assets/designs/${design.file}`;
}
