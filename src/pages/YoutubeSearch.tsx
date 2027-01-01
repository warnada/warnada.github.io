import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { isOffline, playTrack, trackById } from '@/audio/engine';
import { useOnline } from '@/audio/hooks';
import { Icon } from '@/components/Icon';
import { Skeleton, SongRow } from '@/components/parts';
import { SearchHead } from '@/components/SearchHead';
import { YoutubeMark } from '@/components/Video';
import type { Track } from '@/lib/types';
import { linkErrorMessage, lookupVideo, readYoutubeInput, YOUTUBE_ID_PREFIX, YoutubeLookupError, youtubeTracks, type YoutubeInput } from '@/lib/youtube';
import { cleanTerm, TERM_MIN } from '@/lib/youtubeApi';
import { chartNotice, emptyNotice, moreNotice, searchNotice } from '@/lib/youtubeMessages';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { askYoutube, useUi } from '@/store/ui';
import { canBrowseYoutube, clearYoutubeSearch, loadMoreYoutube, loadYoutubeChart, searchYoutube, useYoutubeBrowse } from '@/store/youtube';

const SKELETON_ROWS = 5;
const MORE_SKELETON_ROWS = 3;
/** Lanjutan diminta saat ujung hasil tinggal sejauh ini di bawah layar. */
const MORE_AHEAD_PX = 400;
/** Link dengan parameter pelacak bisa panjang; kata cari dipotong sendiri oleh cleanTerm. */
const INPUT_MAX = 500;

/**
 * Isi halaman Cari untuk sumber YouTube. Sebelum disetujui tidak ada permintaan apa pun ke YouTube:
 * lembar izin baru dibuka saat kata atau link dikirim. `onWarnada`: cari kata yang sama di Warnada.
 */
export function YoutubeSearch({ active, onWarnada }: { active: boolean; onWarnada: (text: string) => void }) {
  const allowed = useSettings((s) => s.youtube);
  if (!allowed) return <BeforeConsent onWarnada={onWarnada} />;
  return canBrowseYoutube ? <Browse active={active} /> : <YoutubeList />;
}

function BeforeConsent({ onWarnada }: { onWarnada: (text: string) => void }) {
  const renew = useSettings((s) => s.youtubeRenew);
  const asking = useUi((s) => s.youtubeSheet);
  const held = useYoutubeBrowse((s) => s.held);
  if (held && !asking) { // lembar izin ditutup tanpa setuju
    const term = readYoutubeInput(held).kind === 'video' ? null : cleanTerm(held);
    return (
      <div className="ytnotice wd-glass" role="status">
        <h2>{term ? 'Belum dicari' : 'Belum dibuka'}</h2>
        <p>YouTube perlu persetujuanmu dulu. {term ? `Tekan cari lagi kapan saja, atau cari “${term}” di Warnada.` : 'Tekan Putar lagi kapan saja.'}</p>
        {term && <div className="btn-row"><button type="button" className="wd-btn wd-btn--ghost" onClick={() => onWarnada(term)}>Cari di Warnada</button></div>}
      </div>
    );
  }
  const first = canBrowseYoutube ? 'Pencarian pertama' : 'Link pertama';
  return <p className="ytfirst caption"><YoutubeMark /><span>{renew ? `Persetujuan YouTube diperbarui. ${first} akan meminta persetujuanmu lagi. Lagu yang kamu sukai tetap tersimpan.` : `${first} akan meminta persetujuanmu untuk memakai YouTube.`}</span></p>;
}

/** true saat hasil (atau kerangkanya) tampil: kepala halaman disembunyikan supaya hasil langsung terlihat. */
export function useYoutubeSearching(): boolean {
  const allowed = useSettings((s) => s.youtube);
  return useYoutubeBrowse((s) => s.status === 'loading' || !!s.results.length) && allowed;
}

interface SearchBarProps { active: boolean; inputRef: React.RefObject<HTMLInputElement | null> }

/** Ambil data video bila belum dikenal, lalu putar. Mengembalikan pesan galat, atau null bila berhasil atau sudah tidak relevan. */
async function openVideo(videoId: string, stillWanted: () => boolean): Promise<string | null> {
  if (isOffline()) return navigator.onLine ? 'Mode offline aktif. Matikan dulu di halaman Unduhan.' : 'Kamu sedang offline. Lagu YouTube perlu internet.';
  const id = YOUTUBE_ID_PREFIX + videoId;
  if (!trackById(id)) {
    try {
      const track = await lookupVideo(videoId);
      if (!stillWanted()) return null; // halaman sudah ditinggalkan: jangan tiba-tiba memutar
      useLibrary.getState().addTracks([track]);
    } catch (err) { return err instanceof YoutubeLookupError ? err.message : 'Link belum bisa dibuka. Coba lagi.'; }
  }
  playTrack(id, [id, ...youtubeTracks(useLibrary.getState().tracks).map((t) => t.id).filter((x) => x !== id)]);
  return null;
}

