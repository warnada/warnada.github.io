import { memo, type CSSProperties } from 'react';
import { SCENE } from '@/lib/scene';
import { WEATHERS, type Weather } from '@/lib/sky';

/** Warna adegan sebagai variabel CSS; dipasang di .wscene supaya langit, bukit, dan rumput memakai palet yang sama. */
export const SCENE_VARS = Object.fromEntries(WEATHERS.map((w) => {
  const { sky, land, glow } = SCENE[w];
  return [w, { '--sc-top': sky[0], '--sc-mid': sky[1], '--sc-low': sky[2], '--sc-h1': land[0], '--sc-h2': land[1], '--sc-h3': land[2], '--sc-h4': land[3], '--sc-glow': glow } as CSSProperties];
})) as Record<Weather, CSSProperties>;

const HILL_W = 400;
const ridge = (y: number, amp: number, phase: number) => {
  const pts: string[] = [];
  for (let x = 0; x <= HILL_W; x += 10) pts.push(`${x} ${(y - amp * Math.sin((x / HILL_W) * 5.2 + phase) - amp * 0.35 * Math.sin((x / HILL_W) * 11 + phase * 2)).toFixed(1)}`);
  return `M${pts.join('L')}`;
};
const Hill = ({ d, h, cls }: { d: string; h: number; cls: string }) => <><path d={`${d}V${h}H0Z`} className={cls} /><path d={`${d}V${h}H0Z`} className="vol" fill="url(#v-hill)" /><path d={d} className="scene__rim" /></>;
const FAR_H = 180, NEAR_H = 60;
const FAR = ridge(58, 16, 0.3), MID = ridge(82, 13, 2.4), NEAR = ridge(26, 10, 1);

const Tree = ({ side }: { side: 'l' | 'r' }) => (
  <svg className={`scene__tree scene__tree--${side}`} viewBox="-16 -32 32 36" focusable="false">
    <rect x="-2" y="-8" width="4" height="12" rx="2" className="scene__trunk" /><circle cy="-19" r="12" /><circle cx="-7" cy="-12" r="8" /><circle cx="7" cy="-12" r="8" />
  </svg>
);

/** Bukit di belakang Wada: melebar mengikuti layar, tingginya tetap, garis cakrawalanya menempel pada tepi atas bingkai. */
export const SceneHills = memo(function SceneHills() {
  return (
    <div className="scene__land" aria-hidden="true">
      <svg className="scene__far" viewBox={`0 0 ${HILL_W} ${FAR_H}`} preserveAspectRatio="none" focusable="false"><Hill d={FAR} h={FAR_H} cls="scene__h1" /></svg>
      <Tree side="l" /><Tree side="r" />
      <svg className="scene__far" viewBox={`0 0 ${HILL_W} ${FAR_H}`} preserveAspectRatio="none" focusable="false"><Hill d={MID} h={FAR_H} cls="scene__h2" /></svg>
      <svg className="scene__near" viewBox={`0 0 ${HILL_W} ${NEAR_H}`} preserveAspectRatio="none" focusable="false"><Hill d={NEAR} h={NEAR_H} cls="scene__h3" /></svg>
    </div>
  );
});

type FxKind = 'twinkle' | 'ember' | 'leaf';
const STARS = { dusk: 10, aurora: 24 } as const;
const FX: Record<Exclude<Weather, 'rain' | keyof typeof STARS>, { kind: FxKind; count: number }> = {
  sunny: { kind: 'twinkle', count: 9 }, sunset: { kind: 'ember', count: 16 }, meadow: { kind: 'leaf', count: 9 }
};
const FX_SECONDS: Record<FxKind, number> = { twinkle: 3.1, ember: 3.2, leaf: 8.5 };

const DROPS = 12;
/** Hujan: dua lembar yang turun utuh. Satu animasi per tetes membangunkan main thread tiap kali satu tetes mengulang (terukur 2x lebih berat). Isi lembar digandakan supaya sambungannya tidak terlihat. */
const Rain = () => (
  <div className="scene__fx scene__fx--rain" aria-hidden="true">
    {[0, 1].map((sheet) => (
      <div key={sheet} className={`scene__rain scene__rain--${sheet}`}>
        {Array.from({ length: DROPS * 2 }, (_, i) => { const n = i % DROPS; return <i key={i} style={{ left: `${(n * 61 + sheet * 29 + 5) % 100}%`, top: `${((n * 37 + sheet * 13) % 100) / 2 + (i < DROPS ? 0 : 50)}%` }} />; })}
      </div>
    ))}
  </div>
);

