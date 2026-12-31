import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { currentTrack, usePlayer } from '@/audio/engine';
import { useTime } from '@/audio/hooks';
import { enterMini } from '@/audio/mini';
import { visibleStrip, type MiniStrip } from '@/lib/miniEdge';
import { useLibrary } from '@/store/library';
import { useUi } from '@/store/ui';
import { isYoutube } from '@/lib/youtube';
import { Gradients } from './Gradients';
import { Art } from './parts';
import { Transport } from './Player';
import { VideoPoster } from './Video';

// YouTube menolak pemutar tanpa alamat asal (error 153), jadi videonya dimuat lewat halaman kosong milik Warnada.
const FRAME_URL = new URL(`${import.meta.env.BASE_URL}mini.html`, location.href).href;

const PLACE_MS = 300;

/** Bagian jendela yang masih di dalam layar. Browser tidak memberi tahu saat jendela digeser, jadi letaknya dibaca berkala. */
function useStrip(win: Window): MiniStrip | null {
  const [strip, setStrip] = useState<MiniStrip | null>(null);
  useEffect(() => {
    const read = () => {
      const { availLeft = 0, availWidth } = win.screen as Screen & { availLeft?: number };
      const frame = Math.max(0, win.outerWidth - win.innerWidth) / 2;
      const now = visibleStrip({ left: win.screenX + frame, width: win.innerWidth, screenLeft: availLeft, screenWidth: availWidth });
      setStrip((old) => (old?.width === now?.width && old?.side === now?.side ? old : now));
    };
    read();
    const timer = win.setInterval(read, PLACE_MS); // pewaktu jendela mini tidak diperlambat saat halaman utama tersembunyi
    return () => win.clearInterval(timer);
  }, [win]);
  return strip;
}

function Progress({ duration }: { duration: number }) {
  const t = useTime();
  return <div className="miniwin__time" aria-hidden="true"><span style={{ width: `${duration > 0 ? Math.min(100, (t / duration) * 100) : 0}%` }} /></div>;
}

/** Isi jendela mini: video, judul, dan tombol. Dirender dari halaman utama, jadi memakai pemutar dan antrean yang sama. */
export function MiniWindow() {
  const mini = useUi((s) => s.mini);
  return mini && createPortal(<Panel win={mini} />, mini.document.body);
}

function Panel({ win }: { win: Window }) {
  const id = usePlayer((s) => s.currentId);
  const off = usePlayer((s) => s.video === 'off');
  // Browser menunggu klik di jendela ini sebelum memutar bersuara; klik di halaman utama tidak dihitung.
  const waiting = usePlayer((s) => s.video === 'loading' && !s.playing && !s.buffering);
  const notice = useUi((s) => s.toast?.text); // pesan di halaman utama tidak terlihat dari sini
  useLibrary((s) => s.tracks);
  const track = id ? currentTrack() : undefined;
  const strip = useStrip(win);
  const message = notice ?? (waiting ? 'Klik videonya untuk lanjut' : undefined);

  useEffect(() => { // tema dan aksen ikut berganti
    const from = document.documentElement;
    const copy = () => Object.assign(win.document.documentElement.dataset, { theme: from.dataset.theme, accent: from.dataset.accent });
    copy();
    const mo = new MutationObserver(copy);
    mo.observe(from, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    return () => mo.disconnect();
  }, [win]);

  return (
    <main className="miniwin" aria-label="Jendela mini Warnada">
      <Gradients />
      <div className="miniwin__video">
        <iframe title="Video YouTube" src={FRAME_URL} allow="autoplay; encrypted-media; fullscreen" onLoad={(e) => enterMini(e.currentTarget.contentDocument?.getElementById('host'))} />
        {track && !isYoutube(track) && <Art track={track} src={track.artwork} className="miniwin__art" />}
        {track && isYoutube(track) && off && <VideoPoster track={track} />}
      </div>
      <Progress duration={track?.duration ?? 0} />
      <div className={`miniwin__bar ${strip ? `miniwin__bar--${strip.side}` : ''}`} style={strip ? { width: strip.width } : undefined} data-message={message ? '' : undefined}>
        <div className="miniwin__text"><strong>{track?.title ?? 'Belum ada lagu'}</strong><span className="caption" role="status">{message ?? track?.artist}</span></div>
        <Transport />
      </div>
    </main>
  );
}
