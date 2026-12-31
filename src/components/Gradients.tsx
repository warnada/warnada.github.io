import { memo } from 'react';

/** Gradien bersama untuk semua ikon, pemandangan, dan Wada. Dipasang sekali per dokumen; jendela mini punya dokumen sendiri. Jangan disembunyikan dengan display:none, gradiennya ikut mati. */
export const Gradients = memo(function Gradients() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="ic-body" gradientUnits="userSpaceOnUse" x1="10" y1="2" x2="13" y2="22">
          <stop stopColor="#fff" stopOpacity=".58" /><stop offset=".44" stopColor="#fff" stopOpacity=".1" />
          <stop offset=".56" stopColor="#3a0050" stopOpacity="0" /><stop offset="1" stopColor="#3a0050" stopOpacity=".3" />
        </linearGradient>
        <radialGradient id="ic-glow" gradientUnits="userSpaceOnUse" cx="13.5" cy="18.5" r="7">
          <stop stopColor="#fff" stopOpacity=".5" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ic-lens" gradientUnits="userSpaceOnUse" x1="7" y1="3" x2="15" y2="19">
          <stop stopColor="#fff" stopOpacity=".85" /><stop offset=".5" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#fff" stopOpacity=".6" />
        </linearGradient>
        {/* cahaya dan bayangan pemandangan (v-cloud, v-sun, v-hill) dan Wada (v-fur, v-soft, v-cup), digambar di atas warna aslinya */}
        <radialGradient id="v-cloud" gradientUnits="userSpaceOnUse" cx="44" cy="8" r="50">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".3" stopColor="#f6f3ff" stopOpacity=".62" /><stop offset=".6" stopColor="#cdc6ea" stopOpacity=".36" /><stop offset="1" stopColor="#8478bd" stopOpacity=".42" />
        </radialGradient>
        <radialGradient id="v-sun" cx=".36" cy=".28" r=".78">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset=".22" stopColor="#fff" stopOpacity=".45" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#c2410c" stopOpacity=".38" />
        </radialGradient>
        <linearGradient id="v-hill" x1="0" y1="0" x2=".12" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".22" stopColor="#fff" stopOpacity=".12" /><stop offset=".55" stopColor="#1c1450" stopOpacity="0" /><stop offset="1" stopColor="#1c1450" stopOpacity=".22" />
        </linearGradient>
        <radialGradient id="v-fur" cx=".36" cy=".2" r=".9">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".34" stopColor="#fff" stopOpacity=".12" /><stop offset=".58" stopColor="#8a3f12" stopOpacity="0" /><stop offset="1" stopColor="#8a3f12" stopOpacity=".36" />
        </radialGradient>
        <radialGradient id="v-soft" cx=".42" cy=".2" r=".85">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#a8623a" stopOpacity=".26" />
        </radialGradient>
        <radialGradient id="v-cup" cx=".34" cy=".22" r=".85">
          <stop offset="0" stopColor="#fff" stopOpacity=".85" /><stop offset=".3" stopColor="#fff" stopOpacity=".2" /><stop offset=".55" stopColor="#2d1a80" stopOpacity="0" /><stop offset="1" stopColor="#2d1a80" stopOpacity=".45" />
        </radialGradient>
        {/* mata sedih Wada dipotong garis kelopak; ditutup warna bulu akan terlihat sebagai tambalan di kepala yang bergradasi */}
        <clipPath id="v-lid"><path d="M53 66L37 70V90H53ZM67 66L83 70V90H67Z" /></clipPath>
      </defs>
    </svg>
  );
});
