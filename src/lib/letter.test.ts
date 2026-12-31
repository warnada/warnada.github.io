import { describe, expect, it } from 'vitest';
import { cleanText, FROM_MAX, isLetterHash, letterHash, letterSource, letterWeather, MESSAGE_MAX, parseLetter, senderLine, shareText, type Letter } from './letter';
import { weatherOf } from './sky';

const letter = (over: Partial<Letter> = {}): Letter => ({ trackId: 'rinai-senja', genre: 'lofi', from: 'Dina', message: 'Dengerin ini pas hujan, ya', ...over });

describe('letterHash dan parseLetter', () => {
  it.each([
    letter(), letter({ from: '', message: '' }), letter({ trackId: 'jm-2069449', genre: 'jazz' }), letter({ trackId: 'yt-M7lc1UVf-VE', genre: 'pop' }),
    letter({ message: 'a&lagu=x #1 100% + "kutip" <b>tebal</b> 👩‍👩‍👧 é' })
  ])('bolak-balik tanpa berubah: %o', (l) => expect(parseLetter(letterHash(l))).toEqual(l));

  it('isi terpanjang tetap terbaca', () => {
    const l = letter({ from: '😀'.repeat(FROM_MAX), message: '😀'.repeat(MESSAGE_MAX) });
    expect(parseLetter(letterHash(l))).toEqual(l);
  });
  it('link yang terpotong di mana pun ditolak', () => {
    const hash = letterHash(letter());
    for (let i = 0; i < hash.length; i++) expect(parseLetter(hash.slice(0, i))).toBeNull();
  });
  it('berakhir dengan huruf, supaya aplikasi chat tidak memotong tanda baca di ujung link', () => expect(letterHash(letter({ message: 'Ya!' }))).toMatch(/[a-z]$/));
  it.each(['', '#konten', '#langit=2&lagu=rinai-senja&genre=lofi', '#langit=1&genre=lofi', '#langit=1&lagu=rinai-senja&genre=metal',
    '#langit=1&lagu=jm-abc&genre=lofi', '#langit=1&lagu=yt-pendek&genre=pop', '#langit=1&lagu=../x&genre=lofi', '#langit=1&lagu=https://evil.test&genre=lofi',
    `#langit=1&pesan=${'a'.repeat(5000)}&lagu=rinai-senja&genre=lofi`])('menolak %s', (h) => expect(parseLetter(h)).toBeNull());
  it('nama dan pesan buatan tangan dipotong dan dibersihkan', () => {
    const l = parseLetter(`#langit=1&dari=${'x'.repeat(99)}&pesan=a%00b%E2%80%AEc%0A%0Ad&lagu=rinai-senja&genre=lofi`);
    expect(l?.from).toHaveLength(FROM_MAX);
    expect(l?.message).toBe('a b c d');
  });
  it('hanya mengenali hash miliknya', () => { expect(isLetterHash('#langit=rusak')).toBe(true); expect(isLetterHash('#langitku')).toBe(false); });
});

describe('cleanText', () => {
  it('tidak membelah emoji', () => expect(cleanText('😀😀😀', 2)).toBe('😀😀'));
  it('hanya spasi = kosong', () => expect(cleanText(' \n ', 9)).toBe(''));
});

describe('langit dan kalimat', () => {
  it('langit mengikuti sumber lagu', () => {
    expect(letterWeather(letter())).toBe('rain');
    expect(letterSource(letter())).toBe('removed');
    expect(letterSource(letter({ trackId: 'jm-1' }))).toBe('jamendo');
    const yt = letter({ trackId: 'yt-M7lc1UVf-VE', genre: 'pop' });
    expect(letterSource(yt)).toBe('youtube');
    expect(letterWeather(yt)).toBe(weatherOf({ id: yt.trackId, genre: 'pop', source: 'youtube' }));
  });
  it('dengan dan tanpa nama', () => {
    expect(senderLine(letter())).toBe('Dina mengirim langit hujan');
    expect(senderLine(letter({ from: '' }))).toBe('Seseorang mengirim langit hujan');
    expect(shareText(letter({ from: ' ' }))).toBe('Aku mengirim langit hujan untukmu di Warnada');
  });
  it('teks bagikan tidak membocorkan pesan', () => expect(shareText(letter())).not.toContain('Dengerin'));
});
