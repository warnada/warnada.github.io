import { describe, expect, it } from 'vitest';
import { RECENT_MAX, matchTrack, pushRecent, readGenre, readSource, shouldAutofocus, splitHighlight, withTerm } from './search';
import type { Track } from './types';
import { youtubeTrack } from './youtube';

const track: Track = { id: 'a', title: 'Rinai Senja', artist: 'Sore Pelan', album: 'Hujan di Jendela', genre: 'jazz', duration: 1, audio: 'x', lyrics: null, size: 1, source: 'demo' };

describe('matchTrack', () => {
  it('cocok pada judul, artis, album (tanpa peduli huruf besar)', () => {
    expect(matchTrack(track, 'rinai', [])).toEqual({ kind: 'meta' });
    expect(matchTrack(track, 'PELAN', [])).toEqual({ kind: 'meta' });
    expect(matchTrack(track, 'hujan', [])).toEqual({ kind: 'meta' });
  });
  it('cocok pada nama genre', () => expect(matchTrack(track, 'jazz', [])).toEqual({ kind: 'meta' }));
  it('lagu YouTube tidak cocok lewat genre pengganti, tetapi cocok pada judul dan "youtube"', () => {
    const video = youtubeTrack('M7lc1UVf-VE', 'Dan', 'Sheila On 7', 1);
    expect(matchTrack(video, 'pop', [])).toBeNull();
    expect(matchTrack(video, 'dan', [])).toEqual({ kind: 'meta' });
    expect(matchTrack(video, 'youtube', [])).toEqual({ kind: 'meta' });
  });
  it('cocok pada lirik dan mengembalikan barisnya', () => {
    expect(matchTrack(track, 'kopi', ['Kopi hangat menemani'])).toEqual({ kind: 'lyric', line: 'Kopi hangat menemani' });
  });
  it('meta didahulukan dari lirik', () => expect(matchTrack(track, 'rinai', ['rinai turun'])).toEqual({ kind: 'meta' }));
  it('tidak cocok / kata kosong', () => {
    expect(matchTrack(track, 'zzz', ['abc'])).toBeNull();
    expect(matchTrack(track, '   ', [])).toBeNull();
  });
});

describe('pushRecent', () => {
  it('menaruh yang terbaru di depan dan membuang duplikat tanpa peduli huruf besar', () => {
    expect(pushRecent(['jazz', 'lofi'], 'Lofi')).toEqual(['Lofi', 'jazz']);
  });
  it('merapikan spasi dan mengabaikan kata terlalu pendek/panjang/kosong', () => {
    expect(pushRecent([], '  hujan   deras ')).toEqual(['hujan deras']);
    expect(pushRecent(['a1'], 'x')).toEqual(['a1']);
    expect(pushRecent(['a1'], '   ')).toEqual(['a1']);
    expect(pushRecent(['a1'], 'x'.repeat(61))).toEqual(['a1']);
  });
  it('dibatasi RECENT_MAX dan tidak mengubah array asli', () => {
    const many = Array.from({ length: RECENT_MAX + 3 }, (_, i) => `kata${i}`);
    const out = pushRecent(many, 'baru');
    expect(out).toHaveLength(RECENT_MAX);
    expect(out[0]).toBe('baru');
    expect(many).toHaveLength(RECENT_MAX + 3);
  });
});

describe('splitHighlight', () => {
  it('memecah teks menjadi bagian cocok dan tidak cocok (semua kemunculan, tanpa peduli huruf besar)', () => {
    expect(splitHighlight('Rinai turun, rinai reda', 'RINAI')).toEqual([
      { text: 'Rinai', hit: true }, { text: ' turun, ', hit: false }, { text: 'rinai', hit: true }, { text: ' reda', hit: false }
    ]);
  });
  it('kata kosong atau tidak ada = satu bagian tanpa sorotan', () => {
    expect(splitHighlight('abc', '')).toEqual([{ text: 'abc', hit: false }]);
    expect(splitHighlight('abc', 'zzz')).toEqual([{ text: 'abc', hit: false }]);
  });
  it('karakter khusus regex diperlakukan sebagai teks biasa', () => {
    expect(splitHighlight('a.b*c', '.b*')).toEqual([{ text: 'a', hit: false }, { text: '.b*', hit: true }, { text: 'c', hit: false }]);
  });
});

describe('readGenre', () => {
  it('hanya menerima genre yang dikenal', () => {
    expect(readGenre('jazz')).toBe('jazz');
    expect(readGenre('metal')).toBeNull();
    expect(readGenre('')).toBeNull();
    expect(readGenre(null)).toBeNull();
    expect(readGenre('<script>')).toBeNull();
  });
});

describe('shouldAutofocus', () => {
  it('fokus saat halaman Cari dibuka polos (dari menu)', () => {
    expect(shouldAutofocus(new URLSearchParams(''))).toBe(true);
  });
  it('tidak fokus bila datang dengan tujuan (genre atau kata sudah ada di URL)', () => {
    expect(shouldAutofocus(new URLSearchParams('genre=jazz'))).toBe(false);
    expect(shouldAutofocus(new URLSearchParams('q=hujan'))).toBe(false);
    expect(shouldAutofocus(new URLSearchParams('q=hujan&genre=jazz'))).toBe(false);
  });
  it('genre tidak valid dianggap tidak ada, dan q kosong diabaikan', () => {
    expect(shouldAutofocus(new URLSearchParams('genre=metal'))).toBe(true);
    expect(shouldAutofocus(new URLSearchParams('q=%20%20'))).toBe(true);
  });
  it('tautan yang sengaja menuju YouTube tidak memunculkan keyboard', () => {
    expect(shouldAutofocus(new URLSearchParams('sumber=youtube'))).toBe(false);
    expect(shouldAutofocus(new URLSearchParams('sumber=warnada'))).toBe(true);
  });
});

describe('readSource', () => {
  const read = (s: string, fallback: 'youtube' | 'warnada' = 'youtube') => readSource(new URLSearchParams(s), fallback);
  it('/cari polos memakai sumber bawaan', () => {
    expect(read('')).toBe('youtube');
    expect(read('', 'warnada')).toBe('warnada');
    for (const v of ['', 'YOUTUBE', 'spotify']) expect(read(`sumber=${v}`)).toBe('youtube');
  });
  it('sumber yang tertulis selalu menang', () => {
    expect(read('sumber=warnada')).toBe('warnada');
    expect(read('sumber=youtube&q=hujan&genre=jazz', 'warnada')).toBe('youtube');
  });
  it('tautan lama dengan kata atau genre tetap membuka Warnada', () => {
    expect(read('q=hujan')).toBe('warnada');
    expect(read('genre=jazz')).toBe('warnada');
    expect(read('q=%20&genre=metal')).toBe('youtube');
  });
});

describe('withTerm', () => {
  it('mengosongkan kata tidak memindahkan sumber', () => {
    const typed = withTerm(new URLSearchParams('genre=jazz'), ' hujan ');
    expect(typed.toString()).toBe('genre=jazz&q=hujan&sumber=warnada');
    const cleared = withTerm(new URLSearchParams('q=hujan'), '');
    expect(cleared.get('q')).toBeNull();
    expect(readSource(cleared, 'youtube')).toBe('warnada');
  });
  it('tidak mengubah parameter asli', () => {
    const params = new URLSearchParams('q=a');
    withTerm(params, 'b');
    expect(params.toString()).toBe('q=a');
  });
});
