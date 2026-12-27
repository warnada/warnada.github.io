import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Track } from '@/lib/types';
import { MOOD_LABEL, SCENE, SONG_MOODS, type SongMood } from '@/lib/scene';
import { MOOD_WEATHER, weatherOfMood } from '@/lib/songMood';
import type { Weather } from '@/lib/sky';
import { isYoutube } from '@/lib/youtube';
import { cleanName, PLAYLIST_MAX, PLAYLIST_NAME_MAX, PLAYLIST_TRACKS_MAX, suggestOrder, type Playlist } from '@/lib/playlists';
import { matchTrack } from '@/lib/search';
import { addToQueue, playNext, trackById, usePlayer } from '@/audio/engine';
import { useLibrary } from '@/store/library';
import { useGuessedMood, useMoodStore } from '@/store/mood';
import { usePlaylists } from '@/store/playlists';
import { useSession } from '@/store/session';
import { closeListSheet, openListSheet, toast, useUi, type ListSheet as Sheet } from '@/store/ui';
import { Icon, type IconName } from './Icon';
import { RowArt } from './parts';
import { Cover, Thumb } from './Playlist';
import { afterSheet } from '@/sheetBack';
import { SheetFrame } from './Sheet';

const LABEL_ID = 'daftar-h';
const UNDO_MS = 6000;
/** Lebih dari ini daftar terasa berat; sisanya dicapai lewat kolom saring. */
const ADD_ROWS_MAX = 80;

const isFull = (p: Playlist) => p.ids.length >= PLAYLIST_TRACKS_MAX;
const keepTracks = (tracks: Track[]) => useLibrary.getState().addTracks(tracks); // yang sudah ada di koleksi dilewati

function MenuItem({ icon, children, onClick }: { icon: IconName; children: string; onClick: () => void }) {
  return <button type="button" className="menu__item" onClick={onClick}><Icon name={icon} />{children}</button>;
}

/** Lembar ditutup lebih dulu: lagunya bisa membuka lembar izin, dan toast-nya harus terlihat. */
const closeThen = (run: () => void) => () => { closeListSheet(); run(); };

/** Baris bercentang; mengetuknya tidak menutup lembar. */
function PickRow({ on, disabled, art, title, meta, onToggle }: { on: boolean; disabled: boolean; art: ReactNode; title: string; meta: string; onToggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} disabled={disabled} className="pick" onClick={onToggle}>
      {art}
      <span className="wd-row__text"><span className="wd-row__title">{title}</span><span className="wd-row__meta">{meta}</span></span>
      <span className="pick__tick" aria-hidden="true">{on && <Icon name="tick" />}</span>
    </button>
  );
}

function toggleIn(p: Playlist, track: Track) {
  if (p.ids.includes(track.id)) { usePlaylists.getState().drop(p.id, track.id); return; }
  keepTracks([track]);
  usePlaylists.getState().add(p.id, track.id);
}

function takeOut(p: Playlist, trackId: string) {
  const at = p.ids.indexOf(trackId);
  usePlaylists.getState().drop(p.id, trackId);
  toast(`Dikeluarkan dari ${p.name}`, { label: 'Urungkan', run: () => { usePlaylists.getState().add(p.id, trackId, at); } }, UNDO_MS);
}

const autoLabel = (guess: SongMood | null) => `Otomatis (${MOOD_LABEL[guess ?? 'calm']})`; // tanpa petunjuk langitnya tenang

function MoodItem({ track }: { track: Track }) {
  const pick = useMoodStore((s) => s.picks[track.id]), guess = useGuessedMood(track);
  return <MenuItem icon="sun" onClick={() => openListSheet({ kind: 'mood', track })}>{`Suasana lagu: ${pick ? MOOD_LABEL[pick] : autoLabel(guess)}`}</MenuItem>;
}

/** Suasana menentukan langit dan ekspresi Wada. Lembar tetap terbuka supaya pilihannya terlihat dan bisa dicoba. */
function MoodPicker({ track }: { track: Track }) {
  const pick = useMoodStore((s) => s.picks[track.id]), guess = useGuessedMood(track);
  const option = (mood: SongMood | null, label: string, weather: Weather) => (
    <button key={label} type="button" className="moodpick" aria-pressed={(pick ?? null) === mood} onClick={() => useMoodStore.getState().pick(track.id, mood)}>
      <i style={{ background: SCENE[weather].sky[0] }} aria-hidden="true" />{label}
    </button>
  );
  return (
    <>
      <div><h2 id={LABEL_ID}>Suasana lagu</h2><p className="sheet__note">Tebakan otomatis bisa meleset. Pilihanmu diingat untuk lagu ini.</p></div>
      <div className="moodpicks" role="group" aria-labelledby={LABEL_ID}>
        {option(null, autoLabel(guess), weatherOfMood(guess, track.id))}
        {SONG_MOODS.map((m) => option(m, MOOD_LABEL[m], MOOD_WEATHER[m]))}
      </div>
    </>
  );
}

