import { useEffect, useState } from 'react';
import { useToast } from '../context/ToastContext';
import { disablePush, enablePush, hasSubscription, permissionState, pushSupported } from '../utils/push';

// Preferences card: opt this device in/out of Web Push reminders.
export default function PushSection() {
  const toast = useToast();
  const [state, setState] = useState('loading'); // loading | on | off | unsupported | blocked
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pushSupported()) {
        setState('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        setState('blocked');
        return;
      }
      try {
        const sub = await hasSubscription();
        if (!cancelled) setState(sub ? 'on' : 'off');
      } catch {
        if (!cancelled) setState('off');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle() {
    setBusy(true);
    try {
      if (state === 'on') {
        await disablePush();
        setState('off');
        toast.success('Push reminders turned off.');
      } else {
        await enablePush();
        setState('on');
        toast.success('Push reminders are on. You will get the daily check-in on this device.');
      }
    } catch (err) {
      toast.error(err.message || 'Could not update push notifications.');
      if (permissionState() === 'denied') setState('blocked');
    } finally {
      setBusy(false);
    }
  }

  const statusText = {
    loading: 'Checking this device...',
    on: 'On - this device receives the daily check-in and deadline alerts.',
    off: 'Off - this device receives no notifications.',
    unsupported: 'This browser does not support push notifications.',
    blocked: 'Notifications are blocked in your browser settings.',
  }[state];

  return (
    <div className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm">
      <h2 className="text-sm font-semibold text-zinc-700">Push reminders</h2>
      <p className="mt-1 text-sm text-zinc-500">{statusText}</p>
      {(state === 'on' || state === 'off') && (
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={
            'mt-3 rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-50 ' +
            (state === 'on'
              ? 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
              : 'bg-zinc-900 text-white hover:bg-black')
          }
        >
          {busy ? 'Working...' : state === 'on' ? 'Turn off' : 'Enable push reminders'}
        </button>
      )}
    </div>
  );
}
