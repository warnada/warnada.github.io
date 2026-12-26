import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanChannel, cleanTitle, findLyrics, forgetFoundLyrics, lyricQueries, pickLyrics } from './lrclib';
import { youtubeTrack } from './youtube';

const LRC = '[00:10.00] satu\n[00:20.00] dua';
const row = (over: object = {}) => ({ trackName: 'Evaluasi', artistName: 'Hindia', duration: 210, syncedLyrics: LRC, ...over });
const song = (title: string, artist = 'Hindia', duration = 210) => youtubeTrack('M7lc1UVf-VE', title, artist, 1, duration);
const EVALUASI = song('Hindia - Evaluasi (Official Music Video)');

describe('judul video menjadi kata pencarian', () => {
  it.each([
    ['Hindia - Evaluasi (Official Music Video)', 'Hindia - Evaluasi'],
    ['Tulus - Hati-Hati di Jalan [Official Lyric Video]', 'Tulus - Hati-Hati di Jalan'],
    ['Coldplay - Yellow Official Video', 'Coldplay - Yellow'],
    ['Nadin Amizah - Bertaut | Live Session', 'Nadin Amizah - Bertaut'],
    ['Artis - Lagu (feat. Orang Lain) (Lirik)', 'Artis - Lagu'],
    ['Lagu (Untuk Ibu)', 'Lagu (Untuk Ibu)'],
    ['Official Video', 'Official Video']
  ])('%s', (title, want) => expect(cleanTitle(title)).toBe(want));
  it('nama kanal otomatis dan VEVO dibersihkan', () => {
    expect(cleanChannel('Bernadya - Topic')).toBe('Bernadya');
    expect(cleanChannel('ColdplayVEVO')).toBe('Coldplay');
    expect(cleanChannel('Official')).toBe('Official');
  });
  it('kanal hanya ikut dicari bila judul tidak memuat artis', () => {
    expect(lyricQueries(EVALUASI)).toEqual(['Hindia - Evaluasi']);
    expect(lyricQueries(song('Satu Bulan', 'Bernadya - Topic'))).toEqual(['Satu Bulan Bernadya', 'Satu Bulan']);
  });
});

describe('pickLyrics', () => {
  const first = (raw: unknown, t = EVALUASI) => pickLyrics(raw, t)[0]?.text;
  const named = (text: string, over: object) => row({ syncedLyrics: `[00:01.00] ${text}`, ...over });
  it('memilih durasi terdekat', () => expect(first([named('jauh', { duration: 197 }), named('dekat', { duration: 211 })])).toBe('dekat'));
  it('membuang entri yang durasinya hanya beberapa detik', () => expect(first([named('rusak', { duration: 3 })])).toBeUndefined());
  it('membuang lagu lain dari artis yang sama', () => expect(first([row({ trackName: 'Secukupnya' })])).toBeUndefined());
  it('membuang judul sama dari artis lain', () => expect(first([row({ artistName: 'Orang Lain' })], song('Evaluasi'))).toBeUndefined());
  it('durasi video tidak diketahui: hasil cocok pertama', () => expect(first([named('a', {}), named('b', {})], song('Hindia - Evaluasi', 'Hindia', 0))).toBe('a'));
  it('durasi hasil kosong hanya dipakai bila tidak ada yang lain', () => {
    expect(first([named('kosong', { duration: null }), named('ada', { duration: 205 })])).toBe('ada');
    expect(first([named('kosong', { duration: null })])).toBe('kosong');
  });
  it('lirik yang melewati akhir video dibuang', () => expect(first([row({ syncedLyrics: '[09:00.00] telat' })])).toBeUndefined());
  it.each([[null], [{}], [[null, 1, 'x']], [[row({ syncedLyrics: null })]], [[row({ syncedLyrics: 'tanpa waktu' })]], [[row({ syncedLyrics: '[00:01.00]' })]], [[row({ trackName: 5 })]]])('data rusak %#', (raw) => expect(pickLyrics(raw, EVALUASI)).toEqual([]));
  it('panjang teks dan jumlah baris dibatasi', () => {
    const lines = pickLyrics([row({ syncedLyrics: Array(900).fill(`[00:01.00] ${'x'.repeat(30)}`).join('\n') })], EVALUASI);
    expect(lines).toHaveLength(400);
    expect(pickLyrics([row({ syncedLyrics: `[00:01.00] ${'x'.repeat(900)}` })], EVALUASI)[0].text).toHaveLength(160);
  });
});

describe('findLyrics', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const signal = new AbortController().signal;
  const reply = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); forgetFoundLyrics(); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('hasil disimpan di memori, termasuk "tidak ada"', async () => {
    fetchMock.mockImplementation(async () => reply([]));
    expect(await findLyrics(EVALUASI, signal)).toEqual([]);
    await findLyrics(EVALUASI, signal);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('kanal milik label: dicoba lagi dengan judul saja', async () => {
    fetchMock.mockImplementationOnce(async () => reply([])).mockImplementationOnce(async () => reply([row({ trackName: 'Hindia Evaluasi' })]));
    expect(await findLyrics(song('Hindia Evaluasi', 'Label Musik'), signal)).toHaveLength(2);
    expect(String(fetchMock.mock.calls[1][0])).toBe('https://lrclib.net/api/search?q=Hindia+Evaluasi');
  });
  it('gagal tidak disimpan', async () => {
    fetchMock.mockImplementationOnce(async () => reply({}, { status: 500 })).mockImplementationOnce(async () => reply([row()]));
    await expect(findLyrics(EVALUASI, signal)).rejects.toThrow();
    expect(await findLyrics(EVALUASI, signal)).toHaveLength(2);
  });
  it('429 menahan permintaan berikutnya selama Retry-After', async () => {
    fetchMock.mockImplementationOnce(async () => reply({}, { status: 429, headers: { 'retry-after': '60' } })).mockImplementation(async () => reply([row()]));
    await expect(findLyrics(EVALUASI, signal)).rejects.toThrow();
    await expect(findLyrics(EVALUASI, signal)).rejects.toThrow('jeda');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.setSystemTime(Date.now() + 61_000);
    expect(await findLyrics(EVALUASI, signal)).toHaveLength(2);
  });
});
