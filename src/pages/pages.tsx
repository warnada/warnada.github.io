import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GENRES, GENRE_LABEL, type Genre, type Track } from '@/lib/types';
import { formatSize } from '@/lib/format';
import { loadLyrics } from '@/lib/catalog';
import { cacheSupported, canDownload, storageEstimate } from '@/lib/offline';
import { canPlay, playTrack, toggle, usePlayer } from '@/audio/engine';
import { useOnline } from '@/audio/hooks';
import { jamendo, useLibrary } from '@/store/library';
import { useSongWeather } from '@/store/mood';
import { useSession } from '@/store/session';
import { askYoutube, closeYoutubeSheet, useUi, type LibraryFilter } from '@/store/ui';
import { FOCUS_SEARCH_EVENT, matchTrack, readGenre, readSource, shouldAutofocus, withTerm, type SearchSource } from '@/lib/search';
import { holdHiddenPanes } from '@/lib/paneHold';
import { hasGenre } from '@/lib/library';
import { isYoutube } from '@/lib/youtube';
import { searchableTerm } from '@/lib/youtubeApi';
import { greetingFor, quickPicks } from '@/lib/home';
import { useSettings } from '@/store/settings';
import { Chip, Highlight, Skeleton, SongRow, Switch } from '@/components/parts';
import { Wada } from '@/components/Wada';
import { PageSky, SkyMini, SkyOrb, TimedSky } from '@/components/Sky';
import { SKY, weatherFor, type Weather } from '@/lib/sky';
import { MOODS, moodOf, moodQueue } from '@/lib/mood';
import { Icon } from '@/components/Icon';
import { InstallBanner } from '@/components/Overlays';
import { SleepRow } from '@/components/Sleep';
import { BekalCard } from '@/components/Bekal';
import { PlaylistShelf } from '@/components/Playlist';
import { Trail } from '@/components/Trail';
import { YoutubeMark } from '@/components/Video';
import { canBrowseYoutube, searchYoutube } from '@/store/youtube';
import { useYoutubeSearching, YoutubeSearch, YoutubeSearchBar } from './YoutubeSearch';

const RECENT_ROWS_MAX = 3;
const SEARCH_DEBOUNCE_MS = 400;
const URL_SYNC_MS = 500;
const ids = (t: Track[]) => t.map((x) => x.id);

function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="empty"><Wada size={72} mood="sleep" /><h2>{title}</h2><p>{children}</p></div>;
}
/** Muncul saat offline / Mode offline aktif, supaya lagu yang nonaktif tidak terlihat rusak. */
function OfflineNotice({ compact }: { compact?: boolean }) {
  const online = useOnline();
  const offlineMode = useSettings((s) => s.offlineMode);
  if (online && !offlineMode) return null;
  if (compact) return ( // Beranda: ruang antara pilihan langit dan pemutar mini hanya cukup untuk dua baris
    <div className="offnote" role="status">
      <Icon name="wifioff" width={18} height={18} />
      <p>{online ? 'Mode offline' : 'Offline'}: hanya lagu unduhan yang bisa diputar.</p>
      <Link to="/unduhan" className="section__more">Unduhan</Link>
    </div>
  );
  return (
    <div className="banner wd-glass wd-glass--raised" role="status">
      <Icon name="wifioff" width={24} height={24} />
      <p>{online ? 'Mode offline aktif.' : 'Kamu sedang offline.'} Hanya lagu yang sudah diunduh yang bisa diputar.</p>
      <Link to="/unduhan" className="wd-btn wd-btn--ghost">Unduhan</Link>
    </div>
  );
}
function useTracks() {
  const tracks = useLibrary((s) => s.tracks); const status = useLibrary((s) => s.status);
  return useMemo(() => ({ tracks, status }), [tracks, status]);
}
/** Untuk halaman berdaftar panjang: baris baru dirender di sela-sela, tidak menahan ketukan. Status ikut ditunda supaya daftar kosong tidak sempat tampil. */
function useDeferredTracks() {
  const view = useDeferredValue(useTracks());
  const shown = useRef(view.tracks);
  // sebelum browser menata baris baru: panel tersembunyi ditahan dan disusulkan satu per satu, tidak sekaligus
  useLayoutEffect(() => {
    if (shown.current === view.tracks) return;
    shown.current = view.tracks;
    holdHiddenPanes();
  }, [view.tracks]);
  return view;
}
export function Loading({ status }: { status: string }) {
  if (status === 'error') return (
    <div className="empty" role="alert"><h2>Katalog belum bisa dimuat</h2><p>Cek koneksimu, lalu coba lagi.</p>
      <button type="button" className="wd-btn wd-btn--accent" onClick={() => void useLibrary.getState().retry()}>Coba lagi</button></div>
  );
  if (status !== 'ready') return <Skeleton />;
  return null;
}

