export const isAbsoluteUrl = (p: string) => /^https:\/\//i.test(p);

export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/** Path relatif -> URL di origin sendiri (mengikuti BASE_URL); URL absolut tepercaya dipakai apa adanya. */
export function mediaUrl(path: string): string {
  return isAbsoluteUrl(path) ? path : assetUrl(path);
}
