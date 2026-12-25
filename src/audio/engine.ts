import { create } from 'zustand';
import type { Track } from '@/lib/types';
import { assetUrl, mediaUrl } from '@/lib/catalog';
import { pickNext, removeFromQueue, type Repeat } from '@/lib/queue';
import { useLibrary } from '@/store/library';
import { isOffline, useSettings } from '@/store/settings';
import { useSession } from '@/store/session';
import { useSleep } from '@/store/sleep';
import { recordHeard } from '@/store/trail';
import { dismissToast, toast, useUi, videoCovered } from '@/store/ui';
import { useYoutubeBrowse } from '@/store/youtube';
import { isYoutube, playerErrorMessage, videoIdOf, watchUrl } from '@/lib/youtube';
import { moodOf } from '@/lib/mood';
import { formatTime } from '@/lib/format';
import { createAway } from './away';
import { createMeter } from './meter';
import { createYoutube, type VideoState } from './youtube';

interface PlayerState {
  currentId: string | null;
  queue: string[];
  playing: boolean;
  buffering: boolean;
  duration: number;
  shuffle: boolean;
  repeat: Repeat;
  /** status video YouTube; 'off' = pemutar YouTube tidak dimuat */
  video: 'off' | VideoState;
}
export const usePlayer = create<PlayerState>(() => ({ currentId: null, queue: [], playing: false, buffering: false, duration: 0, shuffle: false, repeat: 'off', video: 'off' }));

const audio = new Audio();
audio.preload = 'metadata';

/** Posisi lagu YouTube yang dipulihkan tetapi belum dimuat (menunggu pengguna menekan putar). */
let resumeAt = 0;
/** Timer tidur habis saat video tertutup lembar: menutup lembarnya tidak boleh memutar lagi. */
let keepStopped = false;
const jumpListeners = new Set<() => void>();
const jumped = () => jumpListeners.forEach((cb) => cb());
const onYoutube = () => isYoutube(currentTrack());
/** Aturan YouTube: video hanya boleh diputar saat terlihat. */
const videoVisible = () => !document.hidden && !videoCovered(useUi.getState());
const canResumeVideo = () => !keepStopped && usePlayer.getState().video !== 'off' && videoVisible();

let askedId = 0;
const away = createAway({
  pause: () => pauseVideo(),
  resume: () => yt.play(),
  canResume: canResumeVideo,
  isPaused: () => usePlayer.getState().video === 'paused',
  ask: () => {
    askedId = toast(`Musik YouTube dijeda saat kamu keluar. Lanjut dari ${formatTime(getTime())}.`, { label: 'Lanjutkan', run: () => { if (usePlayer.getState().video === 'paused') toggle(); } }, 0);
  },
  unask: () => { if (askedId) dismissToast(askedId); askedId = 0; }
});

const yt = createYoutube({
  onState: (s) => {
    const was = usePlayer.getState().video;
    if (s === 'playing' && !videoVisible()) { if (document.hidden) away.startedHidden(); yt.pause(); return; }
    if (s === 'playing') away.settle();
    usePlayer.setState({ video: s, playing: s === 'playing' || (s === 'loading' && usePlayer.getState().playing), buffering: s === 'loading' });
    if (s === 'playing') { usePlayer.setState({ duration: yt.duration() || 0 }); jumped(); }
    if (s === 'paused' && was !== 'paused') savePosition(true);
    if (s === 'ended') trackEnded();
  },
  onError: (code) => {
    const id = usePlayer.getState().currentId;
    const videoId = id && videoIdOf(id);
    usePlayer.setState({ video: 'off', playing: false, buffering: false });
    if (code === null) toast('Pemutar YouTube gagal dimuat. Cek koneksi atau pemblokir iklan, lalu coba lagi.');
    else toast(playerErrorMessage(code), videoId ? { label: 'Buka di YouTube', run: () => window.open(watchUrl(videoId), '_blank') } : undefined, 8000);
  },
  onBlocked: () => { usePlayer.setState({ playing: false, buffering: false }); if (!away.blocked()) toast('Ketuk videonya untuk mulai memutar.'); }
});