/** Wada langsung memutar lagu dari langit yang dipilih. */
function playMood(tracks: Track[], weather: Weather) {
  const list = tracks.filter((t) => moodOf(t) === weather && canPlay(t));
  const { currentId, playing, buffering } = usePlayer.getState();
  if (!playing && !buffering && list.some((t) => t.id === currentId)) { toggle(); return; } // langit yang sedang dijeda: lanjutkan
  const queue = moodQueue(ids(list), currentId, Math.random());
  if (queue.length) playTrack(queue[0], queue);
}

function MoodPicker({ tracks, active }: { tracks: Track[]; active: Weather | null }) {
  return (
    <div className="moods" role="group" aria-label="Pilih langit">
      {MOODS.map(({ weather, label }) => (
        <button key={weather} type="button" className="mood" aria-pressed={active === weather} disabled={!tracks.some((t) => moodOf(t) === weather && canPlay(t))} onClick={() => playMood(tracks, weather)}>
          <SkyOrb weather={weather} />{label}
        </button>))}
    </div>
  );
}

export function Home() {
  const { tracks, status } = useTracks();
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const loadingRemote = useLibrary((s) => s.loadingRemote);
  const { history, favorites, last } = useSession();
  useOnline(); useSettings((s) => s.youtube); useSettings((s) => s.offlineMode); useLibrary((s) => s.downloaded);

  const queue = useMemo(() => ids(tracks), [tracks]);
  const byId = (list: string[]) => list.flatMap((id) => tracks.find((t) => t.id === id) ?? []);
  const recent = byId(history).slice(0, RECENT_ROWS_MAX);
  const hero = tracks.find((t) => t.id === currentId) ?? tracks.find((t) => t.id === last?.id) ?? quickPicks(tracks, favorites, history, 1)[0];
  const weather = useSongWeather(hero);
  const isCurrent = !!hero && hero.id === currentId;
  const resumed = !!hero && last?.id === hero.id && last.position > 1;
  const progress = hero && last?.id === hero.id && hero.duration ? Math.min(100, (last.position / hero.duration) * 100) : 0;
  const heroAction = () => { if (!hero) return; if (isCurrent) toggle(); else playTrack(hero.id, queue); };
  const running = isCurrent && playing;

  return (
    <div className="page home">
      <Loading status={status} />
      {status === 'ready' && !hero && <Empty title="Belum ada lagu">Katalog masih kosong.</Empty>}
      {!hero && status !== 'ready' && (
        <header className="home__hello">
          <Wada size={64} mood="happy" />
          <div><p className="hello__greet">{greetingFor(new Date().getHours())}</p><h1>Lagi ngerasa apa?</h1></div>
        </header>
      )}
      {hero && weather && (
        <section className="lhero" data-weather={weather} aria-label="Langit hari ini">
          <TimedSky className="lhero__sky" weather={weather} vbH={500} baseFrac={0.7} trackId={hero.id} duration={hero.duration} fallbackT={progress / 100}>
            <div className="lhero__text">
              <p className="hello__greet">{greetingFor(new Date().getHours())}</p>
              <h1>Lagi ngerasa apa?</h1>
              <p className="lhero__sub">Pilih langitnya, Wada putarkan lagunya</p>
            </div>
            <Wada className="lhero__wada" size={80} mood={running ? 'sing' : 'happy'} bounce={running} />
          </TimedSky>
          <div className="lhero__sheet">
            <div className="lhero__now">
              <button type="button" className="continue__play" aria-label={running ? 'Jeda' : resumed || isCurrent ? 'Lanjutkan' : 'Putar'} onClick={heroAction}><Icon name={running ? 'pause' : 'play'} /></button>
              <Link to="/putar" className="continue__open" aria-label={`Buka pemutar: ${hero.title}`}>
                <span className="continue__text">
                  <span className="overline">{isYoutube(hero) ? 'Dari YouTube' : SKY[weather].title}</span>
                  <span className="continue__title" style={{ display: 'block' }}>{hero.title}</span>
                  <span className="caption" style={{ display: 'block' }}>{hero.artist}</span>
                </span>
              </Link>
            </div>
          </div>
        </section>
      )}
      {loadingRemote && <p className="caption" role="status">Memuat lagu dari Jamendo…</p>}
      {!!tracks.length && <div className="home__side">
        <MoodPicker tracks={tracks} active={hero ? moodOf(hero) : null} />
        <OfflineNotice compact />
        <SleepRow />
      </div>}
      {/* di bawah langit: di HP langit naik ke balik topbar, jadi apa pun di atasnya tertimpa */}
      {!tracks.length && <OfflineNotice />}
      <InstallBanner />
      {!!recent.length && <section className="section"><div className="section__head"><h2>Baru diputar</h2><Link to="/pustaka" className="section__more">Pustaka</Link></div>
        <div className="list list--grid">{recent.map((t) => <SongRow key={t.id} track={t} queue={queue} />)}</div></section>}
    </div>
  );
}

