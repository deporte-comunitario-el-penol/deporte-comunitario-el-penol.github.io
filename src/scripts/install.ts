/**
 * Página /instalar/ (FR-019): botón de instalación cuando el navegador lo ofrece
 * (Chrome/Android), resalta las instrucciones del sistema del usuario y detecta si ya está instalada.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function detectPlatform(ua: string): 'ios' | 'android' | 'other' {
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && /mobile/i.test(ua))) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'other';
}

export function initInstall(doc: Document = document): void {
  const button = doc.querySelector<HTMLButtonElement>('[data-install-button]');
  const installed = doc.querySelector<HTMLElement>('[data-installed]');
  const standalone =
    matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  if (standalone && installed) installed.hidden = false;

  // Muestra primero las instrucciones del sistema del usuario.
  const platform = detectPlatform(navigator.userAgent);
  const first = doc.querySelector<HTMLElement>(`[data-platform="${platform}"]`);
  if (first?.parentElement) first.parentElement.prepend(first);

  let deferred: BeforeInstallPromptEvent | null = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    if (button) button.hidden = false;
  });
  button?.addEventListener('click', async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    button.hidden = true;
  });
  addEventListener('appinstalled', () => {
    if (button) button.hidden = true;
    if (installed) installed.hidden = false;
  });
}
