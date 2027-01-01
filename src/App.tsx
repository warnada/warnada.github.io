import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import { useSettings } from '@/store/settings';
import { useLibrary } from '@/store/library';
import { sheetOpen, useUi } from '@/store/ui';
import { currentTrack, next, prev, restoreLast, seekBy, toggle, usePlayer } from '@/audio/engine';
import { keyInfo, SEEK_STEP_SECONDS, shortcutFor } from '@/lib/shortcuts';
import { holdHiddenPanes } from '@/lib/paneHold';
import { pageTitle } from '@/lib/title';
import { useOnline } from '@/audio/hooks';
import { LyricPanel, MiniPlayer, PlayerBar } from '@/components/Player';
import { Nav } from '@/components/parts';
import { Gradients } from '@/components/Gradients';
import { Icon } from '@/components/Icon';
import { ConsentSheet, QueueSheet, ThemeSheet, Toast, useInstall } from '@/components/Overlays';
import { ListSheet } from '@/components/ListSheet';
import { SleepSheet } from '@/components/Sleep';
import { ReceivedLetter, SendSheet } from '@/components/Letter';
import { MiniWindow } from '@/components/MiniWindow';
import { VideoStage } from '@/components/Video';
import { TabPager } from '@/components/TabPager';
import { PlaylistPage } from '@/pages/PlaylistPage';
import { Guide } from '@/pages/Guide';
import { Privacy } from '@/pages/Privacy';
import { readGenre } from '@/lib/search';
import { resolveAccent } from '@/lib/style';
import { TAB_NAMES, tabIndex } from '@/lib/tabs';
import { restoreTop, scrollMemory } from '@/lib/scrollMemory';

const PlayerPage = lazy(() => import('@/pages/PlayerPage'));

/** Jelajah digabung ke Cari. Tautan lama (/jelajah, /jelajah?g=jazz) tetap bekerja. */
function JelajahRedirect() {
  const [params] = useSearchParams();
  const genre = readGenre(params.get('g'));
  return <Navigate replace to={genre ? `/cari?genre=${genre}` : '/cari?sumber=warnada'} />;
}

function useApplyTheme() {
  const { accent, theme, followGenre } = useSettings();
  const id = usePlayer((s) => s.currentId);
  useLibrary((s) => s.tracks);
  const active = resolveAccent({ follow: followGenre, trackGenre: id ? currentTrack()?.genre : undefined, chosen: accent });
  useEffect(() => {
    const el = document.documentElement;
    if (el.dataset.accent !== active || el.dataset.theme !== theme) holdHiddenPanes();
    el.dataset.accent = active; el.dataset.theme = theme;
    const surface = getComputedStyle(el).getPropertyValue('--surface-base').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface);
  }, [active, theme]);
}

function useScrolled(sentinel: React.RefObject<HTMLElement | null>): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [sentinel]);
  return scrolled;
}

/** Pintasan keyboard global untuk pemutar (spasi, panah, N/P). */
function usePlayerShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = shortcutFor(keyInfo(e));
      if (!action || !usePlayer.getState().currentId) return;
      e.preventDefault();
      if (action === 'toggle') toggle();
      else if (action === 'next') next();
      else if (action === 'prev') prev();
      else seekBy(action === 'seek-forward' ? SEEK_STEP_SECONDS : -SEEK_STEP_SECONDS);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
}

/** Judul tab mengikuti halaman, dan lagu yang sedang diputar. */
function useDocumentTitle() {
  const { pathname } = useLocation();
  const id = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  useLibrary((s) => s.tracks);
  const track = id ? currentTrack() : undefined;
  useEffect(() => {
    document.title = pageTitle(pathname, track ? { title: track.title, artist: track.artist, playing } : null);
  }, [pathname, track, playing]);
}

