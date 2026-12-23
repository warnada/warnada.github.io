import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { isOffline, playTrack, trackById } from '@/audio/engine';
import { SongRow } from '@/components/parts';
import { YoutubeMark } from '@/components/Video';
import { linkErrorMessage, lookupVideo, parseYoutubeLink, YOUTUBE_ID_PREFIX, YoutubeLookupError, youtubeTracks } from '@/lib/youtube';
import { useLibrary } from '@/store/library';
import { useSettings } from '@/store/settings';
import { useUi } from '@/store/ui';

/** Isi halaman Cari untuk sumber YouTube. Sebelum disetujui tidak ada permintaan apa pun ke YouTube. */
export function YoutubeSearch() {
  const allowed = useSettings((s) => s.youtube);
  useEffect(() => { // lembar ikut tertutup saat disetujui atau saat halaman ini ditinggalkan
    if (allowed) return;
    useUi.setState({ youtubeSheet: true });
    return () => useUi.setState({ youtubeSheet: false });
  }, [allowed]);
  if (!allowed) return (
    <div className="empty">
      <h2>YouTube belum aktif</h2>
      <p>Aktifkan dulu untuk memutar lagu dari link YouTube.</p>
      <button type="button" className="wd-btn wd-btn--accent" onClick={() => useUi.setState({ youtubeSheet: true })}>Aktifkan YouTube</button>
    </div>
  );
  return <><LinkForm /><YoutubeList /></>;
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
  const queue = mine.map((t) => t.id);
  return (
    <section className="section" aria-labelledby="yt-h">
      <h2 id="yt-h">Lagu YouTube kamu</h2>
      {mine.length ? <>
        <p className="ytsource caption"><YoutubeMark />Dari YouTube</p>
        <div className="list list--grid">{mine.map((t) => <SongRow key={t.id} track={t} queue={queue} />)}</div>
        <p className="caption">Yang tersimpan: lagu yang kamu sukai dan yang baru diputar.</p>
      </> : <p className="caption">Belum ada. Salin link dari YouTube, tempel di atas, lalu tekan Putar.</p>}
    </section>
  );
}
