import { sleepExpired, sleepStatus, sleepVolume, type SleepChoice } from '@/lib/sleep';
import { useSleep } from '@/store/sleep';
import { getTime, setVolume, stopPlaying, usePlayer } from './engine';

const TICK_MS = 250;
/** Volume baru dipulihkan setelah pemutar benar-benar diam: jeda YouTube datang terlambat dan bisa terdengar keras sekejap. */
const RESTORE_MS = 1000;

/** iPhone dan iPad mengabaikan volume dari halaman web: di sana lagu berhenti tanpa mengecil. */
export const canFade = (() => { const probe = document.createElement('audio'); probe.volume = 0.5; return probe.volume === 0.5; })();

export const currentSleep = () => {
  const { timer } = useSleep.getState();
  return timer && sleepStatus(timer, Date.now(), { time: getTime(), duration: usePlayer.getState().duration });
};

function applyVolume() {
  const { timer } = useSleep.getState();
  const status = currentSleep();
  setVolume(timer && status ? sleepVolume(timer, status) : 1);
}

function tick() {
  const { timer } = useSleep.getState();
  const status = currentSleep();
  if (!timer || !status) return;
  if (timer.choice === 'track' && !usePlayer.getState().currentId) { cancelSleep(); return; } // lagunya sudah dilepas (izin YouTube dicabut)
  if (sleepExpired(timer, status)) { stopPlaying(); useSleep.setState({ timer: null }); return; }
  applyVolume();
}

export function startSleep(choice: SleepChoice) {
  useSleep.setState({ timer: { choice, startedAt: Date.now() } });
  applyVolume();
}
export function cancelSleep() {
  useSleep.setState({ timer: null });
  applyVolume();
}

let ticking: number | undefined;
useSleep.subscribe(({ timer }) => {
  clearInterval(ticking);
  if (timer) ticking = window.setInterval(tick, TICK_MS);
  else window.setTimeout(applyVolume, RESTORE_MS);
});