/** Satu kolom untuk kata dan link YouTube. Isinya dikirim hanya saat submit, dan tidak masuk URL atau pencarian terakhir. Sebelum YouTube disetujui, submit membuka lembar izin dulu. */
export function YoutubeSearchBar({ active, inputRef: input }: SearchBarProps) {
  const [text, setText] = useState(() => useYoutubeBrowse.getState().held || useYoutubeBrowse.getState().term); // kembali dari halaman lain: hasilnya masih ada, katanya juga
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const visit = useRef({ here: false }); // satu per kunjungan: kolomnya tetap terpasang di balik menu lain
  const errorId = useId();
  useEffect(() => {
    if (!active) return;
    const now = { here: true };
    visit.current = now;
    return () => { now.here = false; };
  }, [active]);

  const isLink = readYoutubeInput(text).kind === 'video';
  const change = (value: string) => { setText(value); setError(null); if (!value) clearYoutubeSearch(); else if (useYoutubeBrowse.getState().held) useYoutubeBrowse.setState({ held: '' }); };
  const reject = (message: string) => { setError(message); input.current?.focus(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const wanted = readYoutubeInput(text);
    if (wanted.kind === 'badLink' || (wanted.kind === 'term' && !canBrowseYoutube)) { reject(linkErrorMessage(wanted.kind === 'badLink' ? wanted.reason : 'invalid')); return; }
    const allowed = useSettings.getState().youtube;
    const term = cleanTerm(text);
    if (!allowed && wanted.kind === 'term' && !term) { // jangan meminta izin untuk pencarian yang pasti ditolak
      if (text.trim()) reject(`Ketik minimal ${TERM_MIN} huruf.`); else input.current?.focus();
      return;
    }
    setError(null);
    input.current?.blur(); // tutup keyboard HP supaya hasil, video, atau lembar izin terlihat
    if (allowed) { void send(wanted); return; }
    useYoutubeBrowse.setState({ held: text.trim() });
    askYoutube({ text: wanted.kind === 'video' ? null : term, run: () => void send(wanted) });
  };
  const send = async (wanted: YoutubeInput) => {
    if (wanted.kind === 'term') { document.querySelector('.shell__main')?.scrollTo(0, 0); void searchYoutube(text); return; }
    if (wanted.kind !== 'video') return;
    useYoutubeBrowse.setState({ held: '' });
    setBusy(true);
    const now = visit.current;
    const message = await openVideo(wanted.videoId, () => now.here);
    setBusy(false);
    if (!now.here) return;
    if (message) reject(message);
    else setText((now) => (now === text ? useYoutubeBrowse.getState().term : now)); // link selesai dipakai: kembalikan kata dari hasil yang masih tampil
  };
  const onKeyDown = (e: React.KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); if (text) change(''); else input.current?.blur(); } };
  return (
    <SearchHead active={active}>
      <form role="search" className={isLink ? 'ytbar ytbar--link' : 'ytbar'} onSubmit={submit}>
        <label className="wd-search"><Icon name="search" width={20} height={20} />
          <input ref={input} type="search" enterKeyHint={isLink ? 'go' : 'search'} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={INPUT_MAX} aria-label="Cari di YouTube atau tempel link"
            placeholder={canBrowseYoutube ? 'Cari lagu atau tempel link' : 'Tempel link YouTube'} aria-invalid={!!error} aria-describedby={error ? errorId : undefined} value={text} onChange={(e) => change(e.target.value)} onKeyDown={onKeyDown} />
          {text && <button type="button" className="icon-btn search-clear" aria-label="Hapus pencarian" onClick={() => { change(''); input.current?.focus(); }}><Icon name="close" width={18} height={18} /></button>}</label>
        {isLink && <button type="submit" className="wd-btn wd-btn--solid" aria-disabled={busy}>{busy ? 'Membuka…' : 'Putar'}</button>}
        {error && <p id={errorId} className="ytbar__error" role="alert">{error}</p>}
      </form>
    </SearchHead>
  );
}

function Browse({ active }: { active: boolean }) {
  const { term, status, results, error, failedAt } = useYoutubeBrowse();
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
      <More active={active} />
    </section>
  );
  const notice = status !== 'done' ? null : error ? searchNotice(error, failedAt) : emptyNotice(term);
  return <>
    {notice && <div className="ytnotice wd-glass" role="status"><h2>{notice.title}</h2><p>{notice.body}</p></div>}
    <Chart />
    <YoutubeList />
  </>;
}