function TrackMenu({ track, playlistId }: { track: Track; playlistId?: string }) {
  const current = usePlayer((s) => s.currentId === track.id);
  const liked = useSession((s) => s.favorites.includes(track.id));
  const lists = usePlaylists((s) => s.lists);
  const from = lists.find((p) => p.id === playlistId && p.ids.includes(track.id));
  /** Hasil cari bisa berganti selagi menu terbuka; tanpa ini lagunya tidak lagi dikenal pemutar. */
  const known = (run: (id: string) => void) => () => { if (!trackById(track.id)) keepTracks([track]); run(track.id); };
  return (
    <>
      <div className="menu__head">
        <RowArt track={track} />
        <div className="wd-row__text"><h2 id={LABEL_ID}>{track.title}</h2><span className="wd-row__meta">{track.artist}</span></div>
      </div>
      <div className="menu">
        {!current && <>
          <MenuItem icon="playnext" onClick={closeThen(known(playNext))}>Putar berikutnya</MenuItem>
          <MenuItem icon="queue" onClick={closeThen(known(addToQueue))}>Tambah ke antrean</MenuItem>
        </>}
        <MenuItem icon={liked ? 'heartfill' : 'heart'} onClick={() => { keepTracks([track]); useSession.getState().toggleFavorite(track.id); }}>{liked ? 'Hapus dari Disukai' : 'Sukai'}</MenuItem>
        {isYoutube(track) && <MoodItem track={track} />}
        {from && <MenuItem icon="trash" onClick={closeThen(() => takeOut(from, track.id))}>Keluarkan dari playlist ini</MenuItem>}
      </div>
      <section aria-labelledby="ke-playlist-h">
        <div className="section__head"><h3 id="ke-playlist-h">Tambah ke playlist</h3><button type="button" className="section__more" onClick={() => openListSheet({ kind: 'name', tracks: [track] })}>+ Baru</button></div>
        <div className="picks">
          {lists.map((p) => {
            const on = p.ids.includes(track.id), full = isFull(p);
            return <PickRow key={p.id} on={on} disabled={full && !on} art={<Cover ids={p.ids} />} title={p.name} meta={`${p.ids.length} lagu${full ? ' · penuh' : ''}`} onToggle={() => toggleIn(p, track)} />;
          })}
        </div>
      </section>
    </>
  );
}

/** Nama untuk playlist baru (kosong, atau berisi `tracks`) atau nama pengganti untuk `playlist`. */
function NameForm({ playlist, tracks = [] }: { playlist?: Playlist; tracks?: Track[] }) {
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(playlist?.name ?? '');
  const full = usePlaylists((s) => !playlist && s.lists.length >= PLAYLIST_MAX);
  const clean = cleanName(name);
  useEffect(() => { input.current?.focus({ preventScroll: true }); input.current?.select(); }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!clean || full) return;
    closeListSheet();
    if (playlist) { usePlaylists.getState().rename(playlist.id, clean); return; }
    const kept = tracks.slice(0, PLAYLIST_TRACKS_MAX);
    keepTracks(kept);
    const id = usePlaylists.getState().create(clean, kept.map((t) => t.id));
    if (!id) return;
    const open = () => afterSheet(() => { void navigate(`/playlist/${id}`); });
    if (!kept.length) { open(); return; }
    const count = kept.length < tracks.length ? `${kept.length} dari ${tracks.length}` : kept.length;
    toast(`${count} lagu disimpan ke ${clean}`, { label: 'Lihat', run: open }, UNDO_MS);
  };
  return (
    <form className="nameform" onSubmit={submit}>
      <h2 id={LABEL_ID}>{playlist ? 'Ganti nama playlist' : tracks.length > 1 ? 'Simpan jadi playlist' : 'Playlist baru'}</h2>
      <label className="wd-search"><input ref={input} type="text" enterKeyHint="done" autoComplete="off" maxLength={PLAYLIST_NAME_MAX} aria-label="Nama playlist" placeholder="Misalnya Perjalanan malam" value={name} onChange={(e) => setName(e.target.value)} /></label>
      {full && <p className="sheet__note" role="status">Sudah ada {PLAYLIST_MAX} playlist. Hapus salah satu untuk membuat yang baru.</p>}
      <div className="nameform__acts">
        <button type="button" className="wd-btn wd-btn--ghost" onClick={closeListSheet}>Batal</button>
        <button type="submit" className="wd-btn wd-btn--solid" disabled={!clean || full}>Simpan</button>
      </div>
    </form>
  );
}

