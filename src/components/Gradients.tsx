import { memo } from 'react';

/** Gradien bersama untuk semua ikon. Dipasang sekali per dokumen; jendela mini punya dokumen sendiri. Jangan disembunyikan dengan display:none, gradiennya ikut mati. */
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
      </defs>
    </svg>
  );
});