const setF = (libraryFilter: LibraryFilter) => useUi.setState({ libraryFilter });
export function Library() {
  const { tracks, status } = useDeferredTracks();
  const downloaded = useLibrary((s) => s.downloaded);
  const f = useUi((s) => s.libraryFilter);
  const favorites = useSession((s) => s.favorites);
  const list = useMemo(() => tracks.filter((t) => f === 'semua' || (f === 'disukai' ? favorites.includes(t.id) : f === 'offline' ? downloaded.has(t.id) : hasGenre(t, f))), [tracks, f, favorites, downloaded]);
  const queue = useMemo(() => ids(list), [list]);
  return (
    <div className="page">
      <PageSky weather={f !== 'semua' && f !== 'disukai' && f !== 'offline' ? weatherFor(f) : 'dusk'} title="Pustaka" sub={status === 'ready' ? `${list.length} lagu` : undefined} />
      <Trail />
      <PlaylistShelf />
      <div className="chips" role="group" aria-label="Filter">
        <Chip active={f === 'semua'} onClick={() => setF('semua')}>Semua</Chip>
        <Chip active={f === 'disukai'} onClick={() => setF('disukai')}>Disukai</Chip>
        <Chip active={f === 'offline'} onClick={() => setF('offline')}>Offline</Chip>
        {GENRES.map((g) => <Chip key={g} active={f === g} onClick={() => setF(g)}>{GENRE_LABEL[g]}</Chip>)}
      </div>
      <OfflineNotice />
      <Loading status={status} />
      {status === 'ready' && (list.length ? <div className="list list--grid">{list.map((t) => <SongRow key={t.id} track={t} queue={queue} showAlbum />)}</div>
        : <Empty title="Belum ada lagu di sini">{f === 'offline' ? 'Unduh lagu supaya bisa didengar tanpa internet.' : f === 'disukai' ? 'Ketuk ikon hati di sebelah lagu untuk menyimpannya di sini.' : 'Coba filter lain.'}</Empty>)}
    </div>
  );
}