const AURORA = ['#6FF0CF', '#9C8BFF', '#FF8FD0'] as const;
const STAR_GROUPS = [0, 1, 2];
/** Bintang berkelip per kelompok, dengan alasan yang sama seperti hujan. */
const Stars = ({ weather }: { weather: keyof typeof STARS }) => (
  <div className="scene__fx" aria-hidden="true">
    {weather === 'aurora' && AURORA.map((c, i) => <svg key={c} className="scene__aurora" viewBox="0 0 400 100" preserveAspectRatio="none" focusable="false" style={{ '--i': i } as CSSProperties}><path d="M-40 50C60 10 140 90 220 46S360 20 440 60" fill="none" stroke={c} strokeWidth="30" /></svg>)}
    {STAR_GROUPS.map((g) => (
      <div key={g} className="scene__stars" style={{ '--i': g } as CSSProperties}>
        {Array.from({ length: STARS[weather] }, (_, i) => i).filter((i) => i % STAR_GROUPS.length === g).map((i) => <i key={i} style={{ '--x': `${(i * 61 + 7) % 100}%`, '--y': `${(i * 37 + 9) % 86}%`, '--s': 1 + (i % 4) * 0.35 } as CSSProperties} />)}
      </div>
    ))}
  </div>
);

/** Kilau, bara, daun: titik HTML yang hanya beranimasi transform/opacity. */
export const SceneFx = memo(function SceneFx({ weather }: { weather: Weather }) {
  if (weather === 'rain') return <Rain />;
  if (weather === 'dusk' || weather === 'aurora') return <Stars weather={weather} />;
  const { kind, count } = FX[weather], base = FX_SECONDS[kind];
  return (
    <div className={`scene__fx scene__fx--${kind}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const dur = base * (1 + (i % 5) * 0.12);
        return <i key={i} style={{ '--x': `${(i * 61 + 7) % 100}%`, '--y': `${(i * 37 + 9) % 86}%`, '--s': 1 + (i % 3) * 0.4, '--dur': `${dur.toFixed(2)}s`, '--d': `${(-dur * ((i * 0.37) % 1)).toFixed(2)}s` } as CSSProperties} />;
      })}
    </div>
  );
});

/** Lebar gambar rumput; kelebihannya dipotong .wscene. */
const LAWN_W = 1600, TUFT_GAP = 19;
const TUFTS = Array.from({ length: Math.floor(LAWN_W / TUFT_GAP) }, (_, n) => ({ n, x: 6 + n * TUFT_GAP, h: 9 + ((n * 7) % 7) }));
const FLOWERS = TUFTS.flatMap(({ n, x, h }) => (n % 4 === 1 ? [{ n, x, y: 22 - h, r: 4.6, petal: '#fff', core: '#FFC94D' }] : n % 7 === 3 ? [{ n, x, y: 22 - h, r: 4, petal: '#FF9DB0', core: '#FFF1C9' }] : []));

/** Rumput dan bunga di depan kaki layar. Dua lapis yang bergoyang bergantian, bukan satu animasi per helai. */
export const SceneGrass = memo(function SceneGrass() {
  return (
    <div className="scene__grass" aria-hidden="true">
      {[0, 1].map((row) => (
        <svg key={row} className={`scene__tufts scene__tufts--${row}`} width={LAWN_W} height="26" viewBox={`0 0 ${LAWN_W} 26`} focusable="false">
          <path d={TUFTS.filter((t) => t.n % 2 === row).map(({ x, h }) => `M${x - 5} 24Q${x - 6} ${22 - h * 0.6} ${x - 8} ${23 - h * 0.7}M${x} 24V${23 - h}M${x + 5} 24Q${x + 6} ${22 - h * 0.6} ${x + 8} ${23 - h * 0.7}`).join('')} className="scene__blade" />
          {FLOWERS.filter((f) => f.n % 2 === row).map((f) => <g key={f.n}><circle cx={f.x} cy={f.y} r={f.r} fill={f.petal} /><circle cx={f.x} cy={f.y} r={f.r * 0.42} fill={f.core} /></g>)}
        </svg>
      ))}
    </div>
  );
});
