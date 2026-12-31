import { describe, expect, it } from 'vitest';
import { linkErrorMessage, lookupVideo, missingYoutubeIds, parseSavedYoutube, parseYoutubeLink, readYoutubeInput, videoIdOf, watchUrl, YOUTUBE_MAX_AGE_MS, youtubeTrack, youtubeTracks } from './youtube';
import { parseSavedTracks, tracksToSave } from './saved';
import { hasGenre } from './library';

const ID = 'M7lc1UVf-VE';
const reply = (status: number, body: unknown = {}) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe('watchUrl', () => {
  it('membawa detik terakhir, tanpa pecahan', () => { expect(watchUrl(ID, 83.7)).toBe(`https://www.youtube.com/watch?v=${ID}&t=83s`); });
  it('dari awal: link polos', () => { for (const at of [undefined, 0, 0.6, NaN]) expect(watchUrl(ID, at)).toBe(`https://www.youtube.com/watch?v=${ID}`); });
});

describe('readYoutubeInput', () => {
  it('membedakan link, link rusak, dan kata', () => {
    expect(readYoutubeInput(` https://youtu.be/${ID}?si=abc `)).toEqual({ kind: 'video', videoId: ID });
    expect(readYoutubeInput(`youtube.com/watch?v=${ID}`)).toEqual({ kind: 'video', videoId: ID });
    expect(readYoutubeInput('https://www.youtube.com/playlist?list=PL1')).toEqual({ kind: 'badLink', reason: 'playlist' });
    for (const bad of ['https://youtu.be/x', 'youtube.com', 'm.youtube.com/abc', 'https://example.com/lagu']) expect(readYoutubeInput(bad)).toEqual({ kind: 'badLink', reason: 'invalid' });
    for (const term of ['sheila on 7', 'dan', 'youtube rewind', 'a.b', '']) expect(readYoutubeInput(term)).toEqual({ kind: 'term' });
  });
});

describe('parseYoutubeLink', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}?si=abc`, `youtube.com/watch?v=${ID}&list=PL1&t=30s`,
    `https://m.youtube.com/watch?v=${ID}`, `https://music.youtube.com/watch?v=${ID}`, `https://www.youtube.com/shorts/${ID}`, `  https://www.youtube.com/live/${ID}?x=1 `
  ])('menerima %s', (link) => expect(parseYoutubeLink(link)).toEqual({ ok: true, videoId: ID }));
  it.each(['', 'sheila on 7', `https://youtube.com.evil.test/watch?v=${ID}`, `https://evil.test/?v=${ID}`, 'https://youtu.be/pendek', `javascript:alert("${ID}")`, 'https://www.youtube.com/@kanal'])(
    'menolak %s', (link) => expect(parseYoutubeLink(link)).toEqual({ ok: false, reason: 'invalid' }));
  it('mengenali link playlist tanpa video', () => expect(parseYoutubeLink('https://www.youtube.com/playlist?list=PL1')).toEqual({ ok: false, reason: 'playlist' }));
});

describe('data tersimpan', () => {
  const t = youtubeTrack(ID, 'Judul', 'Kanal', 1000);
  it('utuh sebelum 30 hari, dibuang sesudahnya', () => {
    const raw = JSON.parse(JSON.stringify([t]));
    expect(parseSavedTracks(raw, 'all', 1000 + YOUTUBE_MAX_AGE_MS - 1)).toEqual([t]);
    expect(parseSavedTracks(raw, 'all', 1000 + YOUTUBE_MAX_AGE_MS)).toEqual([]);
  });
  it('menolak ID dan waktu yang tidak masuk akal', () => {
    expect(parseSavedYoutube({ ...t, id: 'yt-../../x' }, 2000)).toBeNull();
    expect(parseSavedYoutube({ ...t, fetchedAt: 9999 }, 2000)).toBeNull();
  });
  it('suasana dari topik ikut tersimpan; nilai yang tidak dikenal dibuang tanpa membuang lagunya', () => {
    const rock = youtubeTrack(ID, 'Judul', 'Kanal', 1000, 0, 'hype');
    expect(parseSavedYoutube(JSON.parse(JSON.stringify(rock)), 2000)).toEqual(rock);
    for (const topicMood of ['marah', '', 7, null, {}, ['hype']]) expect(parseSavedYoutube({ ...t, topicMood }, 2000)).toStrictEqual(t);
  });
  it('disimpan hanya bila masih dipakai', () => {
    expect(tracksToSave([], [t], new Set([t.id]))).toEqual([t]);
    expect(tracksToSave([], [t], new Set())).toEqual([]);
  });
  it('mencari yang perlu diambil ulang tanpa duplikat', () => expect(missingYoutubeIds([t.id, t.id, 'jm-1', 'yt-rusak'], [])).toEqual([ID]));
  it('tidak perlu diambil ulang bila datanya ada', () => expect(missingYoutubeIds([t.id], [t])).toEqual([]));
  it('tidak ikut filter genre', () => expect(hasGenre(t, t.genre)).toBe(false));
  it('membaca ID video dari ID lagu', () => { expect(videoIdOf(t.id)).toBe(ID); expect(videoIdOf('jm-123')).toBeNull(); });
});

describe('youtubeTracks', () => {
  it('hanya lagu YouTube, terbaru di depan, tanpa mengubah array asli', () => {
    const old = youtubeTrack('AAAAAAAAAAA', 'Lama', 'X', 1), fresh = youtubeTrack('BBBBBBBBBBB', 'Baru', 'X', 2);
    const all = [old, { ...old, id: 'jm-1', source: 'jamendo' as const }, fresh];
    expect(youtubeTracks(all)).toEqual([fresh, old]);
    expect(all[0]).toBe(old);
  });
  it('pesan playlist berbeda dari link salah', () => expect(linkErrorMessage('playlist')).not.toBe(linkErrorMessage('invalid')));
});

describe('lookupVideo', () => {
  it('mengambil judul dan kanal', async () => expect(await lookupVideo(ID, 5, reply(200, { title: 'A', author_name: 'B' }))).toEqual(youtubeTrack(ID, 'A', 'B', 5)));
  it.each([[401, /privat/], [404, /tidak ditemukan/], [400, /tidak ditemukan/], [500, /bermasalah/]])('status %i', async (status, msg) => { await expect(lookupVideo(ID, 5, reply(status))).rejects.toThrow(msg); });
  it.each([[404, true], [400, true], [401, true], [403, true], [500, false], [429, false]])('status %i: gone %s', async (status, gone) => {
    await expect(lookupVideo(ID, 5, reply(status, {}))).rejects.toMatchObject({ gone });
  });
  it('menolak balasan tanpa judul', async () => { await expect(lookupVideo(ID, 5, reply(200, {}))).rejects.toThrow(/tidak terbaca/); });
  it('koneksi putus', async () => { await expect(lookupVideo(ID, 5, (async () => { throw new TypeError('x'); }) as unknown as typeof fetch)).rejects.toThrow(/koneksi/); });
});
