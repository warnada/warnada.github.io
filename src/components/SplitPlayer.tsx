import { Link } from 'react-router-dom';
import { next, playTrack, prev, toggle, trackById, usePlayer } from '@/audio/engine';
import { upcoming } from '@/lib/queue';
import type { Weather } from '@/lib/sky';
import type { Track } from '@/lib/types';
import { isYoutube } from '@/lib/youtube';
import { useLibrary } from '@/store/library';
import { useUi } from '@/store/ui';
import { Icon } from './Icon';
import { FavoriteButton, RowArt } from './parts';
import { CloudLyrics, ProgressLine } from './Player';
import { TimedSky } from './Sky';
import { VideoSlot, YoutubeLink, YoutubeMark } from './Video';
import { Wada } from './Wada';

/** Cukup untuk digulir sebentar; daftar lengkapnya ada di Antrean. */
const NEXT_ROWS_MAX = 20;

function PlayButton({ className }: { className: string }) {
  const playing = usePlayer((s) => s.playing);
  const waiting = usePlayer((s) => s.buffering && !s.playing);
  return <button type="button" className={className} aria-label={playing ? 'Jeda' : 'Putar'} onClick={toggle}>{waiting ? <span className="ring" /> : <Icon name={playing ? 'pause' : 'play'} />}</button>;
}

/** Hanya tampil bila layarnya cukup tinggi (split.css). */
function NextRows() {
  const { queue, upNext, currentId, shuffle, repeat } = usePlayer();
  useLibrary((s) => s.tracks);
  const rows = upcoming({ queue, upNext, currentId, shuffle, repeat }).flatMap((id) => trackById(id) ?? []).slice(0, NEXT_ROWS_MAX);
  if (!rows.length) return null;
  return (
    <section className="split__next" aria-labelledby="split-next-h">
      <h2 id="split-next-h">Berikutnya</h2>
      <ol>{rows.map((t) => (
        <li key={t.id}><button type="button" className="wd-row" onClick={() => playTrack(t.id)}>
          <RowArt track={t} />
          <span className="wd-row__text"><span className="wd-row__title">{t.title}</span><span className="wd-row__meta">{t.artist}</span></span>
        </button></li>))}
      </ol>
    </section>
  );
}

/** Pemutar untuk layar terpisah: video (atau langit) utuh di atas, tombol yang paling sering dipakai di bawahnya. */
export function SplitPlayer({ track, weather }: { track: Track; weather: Weather }) {
  const playing = usePlayer((s) => s.playing);
  const video = isYoutube(track);
  return (
    <section className="full split" data-genre={track.genre} aria-label="Pemutar">
      <div className="split__stage">
        {video ? <VideoSlot track={track} /> : <>
          <TimedSky className="split__sky" weather={weather} vbH={300} baseFrac={0.6} trackId={track.id} duration={track.duration} interactive />
          <div className="split__clouds"><CloudLyrics /></div>
          <Wada className="split__wada" size={64} mood={playing ? 'sing' : 'sleep'} bounce={playing} />
        </>}
      </div>
      <div className="split__line"><ProgressLine duration={track.duration} /></div>
      <div className="split__body">
        <div className="split__row">
          <div className="split__text">
            <h1>{track.title}</h1>
            {video ? <YoutubeLink track={track} className="split__by"><YoutubeMark />{track.artist}</YoutubeLink> : <span className="split__by">{track.artist}</span>}
          </div>
          <FavoriteButton id={track.id} title={track.title} />
          <PlayButton className="icon-btn split__short" />
          <button type="button" className="icon-btn split__short" aria-label="Berikutnya" onClick={next}><Icon name="next" /></button>
        </div>
        <div className="split__ctl" role="group" aria-label="Kontrol pemutar">
          <Link to="/cari" className="icon-btn" aria-label="Cari lagu"><Icon name="search" /></Link>
          <button type="button" className="icon-btn split__skip" aria-label="Sebelumnya" onClick={prev}><Icon name="prev" /></button>
          <PlayButton className="split__go" />
          <button type="button" className="icon-btn split__skip" aria-label="Berikutnya" onClick={next}><Icon name="next" /></button>
          <button type="button" className="icon-btn" aria-label="Antrean" onClick={() => useUi.setState({ queueSheet: true })}><Icon name="queue" /></button>
        </div>
      </div>
      <NextRows />
    </section>
  );
}
