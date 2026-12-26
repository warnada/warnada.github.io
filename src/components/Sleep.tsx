import { useEffect, useReducer, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePlayer } from '@/audio/engine';
import { cancelSleep, canFade, currentSleep, startSleep } from '@/audio/sleep';
import { formatTime } from '@/lib/format';
import { SLEEP_MINUTES, sleepChoiceLabel, sleepProgress, sleepRowLabel, type SleepChoice } from '@/lib/sleep';
import { ARC, SKY, sunPoint } from '@/lib/sky';
import { useSleep } from '@/store/sleep';
import { toast, useUi } from '@/store/ui';
import { Icon } from './Icon';
import { Wada } from './Wada';

const CHOICES: readonly SleepChoice[] = [...SLEEP_MINUTES, 'track'];
const REFRESH_MS = 500;
const NIGHT = SKY.aurora;
const ARC_BASE = 195;
/** Baris bintang di atas judul dan di antara judul dan busur, supaya tidak menimpa tulisan. */
const STAR_ROWS = [2, 4, 20, 23, 26, 29, 32] as const;
const STARS = Array.from({ length: 20 }, (_, i) => ({ left: `${(i * 37 + 7) % 97}%`, top: `${STAR_ROWS[i % STAR_ROWS.length]}%`, size: i % 3 ? 2 : 4 }));

/** Timer berjalan beserta sisanya; komponen dirender ulang selama timer hidup. */
function useSleepStatus() {
  const timer = useSleep((s) => s.timer);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!timer) return;
    const i = window.setInterval(refresh, REFRESH_MS);
    return () => clearInterval(i);
  }, [timer]);
  return { timer, status: currentSleep() };
}

/** Baris di Beranda. */
export function SleepRow() {
  const { timer, status } = useSleepStatus();
  return (
    <button type="button" className="sleeprow" aria-haspopup="dialog" onClick={() => useUi.setState({ sleepSheet: true })}>
      <span aria-hidden="true"><Wada size={42} mood="sleep" /></span>
      <span>Tidur bareng Wada</span>
      <small>{timer && status ? sleepRowLabel(timer, status) : 'Atur timer'}</small>
    </button>
  );
}

export function SleepSheet() {
  const open = useUi((s) => s.sleepSheet);
  const { pathname } = useLocation();
  useEffect(() => { useUi.setState({ sleepSheet: false }); }, [pathname]); // tombol kembali di HP menutup layar ini
  return open ? <Night /> : null;
}

const close = () => useUi.setState({ sleepSheet: false });

function pick(choice: SleepChoice) {
  startSleep(choice);
  if (usePlayer.getState().video === 'off') return;
  close(); // video YouTube dijeda selama tertutup, jadi layar ini langsung ditutup
  toast(choice === 'track' ? 'Wada berhenti di akhir lagu ini.' : `Wada berhenti ${choice} menit lagi.`);
}

function Night() {
  const { timer, status } = useSleepStatus();
  const hasTrack = usePlayer((s) => !!s.currentId);
  const covered = usePlayer((s) => s.video !== 'off');
  const closeButton = useRef<HTMLButtonElement>(null);
  const [opener] = useState(() => document.activeElement); // sebelum halaman di belakangnya dinonaktifkan
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }); };
  }, [opener]);

  const left = status?.left ?? null;
  const moon = sunPoint(status ? sleepProgress(status) : 0, ARC_BASE);
  const big = !timer ? 'Pilih waktu' : left === null ? 'Akhir lagu' : formatTime(Math.ceil(left));
  const small = covered ? 'video dijeda selama layar ini terbuka' : timer ? 'sampai lagu berhenti' : 'Wada temani sampai kamu tidur';
  return (
    <div className="night" role="dialog" aria-modal="true" aria-labelledby="tidur-h" style={{ '--n-top': NIGHT.top, '--n-bot': NIGHT.bottom, '--n-front': NIGHT.hills[2], '--n-ink': NIGHT.ink } as React.CSSProperties}>
      <div className="night__stars" aria-hidden="true">{STARS.map((s) => <i key={s.left} style={{ left: s.left, top: s.top, width: s.size, height: s.size }} />)}</div>
      <button ref={closeButton} type="button" className="icon-btn night__close" aria-label="Tutup" onClick={close}><Icon name="chevdown" /></button>
      <header className="night__head">
        <h2 id="tidur-h">Tidur bareng Wada</h2>
        <p>{canFade ? 'Lagu mengecil pelan, lalu berhenti sendiri' : 'Lagu berhenti sendiri saat waktunya habis'}</p>
      </header>
      <div className="night__scene">
        <svg className="night__arc" viewBox="0 0 400 215" role="timer" aria-label={`${big}, ${small}`}>
          <path d={`M${ARC.cx - ARC.radius} ${ARC_BASE}A${ARC.radius} ${ARC.radius} 0 0 1 ${ARC.cx + ARC.radius} ${ARC_BASE}`} className="night__path" />
          <g className="night__moon" style={{ transform: `translate(${moon.x}px, ${moon.y}px)` }}>
            <circle r="36" fill={NIGHT.sun} opacity=".18" /><circle r="23" fill={NIGHT.sun} /><circle cx="-8" cy="-6" r="4.5" fill="#DAD3F0" /><circle cx="8" cy="8" r="3.4" fill="#DAD3F0" />
          </g>
          <text x="200" y="148" className={`night__big ${/\d/.test(big) ? '' : 'night__big--word'}`}>{big}</text>
          <text x="200" y="176" className="night__small">{small}</text>
        </svg>
        <svg className="night__hills" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 50Q110 0 220 40T400 20V200H0Z" fill={NIGHT.hills[0]} /><path d="M0 130Q130 85 256 120T400 106V200H0Z" fill={NIGHT.hills[1]} />
        </svg>
        <div className="night__wada">
          <Wada size={170} mood={timer ? 'sleep' : 'happy'} />
          {timer && <span className="night__zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>}
        </div>
        <svg className="night__front" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 16Q150 0 400 18V40H0Z" fill={NIGHT.hills[2]} /></svg>
      </div>
      <div className="night__foot">
        <div className="night__picks" role="group" aria-label="Lama timer">
          {CHOICES.map((c) => <button key={c} type="button" aria-pressed={timer?.choice === c} disabled={c === 'track' && !hasTrack} onClick={() => pick(c)}>{sleepChoiceLabel(c)}</button>)}
        </div>
        <button type="button" className="night__cancel" disabled={!timer} onClick={() => { cancelSleep(); close(); }}>Batalkan</button>
      </div>
    </div>
  );
}