function BarButtons({ className }: { className: string }) {
  const { theme, set } = useSettings();
  return <>
    <Link to="/panduan" className={className} aria-label="Panduan singkat"><Icon name="help" /></Link>
    <button type="button" className={className} aria-label={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'} onClick={() => set({ theme: theme === 'dark' ? 'light' : 'dark' })}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
    <button type="button" className={className} aria-label="Pilih warna aksen" onClick={() => useUi.setState({ themeSheet: true })}><Icon name="palette" /></button>
  </>;
}

/** Pengganti bilah atas di HP landscape, tempat bilah itu dilepas supaya isi halaman lebih tinggi. CSS menampilkan salah satunya. */
function RailActions() {
  const online = useOnline();
  return (
    <div className="railacts">
      {!online && <span role="status" title="Offline"><Icon name="wifioff" width={18} height={18} /><span className="sr-only">Offline</span></span>}
      <BarButtons className="icon-btn" />
    </div>
  );
}

function TopBar({ scrolled }: { scrolled: boolean }) {
  const { canPrompt, install } = useInstall();
  const online = useOnline();
  return (
    <header className={`topbar ${scrolled ? 'is-scrolled' : ''}`}>
      <Link to="/" className="topbar__brand"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />warnada</Link>
      {!online && <span className="overline" role="status"><Icon name="wifioff" width={16} height={16} style={{ verticalAlign: '-3px' }} /> Offline</span>}
      {canPrompt && <button type="button" className="wd-btn wd-btn--solid" onClick={install}><Icon name="install" />Pasang</button>}
      <BarButtons className="wd-btn wd-btn--icon" />
    </header>
  );
}

/** Tiap halaman kembali ke posisi gulir terakhirnya. Dipasang sebelum layar digambar, jadi tidak tampak melompat. */
function useScrollMemory(main: React.RefObject<HTMLElement | null>) {
  const location = useLocation();
  const place = useRef(location);
  const waiting = useRef(true); // posisi belum terpasang: gulir yang terjadi bukan dari pengguna, jangan disimpan
  useLayoutEffect(() => {
    const samePage = place.current.pathname === location.pathname;
    place.current = location;
    if (samePage && main.current && !waiting.current) scrollMemory.save(location, main.current.scrollTop); // saringan di URL berganti tanpa menggulir
  }, [location, main]);
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const save = () => { if (!waiting.current) scrollMemory.save(place.current, el.scrollTop); };
    el.addEventListener('scroll', save, { passive: true });
    return () => el.removeEventListener('scroll', save);
  }, [main]);
  useLayoutEffect(() => {
    if (!main.current) return;
    waiting.current = true;
    return restoreTop(main.current, scrollMemory.read(place.current), () => { waiting.current = false; });
  }, [location.pathname, main]);
}

function Shell() {
  const hasTrack = usePlayer((s) => !!s.currentId);
  const { pathname } = useLocation();
  const sentinel = useRef<HTMLDivElement>(null);
  const scrolled = useScrolled(sentinel);
  const tab = tabIndex(pathname);
  const main = useRef<HTMLElement>(null);
  useScrollMemory(main);
  return (
    <div className="shell wd-stage" data-menu={TAB_NAMES[tab]}>
      <a href="#konten" className="skip">Lewati ke konten</a>
      <Nav><RailActions /></Nav>
      <main ref={main} id="konten" tabIndex={-1} className={`shell__main ${hasTrack ? '' : 'shell__main--nomini'}`}>
        <div ref={sentinel} className="topbar-sentinel" aria-hidden="true" />
        <TopBar scrolled={scrolled} />
        {tab >= 0 ? <TabPager index={tab} /> : (
        <Routes>
          <Route path="jelajah" element={<JelajahRedirect />} />
          <Route path="playlist/:id" element={<PlaylistPage />} />
          <Route path="panduan" element={<Guide />} />
          <Route path="privasi" element={<Privacy />} />
          <Route path="*" element={<div className="page"><h1>Halaman tidak ditemukan</h1><Link to="/" className="wd-btn wd-btn--accent" style={{ alignSelf: 'flex-start' }}>Ke Beranda</Link></div>} />
        </Routes>
        )}
      </main>
      <LyricPanel />
      <PlayerBar />
      <MiniPlayer />
    </div>
  );
}

/** Halaman di belakang lembar tidak bisa difokus atau dibaca pembaca layar selama lembarnya terbuka. */
function Behind({ children }: { children: ReactNode }) {
  return <div className="behind" inert={useUi(sheetOpen)}>{children}</div>;
}

export default function App() {
  useApplyTheme();
  usePlayerShortcuts();
  useDocumentTitle();
  const load = useLibrary((s) => s.load);
  const tracks = useLibrary((s) => s.tracks);
  useEffect(() => { void load(); }, [load]);
  const youtube = useSettings((s) => s.youtube);
  useEffect(() => { restoreLast(); }, [tracks, youtube]); // lanjutkan lagu terakhir begitu katalog tersedia, atau begitu YouTube disetujui
  return (
    <>
      <Gradients />
      <Behind>
        <Routes>
          <Route path="/putar" element={<Suspense fallback={null}><PlayerPage /></Suspense>} />
          <Route path="*" element={<Shell />} />
        </Routes>
      </Behind>
      <VideoStage />
      <MiniWindow />
      <ThemeSheet />
      <QueueSheet />
      <ListSheet />
      <SendSheet />
      <ReceivedLetter />
      <ConsentSheet />
      <SleepSheet />
      <Toast />
    </>
  );
}
