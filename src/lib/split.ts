import { useSyncExternalStore } from 'react';

/** Layar terpisah (split screen) di HP: selebar HP, tetapi pendek. Sama dengan syarat di styles/split.css. */
export const SPLIT_QUERY = '(max-width:479.98px) and (max-height:520px)';

const subscribe = (changed: () => void) => {
  const query = matchMedia(SPLIT_QUERY);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

export const useSplit = (): boolean => useSyncExternalStore(subscribe, () => matchMedia(SPLIT_QUERY).matches);
