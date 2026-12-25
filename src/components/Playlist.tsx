import { Link } from 'react-router-dom';
import type { Track } from '@/lib/types';
import { isYoutube, thumbUrl, videoIdOf } from '@/lib/youtube';
import { trackById } from '@/audio/engine';
import { useLibrary } from '@/store/library';
import { usePlaylists } from '@/store/playlists';
import { useSettings } from '@/store/settings';
import { openListSheet } from '@/store/ui';
import { Icon } from './Icon';
import { Art } from './parts';

const TILES = 4;

/** Gambar kecil satu lagu. Sebelum YouTube disetujui, gambarnya pun tidak diminta ke YouTube. */
export function Thumb({ track, className }: { track: Track; className?: string }) {
  const allowed = useSettings((s) => s.youtube);
  const videoId = isYoutube(track) ? videoIdOf(track.id) : null;
  return <Art track={track} src={videoId ? (allowed ? thumbUrl(videoId) : undefined) : track.artwork} className={className} />;
}

function firstKnown(ids: string[], max: number): Track[] {
  const out: Track[] = [];
  for (const id of ids) {
    const t = trackById(id);
    if (t && out.push(t) === max) break;
  }
  return out;
}

/** Sampul playlist dari gambar lagunya: empat bila cukup, satu bila kurang, ikon bila kosong. */
export function Cover({ ids, className = '' }: { ids: string[]; className?: string }) {
  useLibrary((s) => s.tracks); // re-render saat data lagunya datang
  const known = firstKnown(ids, TILES);
  const tiles = known.length === TILES ? known : known.slice(0, 1);
  return (
    <span className={`cover ${tiles.length === TILES ? 'cover--grid' : ''} ${className}`} aria-hidden="true">
      {tiles.length ? tiles.map((t) => <Thumb key={t.id} track={t} />) : <Icon name="queue" />}
    </span>
  );
}

const createPlaylist = () => openListSheet({ kind: 'name' });

export function PlaylistShelf() {
  const lists = usePlaylists((s) => s.lists);
  return (
    <section className="section" aria-labelledby="playlist-h">
      <div className="section__head"><h2 id="playlist-h">Playlist kamu</h2>{!!lists.length && <button type="button" className="section__more" onClick={createPlaylist}>Buat baru</button>}</div>
      <div className="hscroll">
        {lists.map((p) => (
          <Link key={p.id} to={`/playlist/${p.id}`} className="card card--link">
            <Cover ids={p.ids} /><span className="card__title">{p.name}</span><span className="caption">{p.ids.length} lagu</span>
          </Link>
        ))}
        {!lists.length && (
          <button type="button" className="card" onClick={createPlaylist}>
            <span className="cover cover--new" aria-hidden="true"><Icon name="plus" /></span><span className="card__title">Buat playlist</span><span className="caption">Kumpulkan lagu pilihanmu</span>
          </button>
        )}
      </div>
    </section>
  );
}