export function Downloads() {
  const { tracks, status } = useDeferredTracks();
  const { downloaded, busy, download, remove } = useLibrary();
  const { offlineMode, set } = useSettings();
  const online = useOnline();
  const [est, setEst] = useState<{ usage: number; quota: number } | null>(null);
  useEffect(() => { void storageEstimate().then(setEst); }, [downloaded]);
  const mine = useMemo(() => tracks.filter((t) => downloaded.has(t.id)), [tracks, downloaded]);
  const mineQueue = useMemo(() => ids(mine), [mine]);
  const allQueue = useMemo(() => ids(tracks), [tracks]);
  const rest = tracks.filter((t) => !downloaded.has(t.id) && !isYoutube(t));
  const used = mine.reduce((n, t) => n + t.size, 0);
  return (
    <div className="page">
      <PageSky weather="meadow" title="Unduhan" sub={status === 'ready' ? `${mine.length} lagu di perangkat · ${formatSize(used)}` : undefined} />
      {status === 'ready' && cacheSupported() && <BekalCard />}
      <div className="setting wd-glass">
        <Icon name="wifioff" width={26} height={26} />
        <div className="setting__text"><strong id="off">Mode offline</strong><span className="caption">Hanya memutar lagu yang sudah diunduh. Hemat kuota.{!online && ' Kamu sedang tanpa internet.'}</span></div>
        <Switch on={offlineMode} onChange={(v) => set({ offlineMode: v })} labelId="off" />
      </div>
      <div className="wd-glass" style={{ padding: 16, display: 'grid', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Penyimpanan</strong><span className="caption">{mine.length} lagu · {formatSize(used)}</span></div>
        <div className="bar" role="img" aria-label="Pemakaian penyimpanan"><i style={{ width: `${est?.quota && used ? Math.max(1, (used / est.quota) * 100) : 0}%` }} /></div>
        {est && <span className="caption">Perangkat mengizinkan sekitar {formatSize(est.quota)} untuk aplikasi ini.</span>}
      </div>
      <Loading status={status} />
      {!cacheSupported() && <Empty title="Peramban belum mendukung unduhan">Coba Chrome, Edge, Safari, atau Firefox terbaru.</Empty>}
      {status === 'ready' && <>
        <section className="section"><h2>Di perangkat</h2>
          {mine.length ? <div className="list">{mine.map((t) => (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center' }}><div style={{ flex: 1, minWidth: 0 }}><SongRow track={t} queue={mineQueue} menu={false} /></div>
              <button type="button" className="icon-btn" aria-label={`Hapus unduhan ${t.title}`} onClick={() => void remove(t)}><Icon name="trash" /></button></div>))}</div>
            : <Empty title="Belum ada unduhan">Unduh lagu di bawah supaya bisa diputar tanpa internet.</Empty>}</section>
        {!!rest.length && <section className="section"><h2>Bisa diunduh</h2><div className="list">{rest.map((t) => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center' }}><div style={{ flex: 1, minWidth: 0 }}><SongRow track={t} queue={allQueue} menu={false} /></div>
            <button type="button" className="icon-btn" disabled={busy.has(t.id) || !online || !canDownload(t)} aria-label={canDownload(t) ? `Unduh ${t.title} (${formatSize(t.size)})` : `${t.title} tidak boleh diunduh`} onClick={() => void download(t)}>{busy.has(t.id) ? <span className="ring" /> : <Icon name="download" />}</button></div>))}</div></section>}
      </>}
    </div>
  );
}

const DEFAULT_SOURCE: SearchSource = canBrowseYoutube ? 'youtube' : 'warnada'; // tanpa key YouTube hanya menerima link

/**
 * Cari + Jelajah dalam satu halaman. Keadaan (kata + genre) disimpan di URL:
 * /cari?q=hujan&genre=jazz, sehingga tombol Back dan tautan dari Beranda bekerja.
 * /cari polos membuka sumber YouTube; ?sumber=warnada, kata, atau genre membuka Warnada.
 * Kata pencarian YouTube terpisah dan tidak ditulis ke URL.
 */
export function Search({ active = true }: { active?: boolean }) {
  const { tracks, status } = useTracks();
  const [params, setParams] = useSearchParams();
  const genre = readGenre(params.get('genre'));
  // saat tidak aktif, params milik halaman lain: gambar sumber bawaan supaya isinya tidak berganti begitu selesai digeser
  const youtube = (active ? readSource(params, DEFAULT_SOURCE) : DEFAULT_SOURCE) === 'youtube';
  const searching = useYoutubeSearching() && youtube;
  const [q, setQ] = useState(params.get('q') ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const recent = useSession((s) => s.recentSearches);
  const { addRecentSearch, removeRecentSearch, clearRecentSearches } = useSession.getState();
  const addTracks = useLibrary((s) => s.addTracks);
  const term = q.trim().toLowerCase();
  const key = `${term}|${genre ?? ''}`;

  const setGenre = (g: Genre | null) => {
    const next = new URLSearchParams(params);
    if (g) next.set('genre', g); else next.delete('genre');
    next.set('sumber', 'warnada'); // "Semua" menghapus genre, tetapi tetap di Warnada
    setParams(next, { replace: true });
  };
  const setSource = (source: SearchSource, push = false) => {
    const next = new URLSearchParams(window.location.search);
    const same = next.get('sumber') === source; // ketukan ganda tidak menambah riwayat dua kali
    next.set('sumber', source);
    setParams(next, { replace: !push || same });
  };
  const toTop = useRef(false);
  useLayoutEffect(() => { // hasil YouTube mulai dari atas; digulir setelah berpindah supaya posisi halaman Warnada tidak ikut tertimpa
    if (youtube && toTop.current) document.querySelector('.shell__main')?.scrollTo(0, 0);
    toTop.current = false;
  }, [youtube]);
  /** Bawa kata dari hasil Warnada ke YouTube. Masuk riwayat, jadi Back kembali ke hasil Warnada. */
  const openOnYoutube = (text: string) => {
    const go = () => { toTop.current = true; setSource('youtube', true); void searchYoutube(text); };
    if (useSettings.getState().youtube) go(); else askYoutube({ text, run: go });
  };
  const searchWarnada = (text: string) => {
    const next = withTerm(new URLSearchParams(window.location.search), text);
    next.delete('genre');
    setQ(text); addRecentSearch(text); setParams(next, { replace: true });
  };
  useEffect(() => { // lembar izin yang dibuka dari sini ikut tertutup saat halaman ditinggalkan
    if (active) return closeYoutubeSheet;
  }, [active]);
  useEffect(() => { // tulis kata ke URL setelah jeda (Safari membatasi jumlah replaceState per detik); hanya saat halaman ini yang tampil
    if (!active || youtube) return;
    const timer = window.setTimeout(() => {
      const next = withTerm(new URLSearchParams(window.location.search), q);
      if (next.toString() !== window.location.search.replace(/^\?/, '')) setParams(next, { replace: true });
    }, URL_SYNC_MS);
    return () => clearTimeout(timer);
  }, [q, setParams, active, youtube]);

  const [lyr, setLyr] = useState<Record<string, string[]>>({});
  useEffect(() => { // muat lirik sekali untuk pencarian berbasis lirik
    if (!tracks.length) return;
    void Promise.all(tracks.map((t) => loadLyrics(t).then((l) => [t.id, l.map((x) => x.text)] as const).catch(() => [t.id, []] as const)))
      .then((e) => setLyr(Object.fromEntries(e)));
  }, [tracks]);

  const [remote, setRemote] = useState<'idle' | 'loading' | 'error'>('idle');
  const [found, setFound] = useState<{ key: string; ids: Set<string> }>({ key: '', ids: new Set() });
  useEffect(() => { // pencarian katalog Jamendo (debounce + batal saat mengetik lagi)
    const source = jamendo;
    if (!active || !source || term.length < 2) return;
    const ctl = new AbortController();
    const timer = window.setTimeout(() => {
      setRemote('loading');
      source.search(q.trim(), ctl.signal, genre ?? undefined)
        .then((list) => { addTracks(list); setRemote('idle'); setFound({ key, ids: new Set(list.map((t) => t.id)) }); })
        .catch((e) => { if (!ctl.signal.aborted) { setRemote('error'); console.debug(e); } });
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [term, q, genre, key, addTracks, active]);

  // Satu potret yang menyusul di belakang ketikan: kolom dan filter langsung merespons, isi halaman dirender di sela-sela.
  // Semua masukan ditunda bersama supaya kata, hasil, dan status selalu cocok satu sama lain.
  const live = useMemo(() => ({ q, term, key, genre, tracks, status, lyr, found, remote }), [q, term, key, genre, tracks, status, lyr, found, remote]);
  const view = useDeferredValue(live);
  const inGenre = useMemo(() => { const g = view.genre; return g ? view.tracks.filter((t) => hasGenre(t, g)) : view.tracks; }, [view.tracks, view.genre]);
  const genreQueue = useMemo(() => ids(inGenre), [inGenre]);
  const results = useMemo(() => !view.term ? [] : inGenre.flatMap((t) => {
    const m = matchTrack(t, view.term, view.lyr[t.id] ?? []);
    if (m) return [{ t, line: m.kind === 'lyric' ? m.line : undefined }];
    return t.source === 'jamendo' && view.found.key === view.key && view.found.ids.has(t.id) ? [{ t, line: undefined }] : [];
  }), [view.term, inGenre, view.lyr, view.found, view.key]);
  const resultQueue = useMemo(() => results.map((r) => r.t.id), [results]);

  const ready = view.status === 'ready' && !youtube; // isi mode Warnada
  const online = useOnline();
  const offlineMode = useSettings((s) => s.offlineMode);
  const youtubeTerm = canBrowseYoutube && online && !offlineMode ? searchableTerm(view.q) : null; // null = tanpa tombol "Cari di YouTube"
  const skyWeather = weatherFor(genre ?? results[0]?.t.genre ?? 'lofi');
  const submit = (e: React.FormEvent) => { e.preventDefault(); addRecentSearch(q); inputRef.current?.blur(); };
  const onKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Escape') { if (q) setQ(''); else inputRef.current?.blur(); } };
  const pickRecent = (t: string) => { setQ(t); inputRef.current?.focus(); };
  // Halaman tetap terpasang di balik menu lain (geser antarmenu tanpa render ulang), jadi fokus diatur saat halaman ini aktif:
  // dibuka langsung (/cari polos) atau lewat menu = siap mengetik; lewat geser atau tautan bertujuan (genre/kata) = tidak dipaksa.
  const wantFocus = useRef(active && shouldAutofocus(new URLSearchParams(window.location.search)));
  const counts = useMemo(() => Object.fromEntries(GENRES.map((g) => [g, tracks.filter((t) => hasGenre(t, g)).length])) as Record<Genre, number>, [tracks]);
  useEffect(() => {
    if (!active || !wantFocus.current) return;
    wantFocus.current = false;
    if (!searching) inputRef.current?.focus({ preventScroll: true }); // posisi gulir diatur Shell; hasil YouTube masih tampil: jangan ditutupi keyboard
  }, [active, youtube, searching]);
  const activeRef = useRef(active);
  const sourceRef = useRef(youtube);
  useEffect(() => { activeRef.current = active; sourceRef.current = youtube; }, [active, youtube]);
  useEffect(() => { // klik menu Cari: fokus sekarang bila sudah tampil, atau begitu halaman ini aktif
    const focus = () => {
      const leaving = sourceRef.current !== (DEFAULT_SOURCE === 'youtube'); // menu kembali ke sumber bawaan: kolomnya berganti
      if (activeRef.current && inputRef.current && !leaving) inputRef.current.focus(); else wantFocus.current = true;
    };
    addEventListener(FOCUS_SEARCH_EVENT, focus);
    return () => removeEventListener(FOCUS_SEARCH_EVENT, focus);
  }, []);

  return (
    <div className="page search" data-source={youtube ? 'youtube' : 'warnada'}>
      {!searching && <PageSky weather={skyWeather} title={youtube ? 'Mau dengar apa?' : 'Cari di langit'} sub={!youtube ? 'Judul, artis, atau potongan lirik' : canBrowseYoutube ? undefined : 'Putar lagu dari link YouTube'} />}
      {!searching && <div className="seg search__source" role="group" aria-label="Sumber lagu">
        <button type="button" aria-pressed={!youtube} onClick={() => setSource('warnada')}>Warnada</button>
        <button type="button" aria-pressed={youtube} onClick={() => setSource('youtube')}><YoutubeMark />YouTube</button>
      </div>}
      {youtube && <YoutubeSearchBar active={active} inputRef={inputRef} />}
      {!youtube && <div className="searchhead">
        <form role="search" onSubmit={submit}>
          <label className="wd-search"><Icon name="search" width={20} height={20} />
            <input ref={inputRef} type="search" enterKeyHint="search" autoComplete="off" aria-label="Cari lagu, artis, atau lirik" placeholder="Lagu, artis, atau potongan lirik" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown} />
            {q && <button type="button" className="icon-btn search-clear" aria-label="Hapus pencarian" onClick={() => { setQ(''); inputRef.current?.focus(); }}><Icon name="close" width={18} height={18} /></button>}</label>
        </form>
        <div className="chips" role="group" aria-label="Filter genre">
          <Chip active={!genre} onClick={() => setGenre(null)}>Semua</Chip>
          {GENRES.map((g) => <Chip key={g} active={genre === g} onClick={() => setGenre(genre === g ? null : g)}>{GENRE_LABEL[g]}</Chip>)}
        </div>
      </div>}
      <OfflineNotice />
      <Loading status={view.status} />
      {view.status === 'ready' && youtube && <YoutubeSearch active={active} onWarnada={searchWarnada} />}

      {ready && !view.term && !view.genre && (
        <>
          {!!recent.length && (
            <section className="section" aria-labelledby="recent-h">
              <div className="section__head"><h2 id="recent-h">Pencarian terakhir</h2><button type="button" className="section__more" onClick={clearRecentSearches}>Hapus semua</button></div>
              <ul className="recent">{recent.map((t) => (
                <li key={t}><button type="button" className="recent__term" onClick={() => pickRecent(t)}><Icon name="search" width={16} height={16} />{t}</button>
                  <button type="button" className="recent__x" aria-label={`Hapus “${t}” dari pencarian terakhir`} onClick={() => removeRecentSearch(t)}><Icon name="close" width={14} height={14} /></button></li>))}</ul>
            </section>
          )}
          <section className="section" aria-labelledby="genre-h">
            <h2 id="genre-h">Jelajahi genre</h2>
            <div className="genre-grid">{GENRES.map((g) => (
              <button key={g} type="button" className="tile" data-genre={g} onClick={() => setGenre(g)}><SkyMini weather={weatherFor(g)} /><span className="tile__label" style={{ color: SKY[weatherFor(g)].ink }}>{GENRE_LABEL[g]}<small>{SKY[weatherFor(g)].title} · {counts[g]} lagu</small></span></button>))}</div>
          </section>
          <p className="search__hint"><Wada size={44} mood="sing" />Ingat liriknya, lupa judulnya? Ketik potongan liriknya di kolom atas.</p>
        </>
      )}

      {ready && !view.term && view.genre && (
        <section className="section" aria-labelledby="browse-h">
          <div className="section__head">
            <h2 id="browse-h">{GENRE_LABEL[view.genre]} · {inGenre.length} lagu</h2>
            {!!inGenre.length && <button type="button" className="wd-btn wd-btn--accent search__playall" onClick={() => playTrack(inGenre[0].id, genreQueue)}><Icon name="play" />Putar semua</button>}
          </div>
          {inGenre.length ? <div className="list list--grid">{inGenre.map((t) => <SongRow key={t.id} track={t} queue={genreQueue} />)}</div>
            : <Empty title="Belum ada lagu">Genre ini belum punya lagu.</Empty>}
        </section>
      )}

      {ready && !!view.term && (
        <section className="section" aria-label="Hasil pencarian">
          <p className="caption" role="status" aria-live="polite">
            {view.remote === 'loading' && !results.length ? 'Mencari…' : `${results.length} hasil untuk “${view.q.trim()}”${view.genre ? ` di ${GENRE_LABEL[view.genre]}` : ''}`}
            {view.remote === 'loading' && !!results.length && ' · mencari di Jamendo…'}
            {view.remote === 'error' && ' · pencarian Jamendo gagal, hasil lokal tetap ditampilkan'}
          </p>
          {!!results.length && youtubeTerm && <button type="button" className="wd-btn wd-btn--ghost search__yt" onClick={() => openOnYoutube(youtubeTerm)}><YoutubeMark /><span>Cari “<b>{youtubeTerm}</b>” di YouTube</span></button>}
          {!!results.length && (
            <div className="list list--grid" onClickCapture={() => addRecentSearch(q)}>{results.map(({ t, line }) => (
              <div key={t.id}><SongRow track={t} queue={resultQueue} highlight={view.q} />
                {line && <p className="snippet"><Icon name="mic" width={14} height={14} />“<Highlight text={line} term={view.q} />”</p>}</div>))}</div>
          )}
          {!results.length && view.remote !== 'loading' && (
            <div className="empty search__empty">
              <h2>Tidak ketemu</h2>
              <p>Tidak ada hasil untuk “{view.q.trim()}”{view.genre ? ` di ${GENRE_LABEL[view.genre]}` : ''}. Coba kata lain atau ejaan yang lebih pendek.</p>
              <div className="btn-row">
                {youtubeTerm && <button type="button" className="wd-btn wd-btn--accent" onClick={() => openOnYoutube(youtubeTerm)}><YoutubeMark />Cari di YouTube</button>}
                {view.genre && <button type="button" className="wd-btn wd-btn--ghost" onClick={() => setGenre(null)}>Cari di semua genre</button>}
                <button type="button" className="wd-btn wd-btn--ghost" onClick={() => setQ('')}>Hapus pencarian</button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
