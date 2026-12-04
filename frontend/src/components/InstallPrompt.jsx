import { useEffect, useState } from 'react';

// Small banner offering to install the app on the home screen.
// Chromium fires `beforeinstallprompt`; iOS Safari has no event, so we
// show a short "Share -> Add to Home Screen" hint instead.
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState(null);
  const [mode, setMode] = useState(null); // 'prompt' | 'ios' | null

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (standalone) return;
    if (localStorage.getItem('lifenote_install_dismissed')) return;

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) setMode('ios');

    const handler = (e) => {
      e.preventDefault();
      setDeferred(e);
      setMode('prompt');
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!mode) return null;

  function dismiss() {
    localStorage.setItem('lifenote_install_dismissed', '1');
    setMode(null);
  }

  async function install() {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setMode(null);
  }

  return (
    <div className="fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-2xl border border-zinc-200 bg-white p-4 shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-zinc-900">Install LifeNote</p>
          <p className="mt-1 text-xs text-zinc-500">
            {mode === 'ios'
              ? 'Tap the Share button, then "Add to Home Screen" to use LifeNote like an app.'
              : 'Add LifeNote to your home screen and use it like an app.'}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="text-zinc-400 hover:text-zinc-600"
          aria-label="Dismiss"
        >
          x
        </button>
      </div>
      {mode === 'prompt' && (
        <button
          type="button"
          onClick={install}
          className="mt-3 w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm text-white hover:bg-black"
        >
          Install
        </button>
      )}
    </div>
  );
}
