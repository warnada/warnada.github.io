import { parseLicensePolicy } from '@/lib/jamendo';

const env = import.meta.env;
/** Client ID Jamendo (publik by design, terlihat di browser). Kosong = hanya katalog demo. */
export const JAMENDO_CLIENT_ID: string = (env.VITE_JAMENDO_CLIENT_ID ?? '').trim();
/** Key YouTube Data API (publik by design, dibatasi per domain di Google Cloud). Kosong = tanpa pencarian dan daftar populer; tempel link tetap jalan. */
export const YOUTUBE_API_KEY: string = (env.VITE_YOUTUBE_API_KEY ?? '').trim();
export const LICENSE_POLICY = parseLicensePolicy(env.VITE_JAMENDO_LICENSE_POLICY);

/** Kontak untuk pertanyaan privasi dan laporan masalah. */
export const ISSUES_URL = 'https://github.com/warnada/warnada.github.io/issues';
