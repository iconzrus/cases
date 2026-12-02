// Заготовки жетонов. Координаты в миллиметрах.
export const BLANKS = [
  {
    id: 'army',
    name: 'Армейский',
    size: '50×28 мм',
    metal: 'steel',
    w: 50, h: 28,
    hole: { x: 6, y: 14, r: 3.5 },
    inner: { x: 12, y: 6, w: 34, h: 16 },
    buildPath() {
      const p = new Path2D();
      const r = 4;
      p.moveTo(r, 0);
      p.lineTo(this.w - r, 0);
      p.arcTo(this.w, 0, this.w, r, r);
      p.lineTo(this.w, this.h - r);
      p.arcTo(this.w, this.h, this.w - r, this.h, r);
      p.lineTo(r, this.h);
      p.arcTo(0, this.h, 0, this.h - r, r);
      p.lineTo(0, r);
      p.arcTo(0, 0, r, 0, r);
      p.closePath();
      return p;
    },
  },
  {
    id: 'round',
    name: 'Круглый',
    size: 'Ø32 мм',
    metal: 'brass',
    w: 32, h: 32,
    hole: { x: 16, y: 6.5, r: 3.5 },
    inner: { x: 8, y: 13, w: 16, h: 16 },
    buildPath() {
      const p = new Path2D();
      p.arc(this.w / 2, this.h / 2, this.w / 2, 0, Math.PI * 2);
      p.closePath();
      return p;
    },
  },
  {
    id: 'shield',
    name: 'Щит',
    size: '30×36 мм',
    metal: 'black',
    w: 30, h: 36,
    hole: { x: 15, y: 5.5, r: 3.5 },
    inner: { x: 6, y: 10, w: 18, h: 20 },
    buildPath() {
      const p = new Path2D();
      p.moveTo(2, 5);
      p.quadraticCurveTo(this.w / 2, 1.5, this.w - 2, 5);
      p.lineTo(this.w - 2, 15);
      p.quadraticCurveTo(this.w - 2, 28, this.w / 2, this.h - 1);
      p.quadraticCurveTo(2, 28, 2, 15);
      p.closePath();
      return p;
    },
  },
];

export function getBlank(id) {
  return BLANKS.find((b) => b.id === id);
}
