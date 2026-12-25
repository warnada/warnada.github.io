import type { Track } from '@/lib/types';
import { addToQueue, adoptTrack, playNext, usePlayer } from '@/audio/engine';
import { useSession } from '@/store/session';
import { closeListSheet, useUi } from '@/store/ui';
import { Icon, type IconName } from './Icon';
import { RowArt } from './parts';
import { SheetFrame } from './Sheet';

const LABEL_ID = 'daftar-h';

function MenuItem({ icon, children, onClick }: { icon: IconName; children: string; onClick: () => void }) {
  return <button type="button" className="menu__item" onClick={onClick}><Icon name={icon} />{children}</button>;
}

/** Lembar ditutup lebih dulu: lagunya bisa membuka lembar izin, dan toast-nya harus terlihat. */
const closeThen = (run: () => void) => () => { closeListSheet(); run(); };

function TrackMenu({ track }: { track: Track }) {
  const current = usePlayer((s) => s.currentId === track.id);
  const liked = useSession((s) => s.favorites.includes(track.id));
  return (
    <>
      <div className="menu__head">
        <RowArt track={track} />
        <div className="wd-row__text"><h2 id={LABEL_ID}>{track.title}</h2><span className="wd-row__meta">{track.artist}</span></div>
      </div>
      <div className="menu">
        {!current && <>
          <MenuItem icon="playnext" onClick={closeThen(() => playNext(track.id))}>Putar berikutnya</MenuItem>
          <MenuItem icon="queue" onClick={closeThen(() => addToQueue(track.id))}>Tambah ke antrean</MenuItem>
        </>}
        <MenuItem icon={liked ? 'heartfill' : 'heart'} onClick={() => { adoptTrack(track.id); useSession.getState().toggleFavorite(track.id); }}>{liked ? 'Hapus dari Disukai' : 'Sukai'}</MenuItem>
      </div>
    </>
  );
}

/** Lembar untuk satu lagu; isinya mengikuti `listSheet`. */
export function ListSheet() {
  const sheet = useUi((s) => s.listSheet);
  if (!sheet) return null;
  return (
    <SheetFrame labelId={LABEL_ID} onClose={closeListSheet}>
      <TrackMenu track={sheet.track} />
      <button type="button" className="wd-btn wd-btn--ghost" onClick={closeListSheet}>Tutup</button>
    </SheetFrame>
  );
}
