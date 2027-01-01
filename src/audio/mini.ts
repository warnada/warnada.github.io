import { SPLIT_QUERY } from '@/lib/split';
import { dismissToast, toast, useUi } from '@/store/ui';
import { moveVideo, onVideoReturn, usePlayer, videoVisibility } from './engine';
import { inMini, setMiniHost } from './youtube';

/** Document Picture-in-Picture: jendela kecil yang selalu di atas aplikasi lain. Baru ada di Chrome dan Edge desktop. */
interface DocumentPip { requestWindow(o: { width: number; height: number }): Promise<Window> }
const pip = (window as Window & { documentPictureInPicture?: DocumentPip }).documentPictureInPicture;
export const canMini = !!pip;

/** Potret kecil: 240 adalah lebar tersempit dari Chrome, dengan video setinggi batas 200px YouTube, lalu judul dan tombol. */
const SIZE = { width: 240, height: 300 };
const HINT_MS = 10_000;

/** Lagu sedang diputar saat tombol ditekan. Dicatat di awal karena halaman bisa tersembunyi dan terjeda sebelum jendelanya siap. */
let playing = false;
let opening = false;

/** Salin tampilan aplikasi: lembar gaya, tema, dan warna aksen. */
function dress(doc: Document) {
  doc.title = 'Warnada';
  doc.documentElement.lang = 'id';
  document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>('link[rel="stylesheet"],style').forEach((el) => {
    const copy = doc.importNode(el, true);
    if (el instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = el.href; // alamat lengkap
    doc.head.append(copy);
  });
}

export async function openMini() {
  if (!pip || opening || useUi.getState().mini) return;
  const { video } = usePlayer.getState();
  playing = video === 'playing' || video === 'loading';
  opening = true;
  try {
    const win = await pip.requestWindow(SIZE);
    dress(win.document);
    win.document.addEventListener('visibilitychange', videoVisibility);
    win.addEventListener('pagehide', leave);
    useUi.setState({ mini: win });
  } catch {
    toast('Jendela mini tidak bisa dibuka. Coba tekan tombolnya sekali lagi.');
  } finally { opening = false; }
}
export const closeMini = () => useUi.getState().mini?.close();
export const toggleMini = () => { if (useUi.getState().mini) closeMini(); else void openMini(); };

/** Bingkai di jendela mini siap: pindahkan videonya ke sana. */
export function enterMini(host: HTMLElement | null | undefined) {
  if (host && !inMini()) moveVideo(() => setMiniHost(host), playing);
}
/** Jendela mini ditutup: video kembali ke halaman. */
function leave() {
  const back = () => { setMiniHost(null); useUi.setState({ mini: null }); };
  if (inMini()) moveVideo(back); else back();
}

let hinted = false;
onVideoReturn(() => {
  if (hinted) return; // cukup sekali per kunjungan
  if (!canMini && matchMedia(SPLIT_QUERY).matches) return; // sudah memakai layar terpisah
  hinted = true;
  if (!canMini) { toast('Musik YouTube dijeda karena Warnada tidak terlihat.', { label: 'Lihat caranya', to: '/panduan#latar' }, HINT_MS); return; }
  const id = toast('Musik YouTube dijeda karena Warnada tidak terlihat. Jendela mini membuatnya tetap jalan.', { label: 'Jendela mini', run: () => { dismissToast(id); void openMini(); } }, HINT_MS);
});
