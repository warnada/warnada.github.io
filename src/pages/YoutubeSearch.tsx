import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { isOffline, playTrack, trackById } from '@/audio/engine';
import { useOnline } from '@/audio/hooks';
import { Icon } from '@/components/Icon';
import { Skeleton, SongRow } from '@/components/parts';
import { YoutubeMark } from '@/components/Video';
import type { Track } from '@/lib/types';
import { linkErrorMessage, lookupVideo, parseYoutubeLink, YOUTUBE_ID_PREFIX, YoutubeLookupError, youtubeTracks } from '@/lib/youtube';
import { TERM_MAX } from '@/lib/youtubeApi';
import { chartNotice, emptyNotice, searchNotice } from '@/lib/youtubeMessages';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useUi } from '@/store/ui';
import { canBrowseYoutube, clearYoutubeSearch, loadYoutubeChart, searchYoutube, useYoutubeBrowse } from '@/store/youtube';

const CHART_PREVIEW = 10;
const SKELETON_ROWS = 5;

/** Isi halaman Cari untuk sumber YouTube. Sebelum disetujui tidak ada permintaan apa pun ke YouTube. */
export function YoutubeSearch() {
  const allowed = useSettings((s) => s.youtube);
  const renew = useSettings((s) => s.youtubeRenew);
  useEffect(() => { // lembar ikut tertutup saat disetujui atau saat halaman ini ditinggalkan
    if (allowed) return;
    useUi.setState({ youtubeSheet: true });
    return () => useUi.setState({ youtubeSheet: false });
  }, [allowed]);
  if (!allowed) return (
    <div className="empty">
      <h2>{renew ? 'Persetujuan YouTube diperbarui' : 'YouTube belum aktif'}</h2>
      <p>{renew ? 'Baca dan setujui dulu untuk memakai YouTube lagi. Lagu yang kamu sukai tetap tersimpan.' : canBrowseYoutube ? 'Aktifkan dulu untuk mencari dan memutar lagu dari YouTube.' : 'Aktifkan dulu untuk memutar lagu dari link YouTube.'}</p>
      <button type="button" className="wd-btn wd-btn--accent" onClick={() => useUi.setState({ youtubeSheet: true })}>{renew ? 'Baca dan setujui' : 'Aktifkan YouTube'}</button>
    </div>
  );
  return canBrowseYoutube ? <Browse /> : <><LinkForm /><YoutubeList /></>;
}

/** Kolom cari YouTube. Kata dikirim hanya saat submit, dan tidak masuk URL atau pencarian terakhir. */
export function YoutubeSearchBar() {
  const allowed = useSettings((s) => s.youtube);
  return allowed && canBrowseYoutube ? <SearchBar /> : null;
}

function SearchBar() {
  const [text, setText] = useState(() => useYoutubeBrowse.getState().term); // kembali dari halaman lain: hasilnya masih ada, katanya juga
  const input = useRef<HTMLInputElement>(null);
  const change = (value: string) => { setText(value); if (!value) clearYoutubeSearch(); };
  const submit = (e: React.FormEvent) => { e.preventDefault(); input.current?.blur(); void searchYoutube(text); };
  const onKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); if (text) change(''); else input.current?.blur(); } };
  return (
    <div className="searchhead">
      <form role="search" onSubmit={submit}>
        <label className="wd-search"><Icon name="search" width={20} height={20} />
          <input ref={input} type="search" enterKeyHint="search" autoComplete="off" maxLength={TERM_MAX} aria-label="Cari di YouTube" placeholder="Lagu atau artis di YouTube" value={text} onChange={(e) => change(e.target.value)} onKeyDown={onKeyDown} />
          {text && <button type="button" className="icon-btn search-clear" aria-label="Hapus pencarian" onClick={() => { change(''); input.current?.focus(); }}><Icon name="close" width={18} height={18} /></button>}</label>
      </form>
    </div>
  );
}

function Browse() {
  const { term, status, results, error, failedAt } = useYoutubeBrowse();
  const online = useOnline();
  const offlineMode = useSettings((s) => s.offlineMode);
  useEffect(() => { void loadYoutubeChart(); }, [online, offlineMode]);
  if (status === 'loading') return (
    <section className="ytsection" aria-label="Hasil pencarian YouTube">
      <p className="ytsource caption"><YoutubeMark />Mencari di YouTube…</p>
      <Skeleton rows={SKELETON_ROWS} video label="Mencari di YouTube" />
    </section>
  );
  if (results.length) return (
    <section className="ytsection" aria-label="Hasil pencarian YouTube">
      <p className="ytsource caption" role="status"><YoutubeMark /><span>Hasil dari YouTube<span className="sr-only">: {results.length} lagu untuk “{term}”</span></span></p>
      <Rows tracks={results} />
    </section>
  );
  const notice = status !== 'done' ? null : error ? searchNotice(error, failedAt) : emptyNotice(term);
  return <>
    {notice && <div className="ytnotice wd-glass wd-glass--raised" role="status"><h2>{notice.title}</h2><p>{notice.body}</p></div>}
    <LinkForm />
    <Chart />
    <YoutubeList />
  </>;
}

