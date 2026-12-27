import { closeTopLayer, layerOpen, useUi } from '@/store/ui';
import { createBackGuard } from '@/lib/backGuard';

const guard = createBackGuard({
  history: window.history,
  isOpen: () => layerOpen(useUi.getState()),
  closeTop: closeTopLayer,
  later: (run) => { window.setTimeout(run, 0); }
});
export const { afterSheet } = guard;

export function initSheetBack() {
  guard.settle();
  useUi.subscribe((s, p) => { if (layerOpen(s) !== layerOpen(p)) guard.changed(); });
  addEventListener('popstate', guard.popped);
}
