import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Fragment, memo, type ReactNode } from 'react';
import type { Track } from '@/lib/types';
import { ACCENTS, ACCENT_LABEL, type AccentName } from '@/lib/types';
import { formatTime } from '@/lib/format';
import { isYoutube, thumbUrl, videoIdOf } from '@/lib/youtube';
import { FOCUS_SEARCH_EVENT, splitHighlight } from '@/lib/search';
import { adoptTrack, canPlay, needsConsent, playTrack, usePlayer } from '@/audio/engine';
import { useLibrary } from '@/store/library';
import { useOnline } from '@/audio/hooks';
import { useSettings } from '@/store/settings';
import { useSession } from '@/store/session';
import { openListSheet } from '@/store/ui';
import { weatherOf } from '@/lib/sky';
import { SkyMini } from './Sky';
import { Icon } from './Icon';

/** Gambar yang gagal cukup dibiarkan transparan: mencabut <img> membuat seluruh daftar dihitung dan digambar ulang di tiap kegagalan. */
export const Art = ({ track, src, className = '' }: { track: Track; src?: string; className?: string }) => (
  <div className={`wd-art ${className}`} aria-hidden="true">
    <SkyMini weather={weatherOf(track)} />
    {src && <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={(e) => e.currentTarget.classList.add('is-loaded')} onError={(e) => e.currentTarget.classList.remove('is-loaded')} />}
  </div>
);

export function Switch({ on, onChange, labelId }: { on: boolean; onChange: (v: boolean) => void; labelId: string }) {
  return <button type="button" className="wd-switch" aria-pressed={on} aria-labelledby={labelId} onClick={() => onChange(!on)} />;
}

export function Chip({ active, children, onClick }: { active: boolean; children: ReactNode; onClick: () => void }) {
  return <button type="button" className="wd-chip" aria-pressed={active} onClick={onClick}>{children}</button>;
}

export function FavoriteButton({ id, title, className = '' }: { id: string; title: string; className?: string }) {
  const on = useSession((s) => s.favorites.includes(id));
  const toggle = useSession((s) => s.toggleFavorite);
  return (
    <button type="button" className={`icon-btn fav ${on ? 'is-on' : ''} ${className}`} aria-pressed={on} aria-label={on ? `Hapus ${title} dari Disukai` : `Sukai ${title}`} onClick={() => { adoptTrack(id); toggle(id); }}>
      <Icon name={on ? 'heartfill' : 'heart'} />
    </button>
  );
}

/** `video` = tinggi baris YouTube, supaya daftar tidak bergeser saat isinya datang. */
export function Skeleton({ rows = 6, video, label = 'Memuat' }: { rows?: number; video?: boolean; label?: string }) {
  return (
    <div className="list" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`skeleton-row ${video ? 'skeleton-row--video' : ''}`} aria-hidden="true"><span className="skeleton" /><span className="skeleton-text"><span className="skeleton" /><span className="skeleton" /></span></div>
      ))}
    </div>
  );
}

const HIGHLIGHT_MIN = 2;

/** Teks dengan bagian yang cocok dengan kata cari disorot (<mark>). */
export function Highlight({ text, term }: { text: string; term?: string }) {
  if (!term || term.trim().length < HIGHLIGHT_MIN) return <>{text}</>; // satu huruf disorot di mana-mana = berisik
  return <>{splitHighlight(text, term).map((s, i) => (s.hit ? <mark key={i}>{s.text}</mark> : <Fragment key={i}>{s.text}</Fragment>))}</>;
}

/** Gambar di awal baris: video YouTube dengan ukuran aturannya dan durasinya, lagu lain sampul langit. */
export function RowArt({ track }: { track: Track }) {
  const allowed = useSettings((s) => s.youtube);
  const videoId = isYoutube(track) ? videoIdOf(track.id) : null;
  if (!videoId) return <Art track={track} src={track.artwork} className="wd-row__art" />;
  return (
    <span className="wd-row__video">
      <Art track={track} src={allowed ? thumbUrl(videoId) : undefined} className="wd-row__thumb" /> {/* sebelum setuju, gambarnya pun tidak diminta ke YouTube */}
      <Icon name="play" />
      {track.duration > 0 && <span className="wd-row__time">{formatTime(track.duration)}</span>}
    </span>
  );
}

export function MenuButton({ track, playlistId, className = '' }: { track: Track; playlistId?: string; className?: string }) {
  return <button type="button" className={`icon-btn more ${className}`} aria-haspopup="dialog" aria-label={`Menu ${track.title}`} onClick={() => openListSheet({ kind: 'track', track, playlistId })}><Icon name="more" /></button>;
}