function Rows({ tracks, queue = tracks }: { tracks: Track[]; queue?: Track[] }) {
  const ids = queue.map((t) => t.id);
  return <div className="list list--grid">{tracks.map((t) => <SongRow key={t.id} track={t} queue={ids} sourceShown />)}</div>;
}

function Chart() {
  const chart = useYoutubeBrowse((s) => s.chart);
  const loading = useYoutubeBrowse((s) => s.chartLoading);
  const error = useYoutubeBrowse((s) => s.chartError);
  const [all, setAll] = useState(false);
  const tracks = chart?.tracks ?? [];
  const waiting = error === 'offline' || error === 'offlineMode'; // dimuat sendiri begitu online lagi
  return (
    <section className="ytsection" aria-labelledby="yt-chart-h">
      <div className="section__head">
        <h2 id="yt-chart-h">Musik populer di Indonesia</h2>
        {tracks.length > CHART_PREVIEW && <button type="button" className="section__more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Lebih sedikit' : 'Lihat semua'}</button>}
      </div>
      {tracks.length ? <>
        <p className="ytsource caption"><YoutubeMark />Dari YouTube</p>
        <Rows tracks={all ? tracks : tracks.slice(0, CHART_PREVIEW)} queue={tracks} />
      </> : loading || (!chart && !error) ? <Skeleton rows={SKELETON_ROWS} video label="Memuat musik populer" /> : <>
        <p className="caption" role="status">{chartNotice(error ?? 'failed')}</p>
        {!waiting && <button type="button" className="wd-btn wd-btn--ghost" onClick={() => void loadYoutubeChart()}>Coba lagi</button>}
      </>}
    </section>
  );
}

function LinkForm() {
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);
  const errorId = useId();
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const reject = (message: string) => { setError(message); input.current?.focus(); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const parsed = parseYoutubeLink(link);
    if (!parsed.ok) { reject(linkErrorMessage(parsed.reason)); return; }
    if (isOffline()) { reject(navigator.onLine ? 'Mode offline aktif. Matikan dulu di halaman Unduhan.' : 'Kamu sedang offline. Lagu YouTube perlu internet.'); return; }
    setError(null);
    const id = YOUTUBE_ID_PREFIX + parsed.videoId;
    if (!trackById(id)) {
      setBusy(true);
      try {
        const track = await lookupVideo(parsed.videoId);
        if (!mounted.current) return; // halaman sudah ditinggalkan: jangan tiba-tiba memutar
        useLibrary.getState().addTracks([track]);
      } catch (err) {
        if (mounted.current) reject(err instanceof YoutubeLookupError ? err.message : 'Link belum bisa dibuka. Coba lagi.');
        return;
      } finally { if (mounted.current) setBusy(false); }
    }
    setLink('');
    input.current?.blur(); // tutup keyboard HP supaya video terlihat
    playTrack(id, [id, ...youtubeTracks(useLibrary.getState().tracks).map((t) => t.id).filter((x) => x !== id)]);
  };

  return (
    <form className="ytlink" onSubmit={(e) => void submit(e)}>
      <label className="wd-search">
        <input ref={input} type="text" inputMode="url" enterKeyHint="go" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Link YouTube" placeholder="Tempel link YouTube"
          aria-invalid={!!error} aria-describedby={error ? errorId : undefined} value={link} onChange={(e) => { setLink(e.target.value); setError(null); }} />
      </label>
      <button type="submit" className="wd-btn wd-btn--solid" aria-disabled={busy}>{busy ? 'Membuka…' : 'Putar'}</button>
      {error && <p id={errorId} className="ytlink__error" role="alert">{error}</p>}
    </form>
  );
}

function YoutubeList() {
  const tracks = useLibrary((s) => s.tracks);
  const mine = useMemo(() => youtubeTracks(tracks), [tracks]);
  return (
    <section className="ytsection" aria-labelledby="yt-h">
      <h2 id="yt-h">Lagu YouTube kamu</h2>
      {mine.length ? <>
        <p className="ytsource caption"><YoutubeMark />Dari YouTube</p>
        <Rows tracks={mine} />
        <p className="caption">Yang tersimpan: lagu yang kamu sukai dan yang baru diputar.</p>
      </> : <p className="caption">{canBrowseYoutube ? 'Belum ada. Lagu yang kamu putar atau sukai muncul di sini.' : 'Belum ada. Salin link dari YouTube, tempel di atas, lalu tekan Putar.'}</p>}
    </section>
  );
}