export const getTime = () => (onYoutube() ? (yt.loaded() ? yt.time() : resumeAt) : audio.currentTime);
export { isOffline };
/** Koleksi dulu, lalu hasil cari dan daftar populer YouTube. */
export const trackById = (id: string | null) => (id ? useLibrary.getState().tracks.find((t) => t.id === id) ?? useYoutubeBrowse.getState().pool.get(id) : undefined);
/** Masukkan satu lagu dari hasil cari atau daftar populer YouTube ke koleksi, saat diputar atau disukai. */
export function adoptTrack(id: string) {
  const t = useYoutubeBrowse.getState().pool.get(id);
  if (t) useLibrary.getState().addTracks([t]); // lagu yang sudah ada di koleksi dilewati addTracks
}
export const currentTrack = () => trackById(usePlayer.getState().currentId);

export function canPlay(t: Track): boolean {
  if (isYoutube(t)) return !isOffline() && useSettings.getState().youtube;
  return !isOffline() || useLibrary.getState().downloaded.has(t.id);
}

/** Lagu YouTube yang hanya tertahan persetujuan (belum setuju, atau teksnya diperbarui): bisa diketuk untuk membuka lembar izin. */
export const needsConsent = (t: Track): boolean => isYoutube(t) && !isOffline() && !useSettings.getState().youtube;

export function playTrack(id: string, queue?: string[]) {
  const t = trackById(id);
  if (!t) return;
  if (needsConsent(t)) { useUi.setState({ youtubeSheet: true }); return; }
  if (!canPlay(t)) { toast(isYoutube(t) ? 'Lagu YouTube hanya bisa diputar saat online.' : 'Mode offline aktif. Unduh lagunya dulu, ya.'); return; }
  adoptTrack(id);
  meter.sync(); // posisi masih milik lagu lama
  if (queue) usePlayer.setState({ queue });
  else if (!usePlayer.getState().queue.includes(id)) usePlayer.setState({ queue: [id] });
  usePlayer.setState({ currentId: id, buffering: true });
  useSession.getState().played(id);
  const videoId = isYoutube(t) ? videoIdOf(id) : null;
  if (videoId) { playVideo(videoId); return; }
  stopVideo();
  audio.src = mediaUrl(t.audio);
  void audio.play().catch(() => { if (!onYoutube()) usePlayer.setState({ playing: false, buffering: false }); });
  setSession(t);
}

function playVideo(videoId: string, at = 0) {
  audio.pause();
  resumeAt = at;
  useUi.setState({ sleepSheet: false, letterTrack: null, letterOpen: false }); // layar tidur dan surat menutupi video, jadi ditutup dulu
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null; // iframe YouTube mengatur miliknya sendiri
  usePlayer.setState({ video: 'loading', playing: false, buffering: true, duration: 0 });
  void yt.load(videoId, at);
  jumped();
}
function stopVideo() {
  if (usePlayer.getState().video === 'off') return;
  yt.stop();
  away.settle();
  usePlayer.setState({ video: 'off' });
}
/** Jeda sementara saat video tertutup lembar atau tab disembunyikan. true = tadinya sedang diputar. */
export function pauseVideo(): boolean {
  const { video } = usePlayer.getState();
  if (video !== 'playing' && video !== 'loading') return false;
  keepStopped = false;
  yt.pause();
  return true;
}
/** Tidak menunggu status 'paused': lembar bisa ditutup sebelum YouTube sempat melaporkan jedanya. */
export const resumeVideo = () => { if (canResumeVideo()) yt.play(); };
/** Volume 0 sampai 1 untuk kedua pemutar. */
export function setVolume(level: number) { audio.volume = level; yt.setLevel(level); }
/** Berhenti tanpa membalik keadaan seperti toggle(): lagu yang sudah dijeda tetap dijeda. */
export function stopPlaying() {
  keepStopped = true;
  audio.pause();
  const { video } = usePlayer.getState();
  if (video === 'playing') yt.pause();
  if (video !== 'loading') return;
  resumeAt = yt.time(); // video yang masih dimuat bisa mulai sendiri setelah dijeda, jadi dilepas; tombol putar memuatnya lagi di posisi ini
  savePosition(true);
  stopVideo();
  usePlayer.setState({ playing: false, buffering: false });
}
/** Lepas pemutar YouTube dan lagu YouTube dari antrean (saat persetujuan dicabut). */
export function dropYoutube() {
  const wasYoutube = onYoutube();
  stopVideo();
  usePlayer.setState((s) => ({ queue: s.queue.filter((id) => !videoIdOf(id)), ...(wasYoutube ? { currentId: null, playing: false, buffering: false, duration: 0 } : {}) }));
}

