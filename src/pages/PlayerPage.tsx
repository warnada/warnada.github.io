import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { currentTrack, next, prev, trackById, usePlayer } from '@/audio/engine';
import { upcoming } from '@/lib/queue';
import { useSplit } from '@/lib/split';
import { SplitPlayer } from '@/components/SplitPlayer';
import { useLibrary } from '@/store/library';
import { SendButton } from '@/components/Letter';
import { sheetOpen, useUi } from '@/store/ui';
import { FavoriteButton, MenuButton } from '@/components/parts';
import { TimedSky } from '@/components/Sky';
import { SKY } from '@/lib/sky';
import { GENRE_LABEL } from '@/lib/types';
import { Wada } from '@/components/Wada';
import { Icon } from '@/components/Icon';
import { CloudLyrics, Lyrics, Transport } from '@/components/Player';
import { LyricCloud } from '@/components/LyricCloud';
import { useLyricsStore } from '@/store/lyrics';
import { useSongWeather } from '@/store/mood';
import { canDownload } from '@/lib/offline';
import { VideoSlot, YoutubeLink, YoutubeMark } from '@/components/Video';
import { canMini, toggleMini } from '@/audio/mini';
import { isYoutube } from '@/lib/youtube';
import { useOnline } from '@/audio/hooks';
import { useAxisDrag } from '@/lib/useAxisDrag';
import { hasPreviousPage } from '@/lib/backGuard';

/** Area yang punya geser/gulir sendiri: gestur atas/bawah tidak dimulai dari sini. */
const SWIPE_BLOCKED = '.sky__slider, .full__lyrics, input, textarea';
const SWAP_MS = 420;

