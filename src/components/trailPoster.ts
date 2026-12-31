import { SKY, type Weather } from '@/lib/sky';
import { markOf, monthCells, monthName, monthStat, skyName, type TrailDays } from '@/lib/trail';

/** Gambar potret 4:5, digambar dalam satuan setengah piksel. */
const W = 540, H = 675, SCALE = 2;
const GRID = { left: 30, top: 136, row: 61, cell: 52 } as const;
const HEADS = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
const DISPLAY = '"Fredoka Variable"', SANS = '"Nunito Variable"';

function vertical(g: CanvasRenderingContext2D, [top, bottom]: [string, string], from: number, to: number) {
  const fill = g.createLinearGradient(0, from, 0, to);
  fill.addColorStop(0, top); fill.addColorStop(1, bottom);
  return fill;
}

/** Sama dengan SkyOrb, tetapi untuk canvas. */
function drawOrb(g: CanvasRenderingContext2D, w: Weather, { x, y }: { x: number; y: number }) {
  const s = SKY[w];
  g.save();
  g.translate(x, y); g.scale(GRID.cell / 48, GRID.cell / 48);
  g.beginPath(); g.arc(24, 24, 24, 0, Math.PI * 2); g.clip();
  g.fillStyle = vertical(g, [s.top, s.bottom], 0, 48); g.fillRect(0, 0, 48, 48);
  g.fillStyle = s.sun; g.beginPath(); g.arc(32, 17, 7.5, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(-1, 6); g.scale(0.36, 0.36); g.fillStyle = s.cloud;
  g.fill(new Path2D('M14 34a16 16 0 1 1 32 0a16 16 0 1 1-32 0ZM30 24a22 22 0 1 1 44 0a22 22 0 1 1-44 0ZM59 32a17 17 0 1 1 34 0a17 17 0 1 1-34 0ZM18 32H90V52H18Z'));
  g.restore();
  g.fillStyle = s.hills[0]; g.fill(new Path2D('M0 34Q13 26 26 32T48 30V48H0Z'));
  g.fillStyle = s.hills[2]; g.fill(new Path2D('M0 41Q16 34 30 39T48 38V48H0Z'));
  g.restore();
}

/** Wada disalin dari halaman; warnanya atribut SVG dan gradiennya (Gradients.tsx) ikut disalin, jadi hasilnya sama di luar halaman. */
async function wadaImage(svg: SVGSVGElement): Promise<HTMLImageElement> {
  const img = new Image();
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('width', '240'); copy.setAttribute('height', '240');
  const defs = document.getElementById('v-fur')?.closest('defs');
  if (defs) copy.prepend(defs.cloneNode(true));
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  return img;
}

export interface PosterInput { days: TrailDays; month: string; today: string; wada: SVGSVGElement }

export async function drawPoster({ days, month, today, wada }: PosterInput): Promise<Blob> {
  const [face] = await Promise.all([wadaImage(wada), document.fonts.load(`600 38px ${DISPLAY}`), document.fonts.load(`700 18px ${SANS}`)]);
  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE; canvas.height = H * SCALE;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('canvas tidak tersedia');
  const { count, top } = monthStat(days, month);
  const s = SKY[top ?? 'dusk'];
  g.scale(SCALE, SCALE);
  g.fillStyle = vertical(g, [s.top, s.bottom], 0, H * 0.75); g.fillRect(0, 0, W, H);
  g.fillStyle = s.hills[1]; g.fill(new Path2D(`M0 552Q150 510 300 545T540 520V${H}H0Z`));
  const front = new Path2D(`M0 590Q180 560 330 588T540 572V${H}H0Z`);
  g.fillStyle = s.hills[2]; g.fill(front);
  if (!s.night) { g.globalAlpha = 0.6; g.fillStyle = s.ink; g.fill(front); g.globalAlpha = 1; } // digelapkan supaya tulisan putih terbaca
  g.drawImage(face, 396, 528, 126, 126);

  g.fillStyle = s.ink; g.textBaseline = 'alphabetic';
  g.font = `600 38px ${DISPLAY}`; g.fillText(`Langitku di ${monthName(month)}`, 36, 68);
  if (top) { g.font = `700 18px ${SANS}`; g.fillText(`Paling sering ${skyName(top)}`, 36, 100); }

  const column = (W - GRID.left * 2) / 7, { blanks, days: dates } = monthCells(month);
  g.textAlign = 'center'; g.font = `700 15px ${SANS}`;
  HEADS.forEach((h, i) => g.fillText(h, GRID.left + column * (i + 0.5), GRID.top + 14));
  dates.forEach((day, i) => {
    const at = i + blanks, cx = GRID.left + column * ((at % 7) + 0.5), y = GRID.top + 29 + GRID.row * Math.floor(at / 7);
    const x = cx - GRID.cell / 2, mark = markOf(days[day]);
    if (mark && mark !== 'youtube') { drawOrb(g, mark, { x, y }); return; }
    if (day <= today) {
      g.fillStyle = s.night ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.4)';
      g.beginPath(); g.arc(cx, y + GRID.cell / 2, GRID.cell / 2, 0, Math.PI * 2); g.fill();
    }
    if (mark) { g.drawImage(face, x + 6, y + 5, 40, 40); return; }
    g.globalAlpha = day > today ? 0.55 : 1; g.fillStyle = s.ink; g.fillText(String(i + 1), cx, y + GRID.cell / 2 + 5); g.globalAlpha = 1;
  });

  g.textAlign = 'left'; g.fillStyle = '#fff';
  g.font = `600 21px ${DISPLAY}`; g.fillText(`${count} hari bareng Wada`, 36, 622);
  g.font = `700 15px ${SANS}`; g.fillText(location.host, 36, 646);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('gambar kosong'))), 'image/png'));
}
