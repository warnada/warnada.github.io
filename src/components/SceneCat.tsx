import { memo, type CSSProperties, type ReactNode } from 'react';
import { CAT_MOTION, type SongMood } from '@/lib/scene';

const FUR = '#F6CDA2', EDGE = '#E5AE78', PINK = '#F5A3B2', BAND = '#A99BE6', BAND_EDGE = '#8C7BD6', INK = '#4A3F4B', STRIPE = '#DD9F69', CREAM = '#FFF5EA', MOUTH = '#5A3A48', TONGUE = '#F28B9B';

type Box = readonly [x: number, y: number, w: number, h: number];
/** Ruang gambar badan: (0,0) = tengah tepi atas bingkai, 128 satuan = jari-jari busur (--r). */
const CAT: Box = [-128, -128, 256, 256];
/** Ruang gambar kepala; letaknya di badan diatur .wadahold__head. */
const HEAD: Box = [0, 0, 120, 120];

const pct = (n: number) => `${(n * 100).toFixed(3)}%`;
interface PartProps { space: Box; box: Box; origin?: readonly [number, number]; className?: string; children: ReactNode }
/** Satu bagian tubuh = satu elemen svg, supaya animasinya cukup transform/opacity di compositor (grup di dalam svg selalu digambar ulang). */
const Part = ({ space, box, origin, className = '', children }: PartProps) => (
  <svg className={`cat__part ${className}`} viewBox={box.join(' ')} aria-hidden="true" focusable="false" style={{
    left: pct((box[0] - space[0]) / space[2]), top: pct((box[1] - space[1]) / space[3]), width: pct(box[2] / space[2]), height: pct(box[3] / space[3]),
    transformOrigin: origin && `${pct((origin[0] - box[0]) / box[2])} ${pct((origin[1] - box[1]) / box[3])}`
  }}>{children}</svg>
);

const Line = ({ d, w = 3.4 }: { d: string; w?: number }) => <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" />;
const Ball = ({ x, y, rx, ry, c = INK }: { x: number; y: number; rx: number; ry: number; c?: string }) => <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={c} />;
const Shine = ({ x, y, r }: { x: number; y: number; r: number }) => <circle cx={x} cy={y} r={r} fill="#fff" />;
const EYE_X = [45, 75] as const;
/** Kelopak sedih: garis miring ke luar; mata di atasnya dipotong #v-lid (Gradients.tsx), jadi ubah keduanya bersama. */
const SadLid = ({ x }: { x: number }) => {
  const side = x < 60 ? -1 : 1, inner = x - side * 8, outer = x + side * 8;
  return <Line d={`M${inner} 66Q${x} 66.5 ${outer} 70`} w={3} />;
};

const EYES: Record<SongMood, ReactNode> = {
  sad: <>{EYE_X.map((x) => <g key={x}><g clipPath="url(#v-lid)"><Ball x={x} y={71} rx={5.6} ry={6.6} /><Shine x={x + 1.6} y={72} r={1.8} /><Shine x={x - 2} y={75} r={1.1} /></g><SadLid x={x} /></g>)}<Line d="M38 61Q44 58 50 53M82 61Q76 58 70 53" w={3} /></>,
  happy: EYE_X.map((x) => <g key={x}><Ball x={x} y={68.5} rx={7} ry={8.2} /><Shine x={x + 2.4} y={65.4} r={2.9} /><Shine x={x - 2.5} y={71.6} r={1.6} /><Shine x={x + 2.6} y={72.4} r={0.9} /></g>),
  hype: <>{EYE_X.map((x) => <g key={x}><Ball x={x} y={69.5} rx={6.6} ry={7.6} /><Ball x={x} y={73.2} rx={4.4} ry={3} c="#C4643C" /><Shine x={x + 2.2} y={66.4} r={2.6} /><Shine x={x - 2.4} y={72} r={1.2} /></g>)}<Line d="M37 57.5Q43 53 50 56.5M83 57.5Q77 53 70 56.5" w={4} /></>,
  calm: EYE_X.map((x) => <g key={x}><Line d={`M${x - 7} 69Q${x} 76 ${x + 7} 69`} /><Line d={`M${x - 5} 61Q${x} 59 ${x + 5} 61`} w={2} /></g>),
  electro: EYE_X.map((x) => <g key={x}><Ball x={x} y={68} rx={8.4} ry={9.2} c="#fff" /><Ball x={x} y={68} rx={6.4} ry={7.2} c="#6A4FD0" /><Ball x={x} y={68} rx={3.6} ry={4.2} /><Shine x={x + 2.4} y={65} r={2.1} /><Shine x={x - 2.4} y={71} r={1.1} /></g>)
};
const SHUT_EYES = <Line d="M39 68Q45 74 51 68M69 68Q75 74 81 68" />;
const SMILING_EYES = <Line d="M39 70Q45 62 51 70M69 70Q75 62 81 70" />;

