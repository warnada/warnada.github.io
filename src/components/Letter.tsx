import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { needsConsent, playTrack, trackById, usePlayer } from '@/audio/engine';
import { cleanText, FROM_MAX, isLetterHash, letterHash, letterSource, letterWeather, MESSAGE_MAX, parseLetter, senderLine, shareText, type Letter } from '@/lib/letter';
import { SKY, weatherOf, type Weather } from '@/lib/sky';
import type { Track } from '@/lib/types';
import { lookupVideo, videoIdOf, YoutubeLookupError } from '@/lib/youtube';
import { jamendo, useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { toast, useUi } from '@/store/ui';
import { Icon } from './Icon';
import { Paw, Wada, type WadaMood } from './Wada';

const LONG_MESSAGE = 40;
const DROPS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 83 + 12) % 400, y: (i * 59) % 250 }));
const STARS = Array.from({ length: 24 }, (_, i) => ({ x: (i * 97 + 20) % 400, y: (i * i * 31) % 190 }));

export const Cloud = ({ at, fill }: { at: string; fill: string }) => (
  <g transform={at} fill={fill}><circle cx="30" cy="34" r="16" /><circle cx="52" cy="24" r="22" /><circle cx="76" cy="32" r="17" /><rect x="18" y="32" width="72" height="20" rx="10" /></g>
);

/** Langit layar penuh dengan Wada memegang sesuatu (surat atau amplop). */
function Scene({ weather, mood, label, className, head, held, foot }: { weather: Weather; mood: WadaMood; label: string; className: string; head: ReactNode; held: ReactNode; foot: ReactNode }) {
  const s = SKY[weather];
  const covered = useUi((u) => u.youtubeSheet);
  return (
    <div className={`letter ${className}`} inert={covered} role="dialog" aria-modal="true" aria-label={label}
      style={{ '--l-top': s.top, '--l-bot': s.bottom, '--l-ink': s.ink, '--l-dark': s.tintInk, '--l-h0': s.hills[0], '--l-h1': s.hills[1], '--l-h2': s.hills[2] } as CSSProperties}>
      <div className="letter__head">{head}</div>
      <div className="letter__scene">
        <svg className="letter__sky" viewBox="0 0 400 260" aria-hidden="true">
          <Cloud at="translate(-14 6) scale(1.1)" fill={s.cloud2} /><Cloud at="translate(294 22)" fill={s.cloud} />
          {s.particle === 'rain' && <path d={DROPS.map((d) => `M${d.x} ${d.y}l-3 13`).join('')} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".7" />}
          {s.particle === 'stars' && STARS.map((d) => <circle key={d.x} cx={d.x} cy={d.y} r="1.8" fill="#fff" opacity=".8" />)}
        </svg>
        <svg className="letter__hills" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 50Q110 0 220 40T400 20V200H0Z" fill={s.hills[0]} /><path d="M0 120Q130 80 256 112T400 98V200H0Z" fill={s.hills[1]} />
        </svg>
        <div className="letter__wada"><Wada size={190} mood={mood} /></div>
        <div className="letter__held">{held}<Paw className="letter__paw letter__paw--l" /><Paw className="letter__paw letter__paw--r" /></div>
      </div>
      <div className="letter__foot">{foot}</div>
    </div>
  );
}

function useDialogKeys(onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; });
  useEffect(() => {
    // lembar persetujuan YouTube bisa terbuka di atas layar ini; Esc itu miliknya
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !useUi.getState().youtubeSheet) latest.current(); };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
}

/* ---------- Pengirim ---------- */

const closeSend = () => useUi.setState({ letterTrack: null });

/** Tombol di pemutar. Lagunya dicatat saat dibuka, karena lagu yang diputar bisa berganti selama pesan ditulis. */
export function SendButton({ track }: { track: Track }) {
  return <button type="button" className="icon-btn" aria-label={`Kirim langit ${track.title}`} aria-haspopup="dialog" onClick={() => useUi.setState({ letterTrack: track })}><Icon name="mail" /></button>;
}

