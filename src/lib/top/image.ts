import type { Dish } from './duels';

/**
 * Image du top (1080 × 1350, format story / message), dessinée dans le
 * navigateur : aucun envoi au serveur. `fontFamily` : instance déjà condensée
 * (--font-image), car un canvas ne condense pas la police variable partout.
 * Chaque ligne est réduite jusqu'à tenir.
 */
export async function drawTopImage(title: string, dishes: Dish[], fontFamily: string): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  await document.fonts.load(`800 100px ${fontFamily}`).catch(() => undefined);

  const text = (s: string, x: number, y: number, size: number, max: number, color: string, min = 30) => {
    let px = size;
    const set = () => (ctx.font = `800 ${px}px ${fontFamily}`);
    set();
    while (px > min && ctx.measureText(s).width > max) {
      px -= 2;
      set();
    }
    let out = s;
    while (out.length > 1 && ctx.measureText(out).width > max) out = `${out.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
    ctx.fillStyle = color;
    ctx.fillText(out, x, y);
  };

  ctx.fillStyle = '#E9A92B';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  text(title, 76, 210, 170, W - 152, '#23160F', 60);

  const [first, ...rest] = dishes;
  ctx.fillStyle = '#C2452D';
  ctx.beginPath();
  ctx.roundRect(76, 272, W - 152, 300, 44);
  ctx.fill();
  text('1', 124, 508, 230, 160, '#FFF8E7');
  text(first.name, 290, first.place ? 424 : 462, 104, W - 290 - 124, '#FFFFFF', 44);
  if (first.place) text(first.place, 290, 500, 52, W - 290 - 124, '#FFE9D9');

  const shown = rest.slice(0, 6);
  const step = Math.min(150, 580 / Math.max(shown.length, 1));
  shown.forEach((d, i) => {
    const y = 572 + 26 + step * (i + 0.6);
    text(String(i + 2), 80, y, 76, 70, '#23160F');
    text(d.name, 180, y, 70, d.place ? 520 : 820, '#23160F', 38);
    if (d.place) {
      ctx.textAlign = 'right';
      text(d.place, W - 76, y, 42, 270, '#4A2F14', 26);
      ctx.textAlign = 'left';
    }
  });

  text('Pas d’accord ? Fais le tien.', 76, H - 72, 52, 560, '#23160F');
  ctx.textAlign = 'right';
  text('dishrank.fr', W - 76, H - 72, 52, 340, '#23160F');
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