export default function PlayerPage() {
  const navigate = useNavigate();
  const id = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  useLibrary((s) => s.tracks);
  const track = id ? currentTrack() : undefined;
  const weather = useSongWeather(track);
  const [lyricsView, setLyricsView] = useState(false);
  const singAlong = useLyricsStore((s) => s.on);
  const mini = useUi((s) => !!s.mini);
  // video utuh di depan panel; disimpan per lagu supaya kembali ke tombol saat lagunya berganti
  const [peekId, setPeekId] = useState<string | null>(null);
  const peek = !!id && peekId === id;
  const downloaded = useLibrary((s) => (id ? s.downloaded.has(id) : false));
  const online = useOnline();
  const split = useSplit();
  const busy = useLibrary((s) => (id ? s.busy.has(id) : false));
  const back = useCallback(() => { if (hasPreviousPage(history.state)) navigate(-1); else navigate('/', { replace: true }); }, [navigate]);
  const root = useRef<HTMLElement>(null);
  const swapTimer = useRef(0);
  // Geser atas = berikutnya, bawah = sebelumnya. Konten mengikuti jari (CSS variable, tanpa render ulang), lalu masuk dari arah lawan.
  const drag = useAxisDrag({
    axis: 'y',
    accepts: (t) => !t.closest(SWIPE_BLOCKED) && !sheetOpen(useUi.getState()),
    size: () => Math.min(root.current?.clientHeight ?? 320, 320), // ambang jadi ≈ 90px; tidak perlu menyeret sepanjang layar
    onDrag: (d) => {
      const el = root.current;
      if (!el) return;
      el.dataset.dragging = 'true';
      el.style.setProperty('--sw', `${(d * 0.45).toFixed(1)}px`);
      el.style.setProperty('--so', `${Math.max(0.35, 1 - Math.abs(d) / 320).toFixed(2)}`);
    },
    onEnd: (d, committed) => {
      const el = root.current;
      if (!el) return;
      delete el.dataset.dragging;
      el.style.setProperty('--sw', '0px'); el.style.setProperty('--so', '1');
      if (!committed) return;
      const before = usePlayer.getState().currentId;
      if (d < 0) next(); else prev();
      if (usePlayer.getState().currentId === before) return; // tidak pindah (ujung antrean / mulai ulang): cukup kembali ke posisi
      el.dataset.swap = d < 0 ? 'up' : 'down';
      window.clearTimeout(swapTimer.current);
      swapTimer.current = window.setTimeout(() => { delete el.dataset.swap; }, SWAP_MS);
    }
  });
  useEffect(() => () => window.clearTimeout(swapTimer.current), []);
  useEffect(() => { // Esc menutup video utuh dulu, lalu pemutar, kecuali ada sheet terbuka (Esc itu milik sheet)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sheetOpen(useUi.getState())) { if (peek) setPeekId(null); else back(); }
    };
    addEventListener('keydown', onKey, true); // capture: dibaca sebelum handler sheet menutup dirinya
    return () => removeEventListener('keydown', onKey, true);
  }, [back, peek]);

  if (!track || !weather) return (
    <div className="full wd-stage" data-genre="lofi"><div className="full__top"><button className="icon-btn" aria-label="Tutup" onClick={back}><Icon name="chevdown" /></button></div>
      <div className="empty"><h2>Belum ada lagu</h2><p>Pilih satu lagu dari Beranda.</p></div></div>
  );
  if (split) return <SplitPlayer track={track} weather={weather} />;
  const video = isYoutube(track);
  const showLyrics = lyricsView && !video;
  const mode = video ? `lw--video ${!playing || mini ? 'lw--quiet' : ''} ${peek ? 'lw--peek' : ''}` : showLyrics ? 'lw--lyrics' : '';
  return (
    <section ref={root} className={`full lw ${mode}`} data-genre={track.genre} data-weather={weather} aria-label="Pemutar" style={{ '--sk-ink': SKY[weather].ink, '--lw-tint': SKY[weather].tint, '--lw-tint-ink': SKY[weather].tintInk } as React.CSSProperties} {...drag}>
      <div className="full__top lw__top">
        <button type="button" className="icon-btn" aria-label="Tutup pemutar" onClick={back}><Icon name="chevdown" /></button>
        <span className="lw__weather"><small>{video ? 'Diputar dari' : 'Mengudara di'}</small>{video ? <YoutubeLink track={track} className="lw__yt"><YoutubeMark />YouTube</YoutubeLink> : SKY[weather].title}</span>
        <div className="full__actions">
          {video ? null : downloaded
            ? <span className="icon-btn" role="img" aria-label="Tersedia offline" style={{ color: 'var(--accent-strong)' }}><Icon name="check" /></span>
            : <button type="button" className="icon-btn" disabled={busy || !online || !canDownload(track)} aria-label={canDownload(track) ? `Unduh ${track.title} untuk offline` : 'Lagu ini tidak boleh diunduh'} onClick={() => void useLibrary.getState().download(track)}>{busy ? <span className="ring" /> : <Icon name="download" />}</button>}
          {video && canMini && <button type="button" className="icon-btn" aria-label="Jendela mini" title="Jendela mini" aria-pressed={mini} onClick={toggleMini}><Icon name="mini" /></button>}
          {video && <button type="button" className="icon-btn" aria-label="Lirik" aria-pressed={singAlong} onClick={useLyricsStore.getState().toggle}><Icon name="mic" /></button>}
          <button type="button" className="icon-btn" aria-label="Antrean" onClick={() => useUi.setState({ queueSheet: true })}><Icon name="queue" /></button>
          {video && <MenuButton track={track} />}
          {!video && <button type="button" className="icon-btn" aria-label={lyricsView ? 'Tampilkan langit' : 'Tampilkan lirik penuh'} aria-pressed={lyricsView} style={lyricsView ? { color: 'var(--accent-strong)' } : undefined} onClick={() => setLyricsView((v) => !v)}><Icon name="mic" /></button>}
        </div>
      </div>
      <div className="lw__stage">
        <TimedSky className="lw__sky" weather={weather} vbH={600} baseFrac={0.52} trackId={track.id} duration={track.duration} interactive />
        {(!video || singAlong) && <div className="lw__clouds">{video ? <LyricCloud key={track.id} track={track} /> : <CloudLyrics />}</div>}
        <Wada className="lw__wada" size={96} mood={playing ? 'sing' : 'sleep'} bounce={playing} />
      </div>
      {showLyrics && <div className="lw__full"><Lyrics /></div>}
      <div className="lw__sheet">
        {video && <div className="lw__video"><VideoSlot track={track} /></div>}
        <div className="full__meta">
          <div><h1>{track.title}</h1><p className="muted">{track.artist}{!video && ` · ${GENRE_LABEL[track.genre]}`}</p></div>
          <SendButton track={track} />
          <FavoriteButton id={track.id} title={track.title} />
        </div>
        {track.license && (
          <p className="caption attribution">
            {track.source === 'jamendo' ? 'Musik via Jamendo · ' : ''}
            <a href={track.license.url} target="_blank" rel="noopener noreferrer">{track.license.label}</a>
          </p>
        )}
        <div className="full__controls"><Transport big /></div>
        {video ? (
          <div className="lw__bottom">
            <NextUp />
            <button type="button" className="icon-btn lw__peek" aria-label={peek ? 'Kembali ke tombol pemutar' : 'Lihat video utuh'} onClick={() => setPeekId(peek ? null : track.id)}><Icon name={peek ? 'close' : 'expand'} /></button>
          </div>
        ) : <NextUp />}
      </div>
    </section>
  );
}

/** Lagu berikutnya di antrean. Saat diacak hanya lagu dari "Putar berikutnya" yang sudah pasti. Ketuk untuk membuka antrean. */
function NextUp() {
  const { queue, upNext, currentId, shuffle, repeat } = usePlayer();
  useLibrary((s) => s.tracks);
  const t = trackById(upcoming({ queue, upNext, currentId, shuffle, repeat })[0] ?? null);
  if (!t) return null;
  return (
    <button type="button" className="nextup" onClick={() => useUi.setState({ queueSheet: true })} aria-label={`Berikutnya: ${t.title}, ${t.artist}. Buka antrean`}>
      <strong>Berikutnya</strong><span>{t.title} · {t.artist}</span>
    </button>
  );
}
