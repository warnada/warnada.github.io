/** Satu pewaktu untuk semua pendengar, supaya perubahan mereka jatuh di bingkai yang sama. Hanya berjalan selama ada pendengar. */
export function createTicker(ms: number) {
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setInterval> | undefined;
  return (cb: () => void): (() => void) => {
    const own = () => cb(); // callback yang sama boleh didaftarkan dua kali
    listeners.add(own);
    timer ??= setInterval(() => [...listeners].forEach((f) => listeners.has(f) && f()), ms);
    return () => {
      listeners.delete(own);
      if (!listeners.size) { clearInterval(timer); timer = undefined; }
    };
  };
}
