import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { canMini } from '@/audio/mini';
import { Icon, type IconName } from '@/components/Icon';
import { BackButton } from '@/components/parts';

const Phone = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 90 150" fill="none" aria-hidden="true"><rect className="guide__screen" x="3" y="3" width="84" height="144" rx="13" strokeWidth="3" />{children}</svg>
);
const Mark = ({ cx, cy, r }: { cx: number; cy: number; r: number }) => <circle className="guide__mark" cx={cx} cy={cy} r={r} strokeWidth="3" />;

function SplitSteps() {
  return (
    <ol className="guide__steps" role="list">
      <li><Phone>
        <rect x="13" y="16" width="64" height="38" rx="6" fill="#4A3F4B" /><path d="M41 28v14l12-7z" fill="#fff" />
        <rect x="13" y="62" width="44" height="6" rx="3" fill="var(--track)" />
        <path d="M27 131v10M31 131v10M59 133h8v7h-8z" stroke="var(--ink-muted)" strokeWidth="2" /><Mark cx={29} cy={136} r={10} />
      </Phone>Putar lagu, lalu buka daftar aplikasi terbaru</li>
      <li><Phone>
        <rect x="20" y="34" width="50" height="86" rx="8" fill="var(--chip)" stroke="var(--stroke-strong)" strokeWidth="2" /><rect x="26" y="54" width="38" height="22" rx="4" fill="#4A3F4B" />
        <circle cx="45" cy="33" r="11" fill="var(--accent)" /><path d="M40 28h10v4H40zM40 34h10v4H40z" fill="var(--accent-ink)" /><Mark cx={45} cy={33} r={15} />
      </Phone>Ketuk ikon di atas kartu, pilih Layar terpisah</li>
      <li><Phone>
        <rect x="10" y="11" width="70" height="42" rx="6" fill="#4A3F4B" /><path d="M40 25v14l12-7z" fill="#fff" /><rect x="10" y="58" width="36" height="6" rx="3" fill="var(--accent)" />
        <rect x="5" y="73" width="80" height="5" fill="var(--ink)" />
        <rect x="12" y="86" width="42" height="13" rx="6" fill="var(--track)" /><rect x="36" y="104" width="42" height="13" rx="6" fill="var(--accent)" /><rect x="12" y="122" width="34" height="13" rx="6" fill="var(--track)" />
      </Phone>Pilih aplikasi lain. Musik tetap jalan</li>
    </ol>
  );
}

/** HP: layar terpisah. Laptop: jendela mini, atau petunjuk ganti peramban bila belum didukung. */
function Background() {
  if (canMini) return <p>Musik YouTube hanya jalan selama videonya terlihat. Tekan <b>Jendela mini</b> di pemutar. Videonya pindah ke jendela kecil yang selalu di atas aplikasi lain.</p>;
  if (!matchMedia('(pointer:coarse)').matches) return <p>Musik YouTube hanya jalan selama videonya terlihat. Di laptop, buka Warnada lewat Chrome atau Edge, lalu tekan <b>Jendela mini</b> di pemutar.</p>;
  return <>
    <p>Musik YouTube hanya jalan selama videonya terlihat. Di Android, pakai layar terpisah:</p>
    <SplitSteps />
    <p className="caption">Nama dan letak menunya bisa berbeda di tiap merek HP. iPhone tidak punya layar terpisah.</p>
  </>;
}

function Item({ id, icon, title, children }: { id: string; icon: IconName; title: string; children: ReactNode }) {
  const { hash, key } = useLocation();
  const item = useRef<HTMLDetailsElement>(null);
  // `key` ikut dipantau: link yang sama bisa diketuk lagi setelah poinnya ditutup atau tergulir jauh
  useLayoutEffect(() => {
    if (hash !== `#${id}` || !item.current) return;
    item.current.open = true;
    item.current.scrollIntoView({ block: 'nearest' });
  }, [hash, key, id]);
  return (
    <details ref={item} className="guide__item" id={id}>
      <summary><span className="guide__icon"><Icon name={icon} /></span><h2>{title}</h2><Icon name="chevdown" className="guide__chev" /></summary>
      <div className="guide__body">{children}</div>
    </details>
  );
}

export function Guide() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []); // tombol "?" yang tadi difokus sudah hilang bersama bilah atas
  return (
    <article className="page guide">
      <header className="guide__head"><BackButton fallback="/" /><h1 ref={title} tabIndex={-1}>Panduan singkat</h1></header>
      <Item id="youtube" icon="search" title="Putar lagu dari YouTube"><p>Buka <b>Cari</b>, pilih <b>YouTube</b>, lalu ketik judul atau tempel link.</p></Item>
      <Item id="latar" icon="split" title="Musik jalan sambil buka aplikasi lain"><Background /></Item>
      <Item id="layar-mati" icon="moon" title="Mendengarkan saat layar mati"><p>Pilih lagu dari <b>Warnada</b>, bukan YouTube. Lagunya tetap jalan saat layar dikunci. Timer tidur ada di <b>Beranda</b>, di <b>Tidur bareng Wada</b>.</p></Item>
      <Item id="offline" icon="download" title="Mendengarkan tanpa internet"><p>Buka <b>Unduhan</b>, lalu pilih <b>Siapkan bekal</b>. Hanya untuk lagu Warnada.</p></Item>
      <Item id="iklan" icon="ad" title="Kenapa ada iklan?"><p>Iklan berasal dari YouTube, dan Warnada tidak boleh memblokirnya. Lagu dari <b>Warnada</b> diputar tanpa iklan.</p></Item>
    </article>
  );
}