export function toggle() {
  const { currentId, video } = usePlayer.getState();
  if (!currentId) return;
  const videoId = onYoutube() ? videoIdOf(currentId) : null;
  if (videoId) {
    if (video === 'playing') yt.pause();
    else if (!yt.loaded()) { if (isOffline()) toast('Lagu YouTube hanya bisa diputar saat online.'); else playVideo(videoId, resumeAt); }
    else if (videoVisible()) yt.play();
    return;
  }
  if (audio.paused) void audio.play().catch(() => toast('Tidak bisa memutar lagu ini.')); else audio.pause();
}
export const seekBy = (delta: number) => seek(getTime() + delta);
export const seek = (sec: number) => {
  if (!Number.isFinite(sec)) return;
  meter.sync();
  jumpTo(sec);
  meter.restart();
};
function jumpTo(sec: number) {
  if (onYoutube()) {
    const to = Math.max(0, Math.min(sec, usePlayer.getState().duration || sec));
    if (yt.loaded()) yt.seek(to); else resumeAt = to;
    jumped();
    return;
  }
  audio.currentTime = Math.max(0, Math.min(sec, audio.duration || sec));
}

function step(dir: 1 | -1, auto = false) {
  const { queue, currentId, shuffle, repeat } = usePlayer.getState();
  const isPlayable = (id: string) => { const t = trackById(id); return !!t && canPlay(t); };
  const d = pickNext({ queue, currentId, shuffle, repeat, auto, isPlayable, random: Math.random }, dir);
  if (d.type === 'play') playTrack(d.id);
  else if (d.type === 'restart') { seek(0); if (onYoutube()) yt.play(); else void audio.play(); }
  else if (auto) usePlayer.setState({ playing: false });
}
export const next = () => step(1);
export const prev = () => { if (getTime() > 3) seek(0); else step(-1); };
export const removeQueueItem = (id: string) => usePlayer.setState((s) => ({ queue: removeFromQueue(s.queue, s.currentId, id) }));
export const toggleShuffle = () => usePlayer.setState((s) => ({ shuffle: !s.shuffle }));
export const cycleRepeat = () => usePlayer.setState((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' }));

/** Peristiwa <audio> diabaikan saat lagu YouTube aktif (mis. 'pause' yang datang terlambat setelah pindah lagu). */
const onAudio = (type: string, run: () => void) => audio.addEventListener(type, () => { if (!onYoutube()) run(); });
onAudio('play', () => usePlayer.setState({ playing: true }));
onAudio('pause', () => usePlayer.setState({ playing: false }));
onAudio('waiting', () => usePlayer.setState({ buffering: true }));
onAudio('playing', () => usePlayer.setState({ buffering: false, playing: true }));
onAudio('durationchange', () => usePlayer.setState({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 }));
function trackEnded() {
  const id = usePlayer.getState().currentId;
  if (id) useSession.getState().remember(id, 0);
  if (useSleep.getState().timer?.choice === 'track') { // timer "Akhir lagu" menang atas antrean dan ulangi
    useSleep.setState({ timer: null });
    usePlayer.setState({ playing: false, buffering: false });
    return;
  }
  step(1, true);
}
onAudio('ended', trackEnded);
onAudio('error', () => {
  usePlayer.setState({ playing: false, buffering: false });
  toast(isOffline() ? 'Lagu ini belum diunduh.' : 'Lagu gagal dimuat. Coba lagi.');
});
const SAVE_EVERY_MS = 5000;
let lastSaved = 0;
function savePosition(force = false) {
  const id = usePlayer.getState().currentId;
  const now = Date.now();
  if (!id || (!force && now - lastSaved < SAVE_EVERY_MS)) return;
  lastSaved = now;
  useSession.getState().remember(id, getTime());
}
onAudio('pause', () => savePosition(true));
setInterval(() => { if (usePlayer.getState().video === 'playing') savePosition(); }, SAVE_EVERY_MS);
addEventListener('pagehide', () => savePosition(true));

/** Jejak langit: hitung detik yang benar-benar terdengar. */
const meter = createMeter({
  listening: () => { const { currentId, playing, buffering } = usePlayer.getState(); return playing && !buffering ? currentId : null; },
  position: getTime,
  now: Date.now,
  record: (id, seconds) => { const t = trackById(id); if (t) recordHeard(moodOf(t) ?? 'youtube', seconds); }
});
const HEARD_EVERY_MS = 10_000;
usePlayer.subscribe(() => { if (meter.changed()) meter.sync(); });
setInterval(meter.sync, HEARD_EVERY_MS);
addEventListener('pagehide', meter.sync);
document.addEventListener('visibilitychange', () => { if (document.hidden) { savePosition(true); away.hide(); } else away.show(); });
onAudio('timeupdate', () => {
  savePosition();
  if (!('mediaSession' in navigator) || !audio.duration) return;
  try { navigator.mediaSession.setPositionState({ duration: audio.duration, position: audio.currentTime, playbackRate: audio.playbackRate }); } catch { /* abaikan */ }
});

/** Pulihkan lagu terakhir (dalam keadaan jeda) di posisi terakhirnya. false = tidak ada yang bisa dipulihkan. */
export function restoreLast(): boolean {
  const { last } = useSession.getState();
  const t = last ? trackById(last.id) : undefined;
  if (!last || !t || usePlayer.getState().currentId || !canPlay(t)) return false;
  usePlayer.setState({ currentId: t.id, queue: useLibrary.getState().tracks.map((x) => x.id) });
  if (isYoutube(t)) { resumeAt = last.position; return true; } // video baru dimuat saat pengguna menekan putar
  audio.src = mediaUrl(t.audio);
  audio.addEventListener('loadedmetadata', () => { audio.currentTime = Math.min(last.position, audio.duration || last.position); }, { once: true });
  setSession(t);
  return true;
}

function setSession(t: Track) {
  if (!('mediaSession' in navigator)) return;
  const icon = (s: number) => ({ src: assetUrl(`icons/icon-${s}.png`), sizes: `${s}x${s}`, type: 'image/png' });
  navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: [icon(192), icon(512)] });
}
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', toggle);
  ms.setActionHandler('pause', toggle);
  ms.setActionHandler('previoustrack', prev);
  ms.setActionHandler('nexttrack', next);
  ms.setActionHandler('seekto', (d) => { if (d.seekTime != null) seek(d.seekTime); });
  ms.setActionHandler('seekbackward', (d) => seek(getTime() - (d.seekOffset ?? 10)));
  ms.setActionHandler('seekforward', (d) => seek(getTime() + (d.seekOffset ?? 10)));
}

/** Berlangganan peristiwa waktu yang tidak datang dari putaran normal (seek, ganti lagu). */
export function onTimeJump(cb: () => void): () => void {
  const evs = ['seeked', 'loadstart', 'emptied'] as const;
  evs.forEach((e) => audio.addEventListener(e, cb));
  jumpListeners.add(cb);
  return () => { jumpListeners.delete(cb); evs.forEach((e) => audio.removeEventListener(e, cb)); };
}