const SHUT_MOUTH: Record<SongMood, ReactNode> = {
  sad: <Line d="M54 89Q60 83.5 66 89" w={2.8} />,
  happy: <Line d="M52 84Q56 90 60 84.5Q64 90 68 84" w={2.8} />,
  hype: <Line d="M50 83Q60 93 70 83" w={3} />,
  calm: <Line d="M52 84Q60 91.5 68 84" w={2.8} />,
  electro: <Ball x={60} y={87} rx={3} ry={3.2} c={MOUTH} />
};
const Grin = ({ wide }: { wide: number }) => (
  <g transform={`translate(60 0) scale(${wide} 1) translate(-60 0)`}>
    <path d="M50 82.5Q60 85.5 70 82.5Q69 95 60 95Q51 95 50 82.5Z" fill={MOUTH} stroke={MOUTH} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M54.5 91.5Q60 87.5 65.5 91.5Q63.5 94.6 60 94.6Q56.5 94.6 54.5 91.5Z" fill={TONGUE} />
  </g>
);
const ROUND_MOUTH = <><Ball x={60} y={88} rx={5.6} ry={6} c={MOUTH} /><Ball x={60} y={91} rx={3.4} ry={2.4} c={TONGUE} /></>;
const SING_MOUTH: Record<SongMood, ReactNode> = { sad: ROUND_MOUTH, happy: <Grin wide={1} />, hype: <Grin wide={1.12} />, calm: <Grin wide={0.72} />, electro: ROUND_MOUTH };

const cups = (rx: number, ry: number, y: number, c: string) => [17, 103].map((x) => <Ball key={`${x}${rx}`} x={x} y={y} rx={rx} ry={ry} c={c} />);
const EYE_BOX: Box = [32, 48, 56, 34];
const TAIL = 'M84 22C132 24 150 -4 141 -34C135 -54 152 -64 160 -52';

const Tail = memo(function Tail() {
  return (
    <svg className="wadahold__tail" viewBox="70 -75 105 110" aria-hidden="true" focusable="false" fill="none" strokeLinecap="round">
      <path d={TAIL} stroke={EDGE} strokeWidth="19" /><path d={TAIL} stroke={FUR} strokeWidth="15" /><path d={TAIL} className="vol" stroke="#fff" strokeOpacity=".28" strokeWidth="5" transform="translate(-3 -2)" /><path d="M146 -56Q155 -62 160 -52" stroke={CREAM} strokeWidth="15" />
    </svg>
  );
});

const Head = memo(function Head({ mood, playing }: { mood: SongMood; playing: boolean }) {
  const blinks = playing && mood !== 'calm';
  return (
    <div className="wadahold__head" role="img" aria-label={playing ? 'Wada si kucing bernyanyi' : 'Wada si kucing tidur'}>
      <Part space={HEAD} box={[20, 8, 44, 52]} origin={[42, 50]} className="cat__ear cat__ear--l">
        <polygon points="26,54 30,16 56,38" fill={FUR} stroke={FUR} strokeWidth="7" strokeLinejoin="round" /><polygon points="26,54 30,16 56,38" className="vol" fill="url(#v-fur)" stroke="url(#v-fur)" strokeWidth="7" strokeLinejoin="round" /><polygon points="33,44 34,26 47,37" fill={PINK} stroke={PINK} strokeWidth="3" strokeLinejoin="round" />
      </Part>
      <Part space={HEAD} box={[56, 8, 44, 52]} origin={[78, 50]} className="cat__ear cat__ear--r">
        <polygon points="94,54 90,16 64,38" fill={FUR} stroke={FUR} strokeWidth="7" strokeLinejoin="round" /><polygon points="94,54 90,16 64,38" className="vol" fill="url(#v-fur)" stroke="url(#v-fur)" strokeWidth="7" strokeLinejoin="round" /><polygon points="87,44 86,26 73,37" fill={PINK} stroke={PINK} strokeWidth="3" strokeLinejoin="round" />
      </Part>
      <Part space={HEAD} box={[4, 30, 112, 78]}>
        <ellipse cx="60" cy="72" rx="44" ry="33" fill={FUR} /><ellipse cx="60" cy="72" rx="44" ry="33" className="vol" fill="url(#v-fur)" /><path d="M24 88A44 33 0 0 0 96 88A50 40 0 0 1 24 88Z" fill={EDGE} opacity=".45" />
        <g fill="none" strokeLinecap="round">
          <path d="M54 47V55M60 45V56M66 47V55" stroke={STRIPE} strokeWidth="3.4" /><path d="M22 80l8 1M23 87l7-1M98 80l-8 1M97 87l-7-1" stroke={STRIPE} strokeWidth="2.4" />
          <path d="M18 70C16 30 104 30 102 70" stroke={BAND_EDGE} strokeWidth="7.5" /><path d="M19 66C20 32 100 32 101 66" stroke={BAND} strokeWidth="4" />
        </g>
        {cups(10, 15, 72, BAND_EDGE)}{cups(7, 11.5, 71, mood === 'electro' && playing ? '#5FE3F2' : BAND)}{cups(10, 15, 72, 'url(#v-cup)')}<path d="M20 62C22 32 98 32 100 62" className="vol" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="60" cy="84" rx="19" ry="12" fill={CREAM} /><ellipse cx="60" cy="84" rx="19" ry="12" className="vol" fill="url(#v-soft)" />
        <ellipse cx="34" cy="81" rx="7" ry="4.4" fill="#F48FA0" opacity=".5" /><ellipse cx="86" cy="81" rx="7" ry="4.4" fill="#F48FA0" opacity=".5" />
        <path d="M56.5 76.5Q60 74 63.5 76.5Q60 81 56.5 76.5Z" fill="#E68A98" />
      </Part>
      {mood === 'electro' && playing && <Part space={HEAD} box={[8, 58, 104, 26]} className="cat__led">{cups(7, 11.5, 71, '#FF8FD0')}</Part>}
      {playing && <Part space={HEAD} box={EYE_BOX} className={blinks ? `cat__open cat__open--${mood === 'happy' ? 'smile' : 'blink'}` : ''}>{EYES[mood]}</Part>}
      {(blinks || !playing) && <Part space={HEAD} box={EYE_BOX} className={blinks ? `cat__shut cat__shut--${mood === 'happy' ? 'smile' : 'blink'}` : ''}>{blinks && mood === 'happy' ? SMILING_EYES : SHUT_EYES}</Part>}
      {mood === 'sad' && playing && <Part space={HEAD} box={[33, 76, 12, 12]} className="cat__tear"><path d="M39 78Q35 84 39 86Q43 84 39 78Z" fill="#8FD0FF" stroke="#fff" strokeWidth=".8" /></Part>}
      {playing
        ? <Part space={HEAD} box={[46, 78, 28, 20]} origin={[60, 84]} className="cat__mouth">{SING_MOUTH[mood]}</Part>
        : <Part space={HEAD} box={[46, 78, 28, 20]}>{SHUT_MOUTH[mood]}</Part>}
    </div>
  );
});

