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
  onError: (code: number | null) => void;
  onBlocked: () => void;
}

const API_URL = 'https://www.youtube.com/iframe_api';
const API_TIMEOUT_MS = 15000;
const STATES: Record<number, VideoState> = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'loading' };

let api: Promise<YtNamespace> | null = null;
function loadApi(): Promise<YtNamespace> {
  api ??= new Promise<YtNamespace>((resolve, reject) => {
    const w = window as YtWindow;
    const script = document.createElement('script');
    const fail = () => { clearTimeout(timer); api = null; script.remove(); reject(new Error('iframe api')); }; // boleh dicoba lagi
    const timer = window.setTimeout(fail, API_TIMEOUT_MS);
    w.onYouTubeIframeAPIReady = () => { clearTimeout(timer); if (w.YT) resolve(w.YT); else fail(); };
    script.onerror = fail;
    script.src = API_URL;
    document.head.append(script);
  });
  return api;
}

let host: HTMLElement | null = null;
export const setYoutubeHost = (el: HTMLElement | null) => { host = el; };

export function createYoutube(handlers: YoutubeHandlers) {
  let player: YtPlayer | null = null;
  let ready = false;
  let wanted: { videoId: string; startSeconds: number } | null = null;
  /** Bagian dari volume pilihan pengguna di pemutar YouTube: 1 = tidak diubah. */
  let level = 1;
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
    try { player?.destroy(); } catch { /* iframe sudah hilang */ }
    player = null;
    host?.replaceChildren();
  };
  const fail = (code: number | null) => { stop(); handlers.onError(code); };

  async function load(videoId: string, startSeconds = 0) {
    const mine = wanted = { videoId, startSeconds };
    if (player) { if (ready) player.loadVideoById(mine); return; } // belum siap: onReady memakai wanted terbaru
    let YT: YtNamespace;
    try { YT = await loadApi(); } catch { if (wanted === mine) fail(null); return; }
    if (wanted !== mine) return; // sudah diganti lagu lain selama menunggu
    if (!host) { fail(null); return; }
    const el = document.createElement('div');
    host.replaceChildren(el);
    const current: YtPlayer = new YT.Player(el, {
      host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => { if (player !== current || !wanted) return; ready = true; applyLevel(); current.loadVideoById(wanted); },
        onStateChange: (e: { data: number }) => { const s = STATES[e.data]; if (player === current && ready && s) handlers.onState(s); },
        onError: (e: { data: number }) => { if (player === current) fail(e.data); },
        onAutoplayBlocked: () => { if (player === current) handlers.onBlocked(); }
      }
    });
    player = current;
  }

  return {
    load, stop,
    loaded: () => !!wanted,
    play: () => { if (ready) player?.playVideo(); },
    pause: () => { if (ready) player?.pauseVideo(); },
    setLevel: (next: number) => { if (next !== level) { level = next; applyLevel(); } },
    seek: (sec: number) => { if (ready) player?.seekTo(sec, true); else if (wanted) wanted.startSeconds = sec; },
    time: () => (ready ? player?.getCurrentTime() ?? 0 : wanted?.startSeconds ?? 0),
    duration: () => (ready ? player?.getDuration() ?? 0 : 0)
  };
}
