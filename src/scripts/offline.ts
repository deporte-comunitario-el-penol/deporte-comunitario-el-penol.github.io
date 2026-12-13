/** Aviso "Sin conexión · datos del <fecha>" (FR-020). La fecha sale del <time> de "Actualizado". */
import { formatUpdatedAt } from '@/lib/format';

export function offlineMessage(iso: string | null): string {
  return iso ? `Sin conexión · datos del ${formatUpdatedAt(iso)}` : 'Sin conexión';
}

export function initOfflineBanner(doc: Document = document): void {
  const banner = doc.querySelector<HTMLElement>('[data-offline-banner]');
  if (!banner) return;
  const iso = doc.querySelector('footer time')?.getAttribute('datetime') ?? null;
  const update = () => {
    banner.hidden = navigator.onLine;
    banner.textContent = offlineMessage(iso);
  };
  update();
  addEventListener('online', update);
  addEventListener('offline', update);
}
