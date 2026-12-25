import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { currentTrack, usePlayer } from '@/audio/engine';
import { enterMini } from '@/audio/mini';
import { useLibrary } from '@/store/library';
import { useUi } from '@/store/ui';
import { isYoutube } from '@/lib/youtube';
import { Art } from './parts';
import { Transport } from './Player';
import { VideoPoster } from './Video';

// YouTube menolak pemutar tanpa alamat asal (error 153), jadi videonya dimuat lewat halaman kosong milik Warnada.
const FRAME_URL = new URL(`${import.meta.env.BASE_URL}mini.html`, location.href).href;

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
      <div className="miniwin__video">
        <iframe title="Video YouTube" src={FRAME_URL} allow="autoplay; encrypted-media; fullscreen" onLoad={(e) => enterMini(e.currentTarget.contentDocument?.getElementById('host'))} />
        {track && !isYoutube(track) && <Art track={track} src={track.artwork} className="miniwin__art" />}
        {track && isYoutube(track) && off && <VideoPoster track={track} />}
      </div>
      <div className="miniwin__bar">
        <div className="miniwin__text"><strong>{track?.title ?? 'Belum ada lagu'}</strong><span className="caption" role="status">{notice ?? (waiting ? 'Klik videonya untuk lanjut' : track?.artist)}</span></div>
        <Transport />
      </div>
    </main>
  );
}