interface SongProps { track: Track; queue: string[]; showAlbum?: boolean; highlight?: string; sourceShown?: boolean }

/** Tombol putar satu lagu. `sourceShown`: daftarnya sudah berlabel sumber, jadi "YouTube" tidak diulang di tiap baris. `queue` harus larik yang stabil (useMemo) agar memo bekerja. */
export const SongButton = memo(function SongButton({ track, queue, showAlbum, highlight, sourceShown }: SongProps) {
  const downloaded = useLibrary((s) => s.downloaded.has(track.id));
  const current = usePlayer((s) => s.currentId === track.id);
  useSettings((s) => s.youtube); useOnline(); useSettings((s) => s.offlineMode); // re-render saat status berubah
  const playable = useLibrary(() => canPlay(track)); // hanya render ulang bila hasilnya berubah, bukan tiap daftar lagu bertambah
  const videoId = isYoutube(track) ? videoIdOf(track.id) : null;
  const consent = needsConsent(track);
  const detail = consent ? 'Perlu persetujuan' : !playable ? (videoId ? 'Perlu internet' : 'Belum diunduh') : videoId ? (sourceShown ? null : 'YouTube') : showAlbum ? track.album : formatTime(track.duration);
  return (
    <button type="button" className="wd-row" disabled={!playable && !consent} aria-current={current} onClick={() => playTrack(track.id, queue)}>
      <RowArt track={track} />
      <span className="wd-row__text">
        <span className="wd-row__title"><Highlight text={track.title} term={highlight} /></span>
        <span className="wd-row__meta"><Highlight text={track.artist} term={highlight} />{detail && ` · ${detail}`}</span>
      </span>
      <span className="wd-row__end">{downloaded && <Icon name="check" aria-label="Tersedia offline" role="img" />}</span>
    </button>
  );
});

/** `menu={false}` untuk baris yang sudah punya tombol lain. */
export const SongRow = memo(function SongRow({ menu = true, ...song }: SongProps & { menu?: boolean }) {
  const { track } = song;
  return (
    <div className="row-wrap">
      <SongButton {...song} />
      <span className="row-acts"><FavoriteButton id={track.id} title={track.title} />{menu && <MenuButton track={track} className="icon-btn--slim" />}</span>
    </div>
  );
});

/** Pemilih warna aksen: enam titik warna halus. */
export function AccentSwatches({ value, onPick }: { value: AccentName; onPick: (a: AccentName) => void }) {
  return (
    <div className="sheet__accents" role="group" aria-label="Warna aksen">
      {ACCENTS.map((a) => (
        <button key={a} type="button" className="wd-swatch" aria-pressed={value === a} onClick={() => onPick(a)}>
          <span className="wd-swatch__dot" style={{ '--dot': `var(--fill-${a})` } as React.CSSProperties} />{ACCENT_LABEL[a]}
        </button>
      ))}
    </div>
  );
}

const NAV = [
  { to: '/', label: 'Beranda', icon: 'home' as const },
  { to: '/cari', label: 'Cari', icon: 'search' as const },
  { to: '/pustaka', label: 'Pustaka', icon: 'library' as const },
  { to: '/unduhan', label: 'Unduhan', icon: 'download' as const }
];
/** Klik menu Cari saat sudah di halaman Cari: fokuskan ulang kolomnya (saat datang dari halaman lain, halaman itu fokus sendiri saat dibuka). */
const focusSearch = () => window.dispatchEvent(new Event(FOCUS_SEARCH_EVENT));

export function Nav({ children }: { children?: ReactNode }) {
  return (
    <nav className="shell__nav" aria-label="Utama">
      <div className="brand-full"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />warnada</div>
      <div className="wd-nav">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={n.to === '/cari' ? focusSearch : undefined}>
            <span><Icon name={n.icon} width={22} height={22} /></span><em className="wd-nav__label">{n.label}</em>
          </NavLink>
        ))}
      </div>
      {children}
    </nav>
  );
}

/** `fallback` = tujuan bila halaman ini yang pertama dibuka; mundur dari sana keluar dari aplikasi. */
export function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  const { key } = useLocation();
  return <button type="button" className="icon-btn" aria-label="Kembali" onClick={() => { if (key === 'default') void navigate(fallback); else void navigate(-1); }}><Icon name="back" /></button>;
}
