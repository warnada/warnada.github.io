import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { formatLong } from '@/lib/format';
import { playList } from '@/audio/engine';
import { useOnline } from '@/audio/hooks';
import { refreshVideos, useLibrary } from '@/store/library';
import { usePlaylists } from '@/store/playlists';
import { useSettings } from '@/store/settings';
import { openListSheet } from '@/store/ui';
import { Icon } from '@/components/Icon';
import { MenuButton, SongButton } from '@/components/parts';
import { Cover } from '@/components/Playlist';
import { SortHandle, useSortable } from '@/components/Sort';
import { Loading } from './pages';

const NONE: string[] = [];

function BackButton() {
  const navigate = useNavigate();
  const { key } = useLocation();
  // 'default' = halaman pertama yang dibuka; mundur dari sini keluar dari aplikasi
  return <button type="button" className="icon-btn" aria-label="Kembali" onClick={() => { if (key === 'default') void navigate('/pustaka'); else void navigate(-1); }}><Icon name="back" /></button>;
}

function Missing({ onRemove }: { onRemove: () => void }) {
  return (
    <>
      <div className="wd-row playlist__missing"><span className="wd-row__text"><span className="wd-row__title">Lagu belum tersedia</span><span className="wd-row__meta">Datanya belum bisa dimuat</span></span></div>
      <button type="button" className="icon-btn icon-btn--slim" aria-label="Keluarkan lagu yang belum tersedia" onClick={onRemove}><Icon name="close" style={{ width: 18, height: 18 }} /></button>
    </>
  );
}

function Detail({ id }: { id: string }) {
  const playlist = usePlaylists((s) => s.lists.find((p) => p.id === id));
  const [existed] = useState(!!playlist);
  const tracks = useLibrary((s) => s.tracks);
  const loading = useLibrary((s) => s.status);
  const ready = loading === 'ready';
  const youtube = useSettings((s) => s.youtube);
  const online = useOnline();
  const ids = playlist?.ids ?? NONE;
  const move = useCallback((trackId: string, overId: string) => usePlaylists.getState().move(id, trackId, overId), [id]);
  const { sorter, status } = useSortable(ids, move);
  const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  useEffect(() => { // lengkapi video yang datanya kedaluwarsa
    if (ready && youtube && online) void refreshVideos(usePlaylists.getState().lists.find((p) => p.id === id)?.ids ?? NONE);
  }, [id, ready, youtube, online]);

  if (!playlist && existed) return <Navigate to="/pustaka" replace />;
  if (!playlist) return <div className="page"><h1>Playlist tidak ditemukan</h1><p>Mungkin sudah dihapus, atau dibuat di perangkat lain.</p><Link to="/pustaka" className="wd-btn wd-btn--accent" style={{ alignSelf: 'flex-start' }}>Ke Pustaka</Link></div>;

  const durations = ids.map((x) => byId.get(x)?.duration ?? 0);
  const total = durations.length && durations.every((d) => d > 0) ? ` · ${formatLong(durations.reduce((a, b) => a + b, 0))}` : '';
  const add = () => openListSheet({ kind: 'add', playlistId: id });
  return (
    <div className="page playlist">
      <div className="playlist__bar">
        <BackButton />
        <button type="button" className="icon-btn more" aria-haspopup="dialog" aria-label={`Menu playlist ${playlist.name}`} onClick={() => openListSheet({ kind: 'playlist', playlistId: id })}><Icon name="more" /></button>
      </div>
      <div className="playlist__head"><Cover ids={ids} /><div><h1>{playlist.name}</h1><p>{ids.length} lagu{total}</p></div></div>
      <div className="playlist__acts">
        {!!ids.length && <>
          <button type="button" className="wd-btn wd-btn--solid" disabled={!ready} onClick={() => playList(ids, false)}><Icon name="play" />Putar</button>
          <button type="button" className="wd-btn playlist__shuffle" disabled={!ready} onClick={() => playList(ids, true)}><Icon name="shuffle" />Acak</button>
        </>}
        <button type="button" className="wd-btn playlist__add" onClick={add}><Icon name="plus" />Tambah lagu</button>
      </div>
      {!ids.length && <div className="empty"><h2>Playlist masih kosong</h2><p>Tambah dari sini, atau dari tombol titik tiga di sebelah lagu mana pun.</p></div>}
      {!!ids.length && <Loading status={loading} />}
      {ready && !!ids.length && (
        <ol data-sortable className="queue" aria-label={`Lagu di ${playlist.name}`}>
          {ids.map((trackId) => {
            const track = byId.get(trackId);
            return (
              <li key={trackId} data-id={trackId} className="row-wrap">
                {track ? <><SongButton track={track} queue={ids} /><MenuButton track={track} playlistId={id} className="icon-btn--slim" /></> : <Missing onRemove={() => usePlaylists.getState().drop(id, trackId)} />}
                <SortHandle sorter={sorter} id={trackId} title={track?.title ?? 'lagu yang belum tersedia'} />
              </li>
            );
          })}
        </ol>
      )}
      {status}
    </div>
  );
}

export function PlaylistPage() {
  const { id = '' } = useParams();
  return <Detail key={id} id={id} />;
}
