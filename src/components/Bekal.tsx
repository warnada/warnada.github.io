import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { playTrack } from '@/audio/engine';
import { useOnline } from '@/audio/hooks';
import { BEKAL_MINUTES, bekalOrder, bekalView, pickBekal, spokenDuration, totalBytes, totalSeconds, type StopReason } from '@/lib/bekal';
import { formatSize } from '@/lib/format';
import { SKY } from '@/lib/sky';
import type { Track } from '@/lib/types';
import { cancelBekal, chooseBekal, newBekal, packedTracks, resumeBekal, startBekal, useBekal } from '@/store/bekal';
import { useLibrary } from '@/store/library';
import { useSession } from '@/store/session';
import { Cloud } from './Letter';
import { Wada, type WadaMood } from './Wada';

const BAG = '#B9AEE8', INK = '#4A3F4B', PINK = '#F5A3B2';
const MINUTES_LABEL = { 30: '30 mnt', 60: '1 jam', 120: '2 jam' } as const;

const Note = ({ at, fill }: { at: string; fill: string }) => (
  <g transform={at}><path d="M5 16V2l10-2v13" fill="none" stroke={fill} strokeWidth="2.6" strokeLinejoin="round" /><ellipse cx="2" cy="16.5" rx="4" ry="3.2" fill={fill} /><ellipse cx="12" cy="13.5" rx="4" ry="3.2" fill={fill} /></g>
);

/** Wada di bukit dengan tas bekalnya: terbuka saat diisi, bercentang saat siap. */
function Art({ mood, night = false, bag = 'closed' }: { mood: WadaMood; night?: boolean; bag?: 'closed' | 'open' | 'ready' }) {
  const s = SKY[night ? 'dusk' : 'sunny'];
  return (
    <svg className="bekal__art" viewBox="0 0 350 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style={{ background: `linear-gradient(${s.top},${s.bottom})` }}>
      <circle cx="312" cy="32" r="17" fill={s.sun} /><Cloud at="translate(16 12) scale(.8)" fill={s.cloud} />
      <path d="M-400 112H0Q90 84 180 106T350 94H750V150H-400Z" fill={s.hills[0]} /><path d="M-400 132H0Q120 112 220 128T350 122H750V150H-400Z" fill={s.hills[1]} />
      <g transform="translate(116 32)"><Wada size={118} mood={mood} /></g>
      {bag === 'open' ? <>
        <path d="M226 105l4-17h40l4 17z" fill="#A395DC" />
        <Note at="translate(238 62)" fill={INK} /><Note at="translate(258 76) scale(.8)" fill={PINK} /><Note at="translate(222 46) scale(.8)" fill={PINK} />
      </> : <path d="M238 106v-7h22v7" fill="none" stroke={BAG} strokeWidth="5" strokeLinejoin="round" />}
      <rect x="224" y="105" width="52" height="36" rx="8" fill={BAG} /><path d="M224 121h52" stroke="#fff" strokeWidth="2.5" opacity=".7" />
      {bag === 'ready' && <><circle cx="276" cy="106" r="12" fill="#3F8F63" stroke="#fff" strokeWidth="2.5" /><path d="M270.5 106l4 4 7-8" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></>}
    </svg>
  );
}

const stopText = (reason: StopReason, hasDownloads: boolean): string => ({
  full: `Penyimpanan perangkat penuh. ${hasDownloads ? 'Hapus beberapa unduhan di bawah' : 'Kosongkan sedikit tempat'}, lalu lanjutkan.`,
  offline: 'Internet terputus. Sambungkan lagi, lalu lanjutkan.',
  failed: 'Server atau koneksi sedang bermasalah. Coba lanjutkan sebentar lagi.',
  cancelled: 'Sisanya dibatalkan. Lagu yang sudah masuk tetap tersimpan.'
}[reason]);

const play = (tracks: Track[]) => { if (tracks.length) playTrack(tracks[0].id, tracks.map((t) => t.id)); };

