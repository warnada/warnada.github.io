/** Pembungkus tipis YouTube IFrame Player API. Satu iframe dipakai ulang antarvideo; elemennya tidak pernah dipindah karena akan memuat ulang. */
export type VideoState = 'loading' | 'playing' | 'paused' | 'ended';

interface YtPlayer {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  playVideo(): void; pauseVideo(): void; seekTo(sec: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number; getDuration(): number; destroy(): void;
  /** 0 sampai 100 */
  getVolume(): number; setVolume(volume: number): void;
}
interface YtNamespace { Player: new (el: HTMLElement, o: object) => YtPlayer }
type YtWindow = Window & { YT?: YtNamespace; onYouTubeIframeAPIReady?: () => void };

export interface YoutubeHandlers {
  onState: (s: VideoState) => void;
  /** null = pemutar YouTube sendiri gagal dimuat */
  /** `at`: detik terakhir sebelum pemutar dilepas. */
  onError: (code: number | null, at: number) => void;
  onBlocked: () => void;
}

const API_URL = 'https://www.youtube.com/iframe_api';
const API_TIMEOUT_MS = 15000;
/** Iframe yang diblokir tidak mengirim peristiwa apa pun, jadi hanya bisa diketahui dari lamanya. Iklan tidak ikut terhitung: pemutar sudah siap sebelum iklan. */
const PLAYER_TIMEOUT_MS = 15000;
const STATES: Record<number, VideoState> = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'loading' };

/** Satu API per jendela: pemutar hanya mendengar pesan yang masuk ke jendela tempat API-nya dimuat. */
const apis = new WeakMap<Document, Promise<YtNamespace>>();
function loadApi(doc: Document): Promise<YtNamespace> {
  const known = apis.get(doc);
  if (known) return known;
  const api = new Promise<YtNamespace>((resolve, reject) => {
    const w = doc.defaultView as YtWindow;
    const script = doc.createElement('script');
    const fail = () => { clearTimeout(timer); apis.delete(doc); script.remove(); reject(new Error('iframe api')); }; // boleh dicoba lagi
    const timer = setTimeout(fail, API_TIMEOUT_MS);
    w.onYouTubeIframeAPIReady = () => { clearTimeout(timer); if (w.YT) resolve(w.YT); else fail(); };
    script.onerror = fail;
    script.src = API_URL;
    doc.head.append(script);
  });
  apis.set(doc, api);
  return api;
}

let stageHost: HTMLElement | null = null;
let miniHost: HTMLElement | null = null;
export const setYoutubeHost = (el: HTMLElement | null) => { stageHost = el; };
/** Tempat pemutar di jendela mini; menang atas yang di halaman. Lepas dulu pemutarnya sebelum mengganti tempat. */
export const setMiniHost = (el: HTMLElement | null) => { miniHost = el; };
export const inMini = () => !!miniHost;
const currentHost = () => miniHost ?? stageHost;

export function createYoutube(handlers: YoutubeHandlers) {
  let player: YtPlayer | null = null;
  let ready = false;
  /** Video ini sudah pernah berputar. Sebelum itu pemutar melaporkan detik 0, bukan posisi yang diminta. */
  let started = false;
  let wanted: { videoId: string; startSeconds: number } | null = null;
  /** Bagian dari volume pilihan pengguna di pemutar YouTube: 1 = tidak diubah. */
  let level = 1;
  let readyTimer: ReturnType<typeof setTimeout> | undefined;
  let userVolume = 100;
  let dimmed = false;

  const applyLevel = () => {
    if (!ready || !player || (level === 1 && !dimmed)) return; // selama tidak mengecil, volume milik pengguna tidak disentuh
    if (!dimmed) userVolume = player.getVolume();
    dimmed = level < 1;
    player.setVolume(Math.round(userVolume * level));
  };

  const stop = () => {
    wanted = null; ready = false;
    clearTimeout(readyTimer);
    try { player?.destroy(); } catch { /* iframe sudah hilang */ }
    player = null;
    currentHost()?.replaceChildren();
  };
  const time = () => (ready && started ? player?.getCurrentTime() ?? 0 : wanted?.startSeconds ?? 0);
  const fail = (code: number | null) => { const at = time(); stop(); handlers.onError(code, at); };

  async function load(videoId: string, startSeconds = 0) {
    const mine = wanted = { videoId, startSeconds };
    started = false;
    if (player) { if (ready) player.loadVideoById(mine); return; } // belum siap: onReady memakai wanted terbaru
    const host = currentHost();
    if (!host) { fail(null); return; }
    let YT: YtNamespace;
    try { YT = await loadApi(host.ownerDocument); } catch { if (wanted === mine) fail(null); return; }
    if (wanted !== mine) return; // sudah diganti lagu lain selama menunggu
    const el = host.ownerDocument.createElement('div');
    host.replaceChildren(el);
    const current: YtPlayer = new YT.Player(el, {
      host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => { if (player !== current || !wanted) return; clearTimeout(readyTimer); ready = true; applyLevel(); current.loadVideoById(wanted); },
        onStateChange: (e: { data: number }) => { const s = STATES[e.data]; if (player !== current || !ready || !s) return; if (s === 'playing') started = true; handlers.onState(s); },
        onError: (e: { data: number }) => { if (player === current) fail(e.data); },
        onAutoplayBlocked: () => { if (player === current) handlers.onBlocked(); }
      }
    });
    player = current;
    readyTimer = setTimeout(() => { if (player === current && !ready) fail(null); }, PLAYER_TIMEOUT_MS);
  }

  return {
    load, stop,
    loaded: () => !!wanted,
    play: () => { if (ready) player?.playVideo(); },
    pause: () => { if (ready) player?.pauseVideo(); },
    setLevel: (next: number) => { if (next !== level) { level = next; applyLevel(); } },
    seek: (sec: number) => { if (wanted && !started) wanted.startSeconds = sec; if (ready) player?.seekTo(sec, true); },
    time,
    duration: () => (ready ? player?.getDuration() ?? 0 : 0)
  };
}