function AddTracks({ playlist }: { playlist: Playlist }) {
  const tracks = useLibrary((s) => s.tracks);
  const [first] = useState(() => { const { favorites, history } = useSession.getState(); return [...favorites, ...history]; }); // dibekukan: urutan tidak berubah saat lagu berganti
  const [q, setQ] = useState('');
  const ordered = useMemo(() => suggestOrder(tracks, first), [tracks, first]);
  const found = useMemo(() => (q.trim() ? ordered.filter((t) => matchTrack(t, q, [])) : ordered), [ordered, q]);
  const inside = useMemo(() => new Set(playlist.ids), [playlist.ids]);
  const full = isFull(playlist);
  const note = full ? `Playlist penuh (${PLAYLIST_TRACKS_MAX} lagu)` : !found.length ? 'Tidak ada lagu yang cocok' : found.length > ADD_ROWS_MAX ? `${ADD_ROWS_MAX} dari ${found.length} lagu, saring untuk lainnya` : `${found.length} lagu`;
  return (
    <>
      <div className="sheet__head"><h2 id={LABEL_ID}>Tambah lagu</h2><button type="button" className="wd-btn wd-btn--solid" onClick={closeListSheet}>Selesai</button></div>
      <label className="wd-search"><Icon name="search" width={20} height={20} />
        <input type="search" enterKeyHint="search" autoComplete="off" aria-label="Saring lagu" placeholder="Judul atau artis" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="sheet__head"><p className="sheet__note" role="status">{note}</p><Link to="/cari?sumber=youtube" replace className="section__more" onClick={closeListSheet}>Cari di YouTube</Link></div>
      <div className="picks picks--scroll">
        {found.slice(0, ADD_ROWS_MAX).map((t) => <PickRow key={t.id} on={inside.has(t.id)} disabled={full && !inside.has(t.id)} art={<Thumb track={t} className="wd-row__art" />} title={t.title} meta={t.artist} onToggle={() => toggleIn(playlist, t)} />)}
      </div>
    </>
  );
}

/** Setelah dihapus, halaman playlist-nya sendiri yang pindah ke Pustaka. */
function removeList(p: Playlist) {
  const at = usePlaylists.getState().lists.findIndex((x) => x.id === p.id);
  usePlaylists.getState().remove(p.id);
  toast(`${p.name} dihapus`, { label: 'Urungkan', run: () => usePlaylists.getState().restore(p, at) }, UNDO_MS);
}

function PlaylistMenu({ playlist: p }: { playlist: Playlist }) {
  return (
    <>
      <div className="menu__head"><Cover ids={p.ids} /><div className="wd-row__text"><h2 id={LABEL_ID}>{p.name}</h2><span className="wd-row__meta">{p.ids.length} lagu</span></div></div>
      <div className="menu">
        <MenuItem icon="edit" onClick={() => openListSheet({ kind: 'name', playlistId: p.id })}>Ganti nama</MenuItem>
        <MenuItem icon="plus" onClick={() => openListSheet({ kind: 'add', playlistId: p.id })}>Tambah lagu</MenuItem>
        <MenuItem icon="trash" onClick={closeThen(() => afterSheet(() => removeList(p)))}>Hapus playlist</MenuItem>
      </div>
    </>
  );
}

const CloseButton = () => <button type="button" className="wd-btn wd-btn--ghost" onClick={closeListSheet}>Tutup</button>;

function Content({ sheet }: { sheet: Sheet }) {
  const playlistId = 'playlistId' in sheet ? sheet.playlistId : undefined;
  const playlist = usePlaylists((s) => s.lists.find((p) => p.id === playlistId));
  if (sheet.kind === 'track') return <><TrackMenu track={sheet.track} playlistId={playlistId} /><CloseButton /></>;
  if (sheet.kind === 'mood') return <><MoodPicker track={sheet.track} /><CloseButton /></>;
  if (sheet.kind === 'name' && !playlistId) return <NameForm tracks={sheet.tracks} />;
  if (!playlist) return <><h2 id={LABEL_ID}>Playlist sudah dihapus</h2><CloseButton /></>; // dihapus di tab lain
  if (sheet.kind === 'name') return <NameForm playlist={playlist} />;
  return sheet.kind === 'add' ? <AddTracks playlist={playlist} /> : <><PlaylistMenu playlist={playlist} /><CloseButton /></>;
}

/** Satu lembar untuk menu lagu, menu playlist, nama, dan tambah lagu; isinya mengikuti `listSheet`. */
export function ListSheet() {
  const sheet = useUi((s) => s.listSheet);
  if (!sheet) return null;
  return <SheetFrame labelId={LABEL_ID} onClose={closeListSheet} view={sheet.kind}><Content sheet={sheet} /></SheetFrame>;
}