/** Kartu Bekal di halaman Unduhan. Hanya dipasang saat katalog siap dan peramban mendukung unduhan. */
export function BekalCard() {
  const { tracks, downloaded, loadingRemote } = useLibrary();
  const favorites = useSession((s) => s.favorites), history = useSession((s) => s.history);
  const { phase, minutes, ids, left, title, reason } = useBekal();
  const online = useOnline();
  const packed = packedTracks(ids, { tracks, downloaded });
  const plan = phase === 'idle' ? pickBekal(bekalOrder(tracks, { favorites, history, downloaded }), minutes * 60) : [];
  const view = bekalView({ phase, packed: packed.length, online, loading: loadingRemote, available: phase === 'idle' ? plan.length : 1 });

  const heading = useRef<HTMLHeadingElement>(null);
  const used = useRef(false);
  useEffect(() => { // tombol yang baru ditekan hilang saat keadaan berganti; tanpa ini fokus keyboard kembali ke awal halaman
    if (used.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [view]);

  const card = (art: ReactNode, head: string, body: ReactNode) => (
    <section className="bekal" aria-label="Bekal lagu" onClick={() => { used.current = true; }}>
      {art}
      <div className="bekal__body"><div aria-live="polite"><h2 ref={heading} tabIndex={-1}>{head}</h2></div>{body}</div>
    </section>
  );
  const playPacked = <button type="button" className="bekal__go" onClick={() => play(packed)}>Putar bekal</button>;
  const add = <button type="button" className="bekal__alt" onClick={newBekal}>Tambah bekal</button>;

  if (view === 'busy') {
    const total = packed.length + left;
    return card(<Art mood="sing" bag="open" />, 'Wada menyiapkan bekal', <>
      <p>{packed.length} dari {total} lagu. Tetap buka Warnada sampai selesai, ya.</p>
      <div className="bekal__bar" role="progressbar" aria-label="Bekal yang sudah masuk" aria-valuemin={0} aria-valuemax={total} aria-valuenow={packed.length}><i style={{ width: `${total ? (packed.length / total) * 100 : 0}%` }} /></div>
      <p className="bekal__note">{title ? `Memasukkan “${title}”` : '\u00a0'}</p>
      <button type="button" className="bekal__alt" onClick={cancelBekal}>Batal</button>
    </>);
  }
  if (view === 'done') return card(<Art mood="happy" bag="ready" />, 'Bekalmu siap!', <>
    <p>{packed.length} lagu, {spokenDuration(totalSeconds(packed))}. Bisa diputar tanpa internet.</p>{playPacked}{add}
  </>);
  if (view === 'stopped') return card(<Art mood="happy" />, packed.length ? `Baru ${packed.length} lagu yang masuk` : 'Belum ada lagu yang masuk', <>
    <p>{stopText(reason ?? 'failed', downloaded.size > 0)}</p>
    {!!packed.length && playPacked}
    {reason === 'cancelled' ? add : <button type="button" className={packed.length ? 'bekal__alt' : 'bekal__go'} disabled={!online} onClick={() => void resumeBekal()}>Lanjutkan</button>}
  </>);
  if (view === 'offline') {
    const mine = tracks.filter((t) => downloaded.has(t.id));
    return card(<Art mood="sleep" night />, 'Kamu sedang offline', <>
      <p>Menyiapkan bekal baru perlu internet.{!!mine.length && ` ${mine.length} lagu yang sudah dibawa tetap bisa diputar.`}</p>
      {!!mine.length && <button type="button" className="bekal__go" onClick={() => play(mine)}>Putar yang ada</button>}
    </>);
  }
  if (view === 'empty') return card(<Art mood="happy" bag="ready" />, 'Semua lagu sudah dibawa', <>
    <p>Belum ada lagu baru untuk bekal. Cari lagu lain untuk menambah.</p><Link className="bekal__go" to="/cari?sumber=warnada">Cari lagu</Link>
  </>);
  const seconds = totalSeconds(plan), size = formatSize(totalBytes(plan));
  return card(<Art mood="sing" />, 'Mau pergi? Bawa bekal lagu', <>
    <p>Wada pilihkan dari langit yang sering kamu dengar. Bisa diputar tanpa internet.</p>
    <div className="bekal__pick" role="group" aria-label="Lama bekal">
      {BEKAL_MINUTES.map((m) => <button key={m} type="button" aria-pressed={m === minutes} onClick={() => chooseBekal(m)}>{MINUTES_LABEL[m]}</button>)}
    </div>
    <button type="button" className="bekal__go" disabled={loadingRemote} onClick={() => void startBekal()}>Siapkan bekal</button>
    <p className="bekal__note bekal__note--mid">{loadingRemote ? 'Memuat daftar lagu…' : seconds < minutes * 60 ? `Baru ada ${spokenDuration(seconds)} lagu baru · sekitar ${size}` : `Sekitar ${size}`}</p>
  </>);
}