export function SendSheet() {
  const track = useUi((s) => s.letterTrack);
  const { pathname } = useLocation();
  useEffect(() => closeSend(), [pathname]); // tombol kembali di HP menutup layar ini
  return track ? <Compose track={track} /> : null;
}

async function copyLink(url: string) {
  try { await navigator.clipboard.writeText(url); toast('Link disalin. Tempel di chat.'); }
  catch { toast('Link gagal disalin. Izinkan akses papan klip, lalu coba lagi.'); }
}

function Compose({ track }: { track: Track }) {
  const [message, setMessage] = useState('');
  const [from, setFrom] = useState('');
  const sharing = useRef(false);
  const closeButton = useRef<HTMLButtonElement>(null);
  useDialogKeys(closeSend);
  const [opener] = useState(() => document.activeElement); // sebelum halaman di belakangnya dinonaktifkan
  useEffect(() => {
    closeButton.current?.focus();
    return () => { if (opener instanceof HTMLElement) opener.focus({ preventScroll: true }); };
  }, [opener]);

  const letter: Letter = { trackId: track.id, genre: track.genre, from, message };
  const url = `${location.origin}${import.meta.env.BASE_URL}${letterHash(letter)}`;
  const share = async () => {
    if (!navigator.share) { await copyLink(url); return; }
    if (sharing.current) return;
    sharing.current = true;
    try { await navigator.share({ text: shareText(letter), url }); closeSend(); }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) await copyLink(url); } // AbortError = pengguna batal memilih
    finally { sharing.current = false; }
  };
  return (
    <Scene weather={weatherOf(track)} mood="happy" label="Kirim langit" className="letter--send"
      head={<>
        <button ref={closeButton} type="button" className="icon-btn letter__close" aria-label="Tutup" onClick={closeSend}><Icon name="chevdown" /></button>
        <h2>Kirim langit</h2><p className="letter__song">{track.title} · {track.artist}</p>
      </>}
      held={<div className="letter__paper">
        <textarea className="letter__msg" aria-label="Pesan" placeholder="Tulis pesan pendek" rows={3} maxLength={MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value.replace(/[\r\n]+/g, ' '))} />
        <small aria-hidden="true">{message.length}/{MESSAGE_MAX}</small>
        <label>Dari <input type="text" placeholder="namamu (boleh kosong)" autoComplete="given-name" maxLength={FROM_MAX} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      </div>}
      foot={<>
        <button type="button" className="letter__go" onClick={() => void share()}>Kirim</button>
        <button type="button" className="letter__alt" onClick={() => void copyLink(url)}>Salin link</button>
      </>} />
  );
}

/* ---------- Penerima ---------- */

type Found = { state: 'loading' | 'consent' | 'gone' | 'network' } | { state: 'ready'; track: Track };

async function findTrack(l: Letter): Promise<Found> {
  const known = trackById(l.trackId);
  if (known) return { state: 'ready', track: known };
  try {
    const videoId = videoIdOf(l.trackId);
    if (videoId) return { state: 'ready', track: await lookupVideo(videoId) };
    const track = letterSource(l) === 'jamendo' ? await jamendo?.byId(l.trackId, l.genre) : null;
    return track ? { state: 'ready', track } : { state: 'gone' };
  } catch (e) {
    return { state: e instanceof YoutubeLookupError && e.gone ? 'gone' : 'network' };
  }
}

/** Cari lagu kiriman begitu katalog siap. Lagu YouTube menunggu izin: sebelum itu YouTube tidak dihubungi. */
function useLetterTrack(letter: Letter): [Found, () => void] {
  const catalog = useLibrary((s) => s.status);
  const allowed = useSettings((s) => s.youtube);
  const [found, setFound] = useState<Found>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const waiting = letterSource(letter) === 'youtube' && !allowed;
  useEffect(() => {
    if (waiting || catalog !== 'ready') return;
    let live = true;
    void findTrack(letter).then((f) => { if (live) setFound(f); });
    return () => { live = false; };
  }, [letter, waiting, catalog, attempt]);
  const retry = () => {
    setFound({ state: 'loading' });
    setAttempt((n) => n + 1);
    if (useLibrary.getState().status === 'error') void useLibrary.getState().retry();
  };
  if (waiting) return [{ state: 'consent' }, retry];
  return [catalog === 'error' ? { state: 'network' } : catalog === 'ready' ? found : { state: 'loading' }, retry];
}

