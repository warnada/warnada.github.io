import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dayDetail, dayKey, dayLabel, hasTrail, markLabel, markOf, monthCells, monthLabel, monthOf, monthStat, monthSummary, neighborMonth, weekOf, type Heard } from '@/lib/trail';
import { useTrail } from '@/store/trail';
import { toast } from '@/store/ui';
import { SkyOrb } from './Sky';
import { drawPoster } from './trailPoster';
import { Wada } from './Wada';

const HEADS = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];
/** Cukup lebar untuk kalender di samping ringkasan; ponsel yang direbahkan tetap memakai tampilan ringkas. */
const wide = matchMedia('(min-width:760px) and (min-height:521px)');
const onWide = (cb: () => void) => { wide.addEventListener('change', cb); return () => wide.removeEventListener('change', cb); };

/** Tanggal hari ini, diperbarui saat aplikasi dibuka lagi setelah lewat tengah malam. */
function useToday(): string {
  const [today, setToday] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()));
    document.addEventListener('visibilitychange', check);
    const stop = useTrail.subscribe(check); // sedang memutar lagu melewati tengah malam
    return () => { document.removeEventListener('visibilitychange', check); stop(); };
  }, []);
  return today;
}

function download(file: File) {
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  toast('Gambar jejak langit diunduh.');
}
async function sharePoster(file: File) {
  if (!navigator.canShare?.({ files: [file] })) { download(file); return; }
  try { await navigator.share({ files: [file] }); }
  catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) download(file); } // AbortError = pengguna batal memilih
}

const Chevron = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const Mark = ({ mark }: { mark: Heard }) => (mark === 'youtube' ? <span className="trail__wada" aria-hidden="true"><Wada size={36} /></span> : <SkyOrb weather={mark} />);

/** Kalender langit di Pustaka: tiap hari mendengarkan menjadi satu langit. */
export function Trail() {
  const days = useTrail((s) => s.days);
  const today = useToday();
  const isWide = useSyncExternalStore(onWide, () => wide.matches);
  const [opened, setOpened] = useState(false);
  const [shownMonth, setShownMonth] = useState<string | null>(null); // null = bulan berjalan
  const [picked, setPicked] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const poster = useRef<HTMLSpanElement>(null);

  if (!hasTrail(days)) return (
    <section className="trail-empty" aria-labelledby="trail-h">
      <Wada mood="sleep" size={76} />
      <div><h2 id="trail-h">Jejak langit</h2><p>Dengarkan lagu semenit saja, dan hari ini jadi langit pertamamu.</p></div>
    </section>
  );

  const full = isWide || opened;
  const month = (full && shownMonth) || monthOf(today);
  const older = neighborMonth(days, month, today, -1), newer = neighborMonth(days, month, today, 1);
  const { blanks, days: dates } = full ? monthCells(month) : { blanks: 0, days: weekOf(today) };
  const detail = picked && dates.includes(picked) && markOf(days[picked]) ? picked : null;

  // Tombol yang baru ditekan bisa hilang; fokus dipindah ke judul supaya pengguna keyboard tidak terlempar ke awal halaman.
  const toggleMonth = (open: boolean) => { setOpened(open); setShownMonth(null); setPicked(null); heading.current?.focus({ preventScroll: open }); };
  const go = (to: string, dir: -1 | 1) => { setShownMonth(to); setPicked(null); if (!neighborMonth(days, to, today, dir)) heading.current?.focus({ preventScroll: true }); };
  const share = async () => {
    const wada = poster.current?.querySelector('svg');
    if (!wada || sharing) return;
    setSharing(true);
    try { await sharePoster(new File([await drawPoster({ days, month, today, wada })], `jejak-langit-${month}.png`, { type: 'image/png' })); }
    catch { toast('Gambar gagal dibuat. Coba lagi.'); }
    finally { setSharing(false); }
  };

  return (
    <section className="trail" aria-labelledby="trail-h">
      <h2 id="trail-h" ref={heading} tabIndex={-1}>Jejak langit</h2>
      {!full ? <button type="button" className="trail__btn" onClick={() => toggleMonth(true)}>Lihat sebulan</button>
        : monthStat(days, month).count > 0 && <button type="button" className="trail__btn trail__btn--main" aria-disabled={sharing} onClick={() => void share()}>Bagikan</button>}
      <div className="trail__cal">
        {full && <div className="trail__month">
          {older ? <button type="button" aria-label={`Lihat ${monthLabel(older)}`} onClick={() => go(older, -1)}><Chevron d="M15 5l-7 7 7 7" /></button> : <i />}
          <strong aria-live="polite">{monthLabel(month)}</strong>
          {newer ? <button type="button" aria-label={`Lihat ${monthLabel(newer)}`} onClick={() => go(newer, 1)}><Chevron d="M9 5l7 7-7 7" /></button> : <i />}
        </div>}
        <div className="trail__grid">
          {HEADS.map((h, i) => <b key={i} aria-hidden="true">{h}</b>)}
          {dates.map((day, i) => {
            const mark = markOf(days[day]), style = i === 0 && blanks ? { gridColumnStart: blanks + 1 } : undefined;
            const now = day === today ? ' is-today' : '';
            if (!mark) return <span key={day} style={style} className={`trail__day${now}${day > today ? ' is-next' : ''}`}><i>{Number(day.slice(8))}</i></span>;
            return <button key={day} type="button" style={style} className={`trail__day${now}`} aria-pressed={detail === day} aria-label={`${dayLabel(day)}, ${markLabel(mark)}`} onClick={() => setPicked(detail === day ? null : day)}><Mark mark={mark} /></button>;
          })}
        </div>
      </div>
      <p className="trail__text" aria-live="polite">{detail ? <><strong>{dayLabel(detail)}</strong>{dayDetail(days[detail])}</> : monthSummary(days, month, today)}</p>
      {opened && !isWide && <button type="button" className="trail__btn trail__less" onClick={() => toggleMonth(false)}>Ringkas</button>}
      <span ref={poster} hidden><Wada mood="sing" /></span>
    </section>
  );
}