const Paw = ({ side }: { side: -1 | 1 }) => {
  const x = side * 98;
  return (
    <Part space={CAT} box={[x - 20, -26, 40, 40]} className={`cat__paw cat__paw--${side < 0 ? 'l' : 'r'}`}>
      <path d={`M${x - 15} -16Q${x} -24 ${x + 15} -16V0A15 11 0 0 1 ${x - 15} 0Z`} fill={FUR} stroke={EDGE} strokeWidth="2" /><path d={`M${x - 15} -16Q${x} -24 ${x + 15} -16V0A15 11 0 0 1 ${x - 15} 0Z`} className="vol" fill="url(#v-fur)" /><path d={`M${x - 5} 1V8M${x + 5} 1V8`} stroke={STRIPE} strokeWidth="2.6" strokeLinecap="round" />
    </Part>
  );
};

const NOTES = ['♪', '♫', '♪'], SNORES = ['z', 'z', 'Z'];

/** Wada memegang layar video: badan, kepala, dan ekor di belakang bingkai, hanya jari di tepi atasnya. Tidak ada bagian yang menutupi video. */
export function WadaHolding({ mood, playing, children }: { mood: SongMood; playing: boolean; children: ReactNode }) {
  const m = CAT_MOTION[mood];
  const vars = {
    '--beat': `${m.beat}s`, '--sway': m.sway, '--nod': m.nod, '--droop': playing ? m.droop : 5, '--tilt': `${playing ? m.tilt : -6}deg`, '--tail': `${m.tail}deg`, '--tail-rest': `${playing ? m.tailRest : 8}deg`,
    '--paw': m.paw, '--ear': `${m.ear}deg`, '--sing': `${m.sing}s`, '--mouth': m.mouth
  } as CSSProperties;
  return (
    <div className="wadahold" data-mood={mood} data-live={playing} data-tap={m.paw > 0} style={vars}>
      <div className="wadahold__back">
        <Tail />
        <div className="wadahold__cat">
          <Part space={CAT} box={[-112, -42, 224, 70]} origin={[0, 24]} className="cat__body">
            <path d="M-106 24C-108 -14 -70 -38 0 -38S108 -14 106 24Z" fill={FUR} stroke={EDGE} strokeWidth="2" /><path d="M-106 24C-108 -14 -70 -38 0 -38S108 -14 106 24Z" className="vol" fill="url(#v-fur)" />
            <path d="M-84 -10l-8 9M-74 -18l-8 9M84 -10l8 9M74 -18l8 9" stroke={STRIPE} strokeWidth="4" strokeLinecap="round" />
          </Part>
          <Head mood={mood} playing={playing} />
        </div>
        {(playing ? NOTES.slice(0, m.notes) : SNORES).map((c, i) => <i key={`${playing}${i}`} className={`cat__note ${playing ? '' : 'cat__note--snore'}`} aria-hidden="true" style={{ '--i': i, '--side': playing && i % 2 ? -1 : 1 } as CSSProperties}>{c}</i>)}
      </div>
      <div className="wadahold__frame">{children}</div>
      <div className="wadahold__cat"><Paw side={-1} /><Paw side={1} /></div>
    </div>
  );
}