export function ReceivedLetter() {
  const { pathname, hash } = useLocation();
  const open = pathname === '/' && isLetterHash(hash);
  useEffect(() => {
    if (!open) return;
    useUi.setState({ letterOpen: true });
    return () => useUi.setState({ letterOpen: false });
  }, [open]);
  return open ? <Received key={hash} hash={hash} /> : null;
}

function Received({ hash }: { hash: string }) {
  const [letter] = useState(() => parseLetter(hash));
  return letter ? <Opened letter={letter} /> : <Lost weather="rain" title="Langitnya tidak ketemu" text="Link ini terpotong atau salah salin. Minta dikirim ulang, ya." />;
}

/** replace: tombol kembali tidak membuka surat yang baru ditutup. */
function useGoHome() {
  const navigate = useNavigate();
  return () => void navigate('/', { replace: true });
}

function Lost({ weather, title, text, retry }: { weather: Weather; title: string; text: string; retry?: () => void }) {
  const home = useGoHome();
  useDialogKeys(home);
  return (
    <Scene weather={weather} mood="sleep" label={title} className="letter--read"
      head={<><h1>{title}</h1><p>{text}</p></>} held={<Envelope />}
      foot={<>
        {retry && <button type="button" className="letter__go" onClick={retry}>Coba lagi</button>}
        <button type="button" className={retry ? 'letter__link' : 'letter__go'} onClick={home}>Pilih langit sendiri</button>
      </>} />
  );
}

function Opened({ letter }: { letter: Letter }) {
  const navigate = useNavigate();
  const home = useGoHome();
  const [found, retry] = useLetterTrack(letter);
  useDialogKeys(home);
  const weather = letterWeather(letter);
  if (found.state === 'gone') return <Lost weather={weather} title="Langitnya tidak ketemu" text="Lagu di surat ini sudah tidak ada." />;
  if (found.state === 'network') return <Lost weather={weather} title="Suratnya belum terbuka" text="Cek koneksi internetmu, lalu coba lagi." retry={retry} />;

  const track = found.state === 'ready' ? found.track : null;
  const play = () => {
    if (!track) { useUi.setState({ youtubeSheet: true }); return; }
    useLibrary.getState().addTracks([track]);
    playTrack(track.id, [track.id]);
    // ditolak (mode offline): pesannya sudah tampil, surat tetap terbuka
    if (!needsConsent(track) && usePlayer.getState().currentId === track.id) void navigate('/putar');
  };
  const message = letter.message ? `“${letter.message}”` : 'Ada lagu untukmu';
  return (
    <Scene weather={weather} mood="happy" label="Kiriman langit" className="letter--read"
      head={<><p>{senderLine(letter)}</p><h1 className={letter.message.length > LONG_MESSAGE ? 'is-long' : ''}>{message}</h1></>}
      held={<Envelope sealed />}
      foot={<>
        <div className="letter__track" aria-live="polite">
          <h2>{track ? track.title : found.state === 'consent' ? 'Lagu dari YouTube' : 'Membuka surat…'}</h2>
          <p>{track ? cleanText(track.artist, 200) : found.state === 'consent' ? 'Butuh izinmu untuk memutar' : '\u00a0'}</p>
        </div>
        <button type="button" className="letter__go" disabled={found.state === 'loading'} onClick={play}>Putar lagunya</button>
        <button type="button" className="letter__link" onClick={home}>Balas dengan langitmu</button>
      </>} />
  );
}

const Envelope = ({ sealed = false }: { sealed?: boolean }) => (
  <svg className="letter__envelope" viewBox="-2 -2 170 108" aria-hidden="true">
    <rect width="166" height="104" rx="16" fill="#FFF9F3" stroke="var(--l-h1)" strokeWidth="3" />
    <path d="M4 8L83 62L162 8" fill="none" stroke="var(--l-h1)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    {sealed && <circle cx="83" cy="58" r="15" fill="#F5A3B2" />}
  </svg>
);
