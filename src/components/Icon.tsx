import type { ReactNode, SVGProps } from 'react';

/**
 * Ikon berlapis: bayangan, badan, lalu kilau. Warnanya dari `color`, sisanya dari token --i-* dan gradien di Gradients.tsx.
 * Tiap bagian: jenis, path, tebal garis. f isi, s garis tebal, g kaca bening, c garis potong, C isi potong, h kilau.
 * Ikon yang berulang di tiap baris daftar (more, grip, play, heart) memakai b (bayangan + badan tanpa garis tepi) dan i (satu lapisan warna): tiap path tambahan memperlambat gulir.
 */
type Part = [kind: 'f' | 'b' | 's' | 'g' | 'c' | 'C' | 'h', path: string, width?: number] | [kind: 'i', path: string, fill: string];
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const DOTS = dot(12, 5, 2.3) + dot(12, 12, 2.3) + dot(12, 19, 2.3);
const PLAY = 'M7.4 5.5v13a1.6 1.6 0 0 0 2.4 1.38l10.52-6.51a1.6 1.6 0 0 0 0-2.74L9.8 4.12A1.6 1.6 0 0 0 7.4 5.5z';
const bars = (one: (y: number) => string) => one(9.5) + one(14.5);
const BARS = bars((y) => `M5 ${y - 1.2}h14a1.2 1.2 0 0 1 0 2.4H5a1.2 1.2 0 0 1 0-2.4z`);
const BARS_LOW = bars((y) => `M3.8 ${y}a1.2 1.2 0 0 0 1.2 1.2h14a1.2 1.2 0 0 0 1.2-1.2l-.46-.28a.86.86 0 0 1-.86.86H4.88a.86.86 0 0 1-.86-.86z`);
const BARS_HI = bars((y) => `M4.8 ${y - .81}h14a.36.36 0 0 1 0 .72h-14a.36.36 0 0 1 0-.72z`);
const HEART = 'M12 20.6C5.2 16 2.6 12.6 2.6 8.9 2.6 5.9 4.9 3.8 7.5 3.8c1.9 0 3.5 1 4.5 2.7 1-1.7 2.6-2.7 4.5-2.7 2.6 0 4.9 2.1 4.9 5.1 0 3.7-2.6 7.1-9.4 11.7z';
// Garis tepi hati sebagai bidang isi (lingkar luar + dalam berlawanan arah), kilau tipis di atasnya, dan hati penuh yang sudah termasuk tepinya: lebih murah digambar daripada stroke.
const HEART_RING = 'M12 21.52C4.45 16.42 1.57 12.64 1.57 8.54C1.57 5.21 4.12 2.88 7 2.88C9.11 2.88 10.89 3.99 12 5.87C13.11 3.99 14.89 2.88 17 2.88C19.88 2.88 22.43 5.21 22.43 8.54C22.43 12.64 19.55 16.42 12 21.52zM12 19.68C18.05 15.58 20.37 12.56 20.37 9.26C20.37 6.59 18.32 4.72 16 4.72C14.31 4.72 12.89 5.61 12 7.13C11.11 5.61 9.69 4.72 8 4.72C5.68 4.72 3.63 6.59 3.63 9.26C3.63 12.56 5.95 15.58 12 19.68z';
const HEART_HI = 'M11.79 20.41C4.77 15.66 2.08 12.15 2.08 8.33C2.08 5.23 4.46 3.06 7.14 3.06C9.11 3.06 10.76 4.09 11.79 5.85C12.83 4.09 14.48 3.06 16.44 3.06C19.13 3.06 21.5 5.23 21.5 8.33C21.5 12.15 18.82 15.66 11.79 20.41zM11.81 19.89C18.38 15.44 20.9 12.15 20.9 8.57C20.9 5.67 18.67 3.64 16.16 3.64C14.32 3.64 12.77 4.61 11.81 6.25C10.84 4.61 9.29 3.64 7.46 3.64C4.94 3.64 2.72 5.67 2.72 8.57C2.72 12.15 5.23 15.44 11.81 19.89z';
const HEART_FULL = 'M12 21.15C4.76 16.25 1.99 12.63 1.99 8.69C1.99 5.49 4.44 3.25 7.21 3.25C9.23 3.25 10.94 4.32 12 6.13C13.06 4.32 14.77 3.25 16.79 3.25C19.56 3.25 22.01 5.49 22.01 8.69C22.01 12.63 19.24 16.25 12 21.15z';
const ICONS = {
  heartfill: [['b', HEART_FULL], ['i', HEART_FULL, 'url(#ic-body)'], ['i', HEART_FULL, 'url(#ic-glow)'], ['h', 'M5.4 9c.1-1.6 1.1-2.7 2.5-2.8M15.6 6.5l.7-.2', 1.6]],
  heart: [['g', HEART], ['b', HEART_RING], ['i', HEART_HI, 'var(--i-hi)'], ['h', 'M6.1 9c.1-1.2.8-2 1.8-2.1', 1.3]],
  home: [['f', 'M3.4 11.3 12 3.8l8.6 7.5V19a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2z'], ['C', 'M9.9 21.4v-4.6a2.1 2.1 0 0 1 4.2 0v4.6z'], ['h', 'M5.8 11.3l5-4.4', 1.4]],
  search: [['g', dot(10.6, 10.6, 6.4)], ['s', 'M15.8 15.8l4.4 4.4', 3.6], ['s', dot(10.6, 10.6, 6.6), 2.3], ['h', 'M7.4 10.2a3.4 3.4 0 0 1 2.7-2.8', 1.4]],
  library: [['f', 'M4 4.6h2.9v14.8H4zM9.6 4.6h2.9v14.8H9.6zM15 5.8l2.7-.8 3.6 13.6-2.7.8z'], ['h', 'M4.9 6v6M10.5 6v6M16.4 7l1.5 5.6', .9]],
  download: [['f', 'M10 3.8h4a.8.8 0 0 1 .8.8v5h2.4a.8.8 0 0 1 .56 1.36l-5.2 5.1a.8.8 0 0 1-1.12 0l-5.2-5.1A.8.8 0 0 1 6.8 9.6h2.4v-5a.8.8 0 0 1 .8-.8z'], ['s', 'M5 20.2h14', 2.7], ['h', 'M10.8 5.4v5', 1.2]],
  sun: [['s', 'M12 2.6v1.2M12 20.2v1.2M5.4 5.4l.8.8M17.8 17.8l.8.8M2.6 12h1.2M20.2 12h1.2M5.4 18.6l.8-.8M17.8 6.2l.8-.8', 2.4], ['f', dot(12, 12, 4.7)], ['h', 'M9.6 11.2a2.7 2.7 0 0 1 1.9-1.8', 1.4]],
  moon: [['f', 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z'], ['h', 'M6 13.4c-.2-2 .3-3.8 1.4-5.2', 1.5]],
  mail: [['f', 'M5.4 5h13.2A2.4 2.4 0 0 1 21 7.4v9.2a2.4 2.4 0 0 1-2.4 2.4H5.4A2.4 2.4 0 0 1 3 16.6V7.4A2.4 2.4 0 0 1 5.4 5z'], ['c', 'M4.6 8.2l6.3 4.7a1.9 1.9 0 0 0 2.2 0l6.3-4.7', 1.6]],
  mic: [['s', 'M5.4 11.2a6.6 6.6 0 0 0 13.2 0M12 18v2.8', 2.2], ['f', 'M12 2.8a3.4 3.4 0 0 1 3.4 3.4v5.4a3.4 3.4 0 0 1-6.8 0V6.2A3.4 3.4 0 0 1 12 2.8z'], ['h', 'M10.4 6.2v4', 1.4]],
  palette: [['f', 'M12 21.4a9.4 9.4 0 1 1 9.4-9.4c0 3-2 4-4 4h-2a2 2 0 0 0-1 3.3c.6.8 0 2.1-2.4 2.1z'], ['C', dot(7.4, 12, 1.5) + dot(10.2, 7.7, 1.5) + dot(15.3, 8, 1.5)]],
  trash: [['f', 'M6 8.8h12l-.8 10.4a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8z'], ['s', 'M4.4 6.2h15.2M9.6 5.8V3.8h4.8v2', 2.2], ['c', 'M10 12v5M14 12v5', 1.4]],
  check: [['f', dot(12, 12, 9)], ['c', 'M8 12.4l2.8 2.8L16 9.4', 2.3]],
  compass: [['f', dot(12, 12, 9)], ['C', 'M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z']],
  install: [['f', 'M7.4 2.4h9.2a2 2 0 0 1 2 2v15.2a2 2 0 0 1-2 2H7.4a2 2 0 0 1-2-2V4.4a2 2 0 0 1 2-2z'], ['c', 'M12 7v6.4m0 0-2.8-2.8m2.8 2.8 2.8-2.8M10.8 18.4h2.4', 1.7]],
  mini: [['s', 'M20 9.4V7.2A2.2 2.2 0 0 0 17.8 5H5.2A2.2 2.2 0 0 0 3 7.2v9.6A2.2 2.2 0 0 0 5.2 19h3.4', 2.2], ['f', 'M13 13h7.4v6H13z'], ['h', 'M14 14.4h3', 1]],
  edit: [['f', 'M4 20l.8-4L15.4 5.4a1.9 1.9 0 0 1 2.7 0l.5.5a1.9 1.9 0 0 1 0 2.7L8 19.2z'], ['h', 'M7.4 15.2l7.8-7.8', 1.2]],
  more: [['b', DOTS], ['i', DOTS, 'url(#ic-body)'], ['h', 'M11.5 4.4h.01M11.5 11.4h.01M11.5 18.4h.01', 1.2]],
  play: [['b', PLAY], ['i', PLAY, 'url(#ic-body)'], ['i', PLAY, 'url(#ic-glow)'], ['h', 'M9.4 7.2v5', 1.3]],
  pause: [['f', 'M7 4.6h3.2v14.8H7zM13.8 4.6H17v14.8h-3.2z'], ['h', 'M7.9 6v6M14.7 6v6', 1.1]],
  prev: [['f', 'M5.6 5.4h2v13.2h-2zM20 5.6v12.8a.8.8 0 0 1-1.2.7l-8.7-6.4a.8.8 0 0 1 0-1.4l8.7-6.4a.8.8 0 0 1 1.2.7z'], ['h', 'M12.4 11l5.4-4', 1.2]],
  next: [['f', 'M16.4 5.4h2v13.2h-2zM4 5.6v12.8a.8.8 0 0 0 1.2.7l8.7-6.4a.8.8 0 0 0 0-1.4L5.2 4.9A.8.8 0 0 0 4 5.6z'], ['h', 'M5.3 7.2v5', 1.2]],
  shuffle: [['s', 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5', 2.4]],
  repeat: [['s', 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3', 2.4]],
  queue: [['s', 'M3 6h13M3 12h13M3 18h9M18 15v6m-3-3h6', 2.5]],
  playnext: [['s', 'M3 6h18M3 12h9M3 18h9M18 11v8m0 0-3-3m3 3 3-3', 2.5]],
  wifioff: [['s', 'M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M15 10.4a10 10 0 0 1 4 2.5M12 20h.01', 2.2]],
  grip: [['b', BARS], ['i', BARS_LOW, 'var(--i-low)'], ['i', BARS_HI, 'var(--i-hi)']],
  help: [['f', dot(12, 12, 9)], ['c', 'M9.3 9.6a2.75 2.75 0 1 1 4.2 2.3c-.9.6-1.5 1-1.5 2', 2], ['c', 'M12 17.1h.01', 2.5]],
  split: [['f', 'M6.4 3.4h11.2A1.6 1.6 0 0 1 19.2 5v4a1.6 1.6 0 0 1-1.6 1.6H6.4A1.6 1.6 0 0 1 4.8 9V5a1.6 1.6 0 0 1 1.6-1.6z'], ['s', 'M6.4 14h11.2a1.2 1.2 0 0 1 1.2 1.2v3.6a1.2 1.2 0 0 1-1.2 1.2H6.4a1.2 1.2 0 0 1-1.2-1.2v-3.6A1.2 1.2 0 0 1 6.4 14z', 2], ['h', 'M7 5.4h5', 1.2]],
  ad: [['f', 'M5.2 5h13.6A2.2 2.2 0 0 1 21 7.2v9.6a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 16.8V7.2A2.2 2.2 0 0 1 5.2 5z'], ['C', 'M10 8.6v6.8l5.6-3.4z']],
  expand: [['s', 'M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4', 2.4]],
  close: [['s', 'M6 6l12 12M18 6 6 18', 3]],
  plus: [['s', 'M12 5v14M5 12h14', 3]],
  back: [['s', 'M15 5l-7 7 7 7', 3.1]],
  chevdown: [['s', 'M6 9l6 6 6-6', 3.1]],
  tick: [['s', 'M6 12.5l4 4 8-9', 3.2]]
} satisfies Record<string, Part[]>;

const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
function draw(part: Part, i: number): ReactNode {
  if (part[0] === 'i') return <path key={i} d={part[1]} fill={part[2]} stroke="none" />;
  const [k, d, w = 2.4] = part;
  if (k === 'f') return <g key={i} strokeLinejoin="round">
    <path d={d} transform="translate(0 1.25)" fill="var(--i-sh)" stroke="var(--i-sh)" strokeWidth={1.2} />
    <path d={d} fill="currentColor" stroke="currentColor" strokeWidth={1.2} />
    <path d={d} fill="url(#ic-body)" stroke="url(#ic-body)" strokeWidth={1.2} />
    <path d={d} fill="url(#ic-glow)" stroke="none" />
  </g>;
  if (k === 'b') return <g key={i} stroke="none"><path d={d} transform="translate(0 1.2)" fill="var(--i-sh)" /><path d={d} fill="currentColor" /></g>;
  if (k === 's') return <g key={i} {...line}>
    <path d={d} transform="translate(0 1.1)" stroke="var(--i-sh)" strokeWidth={w} />
    <path d={d} stroke="currentColor" strokeWidth={w} />
    <path d={d} stroke="var(--i-low)" strokeWidth={w} />
    <path d={d} transform="translate(-.12 -.28)" stroke="currentColor" strokeWidth={w * .72} />
    <path d={d} transform="translate(-.2 -.45)" stroke="var(--i-hi)" strokeWidth={w * .3} />
  </g>;
  if (k === 'g') return <g key={i} stroke="none"><path d={d} fill="currentColor" opacity={.16} /><path d={d} fill="url(#ic-lens)" /></g>;
  if (k === 'c') return <path key={i} d={d} {...line} stroke="var(--i-cut)" strokeWidth={w} />;
  if (k === 'C') return <path key={i} d={d} fill="var(--i-cut)" stroke="none" />;
  return <path key={i} d={d} {...line} stroke="var(--i-spec)" strokeWidth={w} />;
}

export type IconName = keyof typeof ICONS;
export function Icon({ name, ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" overflow="visible" {...rest}>
      {(ICONS[name] as Part[]).map(draw)}
    </svg>
  );
}
