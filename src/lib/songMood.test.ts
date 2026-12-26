import { describe, expect, it } from 'vitest';
import { guessMood, moodOfLyrics, moodOfTopics, MOOD_WEATHER, weatherOfMood } from './songMood';
import { moodOfWeather, SONG_MOODS } from './scene';

const wiki = (...t: string[]) => t.map((x) => `https://en.wikipedia.org/wiki/${x}`);
const lines = (...t: string[]) => t.map((text) => ({ text }));

describe('topik YouTube', () => {
  it('elektronik dan rock dikenali, pop dan Asia tidak berarti apa-apa', () => {
    expect(moodOfTopics(wiki('Music', 'Electronic_music', 'Rock_music'))).toBe('electro');
    expect(moodOfTopics(wiki('Music', 'Pop_music', 'Rock_music'))).toBe('hype');
    expect(moodOfTopics(wiki('Music', 'Music_of_Asia', 'Pop_music'))).toBeUndefined();
  });
  it('data rusak = tidak tahu', () => {
    for (const bad of [undefined, null, 'Rock_music', [1, null, {}]]) expect(moodOfTopics(bad)).toBeUndefined();
  });
});

describe('suasana dari lirik', () => {
  it('butuh beberapa baris berbeda; reff yang diulang dihitung sekali', () => {
    expect(moodOfLyrics(lines('Aku menangis', 'Hatiku terluka', 'Kau pergi'))).toBe('sad');
    expect(moodOfLyrics(lines('Aku menangis', 'Aku menangis', 'aku menangis', 'Kau datang'))).toBeNull();
  });
  it('suasana yang seimbang = tidak tahu', () => {
    expect(moodOfLyrics(lines('menangis', 'terluka', 'sepi', 'bahagia', 'tersenyum', 'menari'))).toBeNull();
  });
  it('kata yang disangkal tidak dihitung', () => {
    expect(moodOfLyrics(lines('ku tak bahagia', 'tidak lagi tersenyum', 'bukan senang'))).toBeNull();
  });
  it('tanpa lirik = tidak tahu', () => expect(moodOfLyrics([])).toBeNull());
});

describe('tebakan', () => {
  it('irama menang atas lirik, lirik menang atas kata perasaan di judul, genre paling akhir', () => {
    expect(guessMood({ title: 'DJ Remix Sial' }, 'sad')).toBe('electro');
    expect(guessMood({ title: 'Mutiara', topicMood: 'electro' }, 'sad')).toBe('electro');
    expect(guessMood({ title: 'Mutiara Koplo' }, 'sad')).toBe('hype');
    expect(guessMood({ title: 'Asal Kau Bahagia' }, 'sad')).toBe('sad');
    expect(guessMood({ title: 'Harus Bahagia', topicMood: 'hype' })).toBe('happy');
    expect(guessMood({ title: 'Balada', topicMood: 'hype' }, 'sad')).toBe('sad');
    expect(guessMood({ title: 'Balada', topicMood: 'hype' })).toBe('hype');
    expect(guessMood({ title: 'Dunia Yang Nanti' })).toBeNull();
  });
  it('hanya kata utuh', () => expect(guessMood({ title: 'Adjie Metalurgi Sadar' })).toBeNull());
});

describe('langit dari suasana', () => {
  it('wajah yang tampil sama dengan suasana yang dipilih', () => {
    for (const m of SONG_MOODS) expect(moodOfWeather(MOOD_WEATHER[m])).toBe(m);
  });
  it('tanpa petunjuk: langit tenang, tetap untuk id yang sama', () => {
    const seen = new Set(Array.from({ length: 50 }, (_, i) => weatherOfMood(null, `yt-${i}`)));
    expect([...seen].sort()).toEqual(['dusk', 'meadow']);
    for (const w of seen) expect(moodOfWeather(w)).toBe('calm');
  });
});