/**
 * Ujung hasil: lanjutan dimuat saat digulir mendekat. Sengaja menunggu guliran, bukan sekadar terlihat, karena di layar lebar
 * ujungnya sudah terlihat sejak awal dan jatah pencarian terbuang. Tombolnya untuk daftar yang tidak bisa digulir.
 */
function More({ active }: { active: boolean }) {
  const { next, pages, moreLoading: loading, moreError: error, failedAt } = useYoutubeBrowse();
  const end = useRef<HTMLDivElement>(null);
  const auto = active && !!next && !loading && !error; // setelah gagal, tunggu pengguna menekan Coba lagi
  useEffect(() => {
    const main = end.current?.closest('.shell__main');
    if (!auto || !main) return;
    const check = () => {
      if (end.current && end.current.getBoundingClientRect().top < main.getBoundingClientRect().bottom + MORE_AHEAD_PX) void loadMoreYoutube();
    };
    main.addEventListener('scroll', check, { passive: true });
    return () => main.removeEventListener('scroll', check);
  }, [auto]);
  return (
    <div ref={end} className="ytmore">
      {loading && <Skeleton rows={MORE_SKELETON_ROWS} video label="Memuat hasil lain" />}
      {error && <p className="caption" role="status">{moreNotice(error, failedAt)}</p>}
      {next && error !== 'daily' && <button type="button" className="wd-btn wd-btn--ghost" aria-disabled={loading} onClick={() => void loadMoreYoutube()}>{loading ? 'Memuat…' : error ? 'Coba lagi' : 'Muat hasil lain'}</button>}
      {!next && pages > 1 && <p className="caption" role="status">Sudah sampai ujung hasil. Coba kata yang lebih spesifik untuk lagu lain.</p>}
    </div>
  );
}

function Rows({ tracks }: { tracks: Track[] }) {
  const ids = useMemo(() => tracks.map((t) => t.id), [tracks]);
  return <div className="list list--grid">{tracks.map((t) => <SongRow key={t.id} track={t} queue={ids} sourceShown />)}</div>;
}

/** Daftar populer dibuka saat diketuk, jadi tidak ada permintaan ke YouTube bila tidak dipakai. */
function Chart() {
  const open = useYoutubeBrowse((s) => s.chartOpen);
  return (
    <section className="ytsection" aria-labelledby="yt-chart-h">
      <h2 className="ytopen__h"><button type="button" className="ytopen" aria-expanded={open} onClick={() => useYoutubeBrowse.setState({ chartOpen: !open })}><span id="yt-chart-h">Lagi ramai di Indonesia</span><span className="ytopen__act">{open ? 'Tutup' : 'Lihat'}</span></button></h2>
      {open && <ChartList />}
    </section>
  );
}

function ChartList() {
  const chart = useYoutubeBrowse((s) => s.chart);
  const loading = useYoutubeBrowse((s) => s.chartLoading);
  const error = useYoutubeBrowse((s) => s.chartError);
  const online = useOnline();
  const offlineMode = useSettings((s) => s.offlineMode);
  useEffect(() => { void loadYoutubeChart(); }, [online, offlineMode]);
  const waiting = error === 'offline' || error === 'offlineMode'; // dimuat sendiri begitu online lagi
  if (chart?.tracks.length) return <><p className="ytsource caption"><YoutubeMark />Dari YouTube</p><Rows tracks={chart.tracks} /></>;
  if (loading || (!chart && !error)) return <Skeleton rows={SKELETON_ROWS} video label="Memuat musik populer" />;
  return <>
    <p className="caption" role="status">{chartNotice(error ?? 'failed')}</p>
    {!waiting && <button type="button" className="wd-btn wd-btn--ghost" onClick={() => void loadYoutubeChart()}>Coba lagi</button>}
  </>;
}

function YoutubeList() {
  const tracks = useLibrary((s) => s.tracks);
  const mine = useMemo(() => youtubeTracks(tracks), [tracks]);
  if (!mine.length && canBrowseYoutube) return null;
  return (
    <section className="ytsection" aria-labelledby="yt-h">
      <h2 id="yt-h">Lagu YouTube kamu</h2>
      {mine.length ? <>
        <p className="ytsource caption"><YoutubeMark />Dari YouTube</p>
        <Rows tracks={mine} />
        <p className="caption">Yang tersimpan: lagu yang kamu sukai dan yang baru diputar.</p>
      </> : <p className="caption">Belum ada. Salin link dari YouTube, tempel di atas, lalu tekan Putar.</p>}
    </section>
  );
}
