import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const engine = vi.hoisted(() => ({ back: () => {} }));
vi.mock('./engine', () => ({ onVideoReturn: (cb: () => void) => { engine.back = cb; }, moveVideo: () => {}, usePlayer: {}, videoVisibility: () => {} }));
vi.mock('./youtube', () => ({ inMini: () => false, setMiniHost: () => {} }));

/** Pengguna kembali ke Warnada setelah videonya dijeda; hasilnya tombol di pesan yang tampil. */
async function comeBack({ pip = false, split = false }) {
  vi.stubGlobal('window', { setTimeout: () => 0, ...(pip && { documentPictureInPicture: {} }) });
  vi.stubGlobal('matchMedia', () => ({ matches: split }));
  await import('./mini');
  const { useUi } = await import('@/store/ui');
  engine.back();
  return useUi;
}

describe('petunjuk setelah video dijeda karena ditinggalkan', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('ada jendela mini: menawarkan jendela mini', async () => {
    const ui = await comeBack({ pip: true });
    expect(ui.getState().toast?.action).toMatchObject({ label: 'Jendela mini' });
  });

  it('tanpa jendela mini (HP): membuka panduan di poin yang tepat, sekali per kunjungan', async () => {
    const ui = await comeBack({});
    expect(ui.getState().toast?.action).toEqual({ label: 'Lihat caranya', to: '/panduan#latar' });
    ui.setState({ toast: null });
    engine.back();
    expect(ui.getState().toast).toBeNull();
  });

  it('sudah di layar terpisah: tidak perlu diajari', async () => {
    const ui = await comeBack({ split: true });
    expect(ui.getState().toast).toBeNull();
  });
});
