import { getVapidPublicKey, subscribePush, unsubscribePush } from '../api/push';

const OPT_IN_KEY = 'lifenote_push_optin';
const SW_WAIT_MS = 8000;
const TOTAL_WAIT_MS = 30000;

// Push runs on service workers + the Notification API; both must exist.
export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function permissionState() {
  if (!pushSupported()) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

function withTimeout(promise, ms, message) {
  let timer = null;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// The active service worker registration. Never hangs: an unregistered
// service worker (dev server without SW, insecure origin, ...) resolves to
// null instead of waiting on navigator.serviceWorker.ready forever.
async function getServiceWorkerRegistration() {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing && existing.active) return existing;

  const message =
    'Notifications need the installed app (service worker). ' +
    'If you are on the dev server, wait for the reload or test with ' +
    'npm run build && npm run preview; on phones the app must run over HTTPS.';
  try {
    const reg = await withTimeout(navigator.serviceWorker.register('/sw.js'), SW_WAIT_MS, message);
    await withTimeout(
      navigator.serviceWorker.ready.then((r) => r),
      SW_WAIT_MS,
      message
    );
    return reg.active ? reg : (await navigator.serviceWorker.getRegistration()) || reg;
  } catch (e) {
    throw new Error(message);
  }
}

// Has this device an active browser subscription?
export async function hasSubscription() {
  if (!pushSupported()) return false;
  try {
    const reg = await getServiceWorkerRegistration();
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

// Opt this device in: permission -> browser subscribe -> report to server.
// Returns the created subscription. Throws with a user-facing message on failure.
export async function enablePush() {
  if (!pushSupported()) throw new Error('This browser does not support push notifications.');
  return withTimeout(enablePushInner(), TOTAL_WAIT_MS, 'Enabling notifications timed out. Please try again.');
}

async function enablePushInner() {
  const key = await getVapidPublicKey();
  if (!key) throw new Error('Push is not configured on the server.');

  if (Notification.permission === 'default') {
    const result = await Notification.requestPermission();
    if (result !== 'granted') throw new Error('Notification permission was not granted.');
  } else if (Notification.permission === 'denied') {
    throw new Error('Notifications are blocked in your browser settings.');
  }

  const reg = await getServiceWorkerRegistration();
  const existing = await reg.pushManager.getSubscription();
  const subscription =
    existing ||
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key),
    }));
  await subscribePush(subscription);
  localStorage.setItem(OPT_IN_KEY, '1');
  return subscription;
}

// Opt this device out: tell the server, then drop the browser subscription.
export async function disablePush() {
  localStorage.removeItem(OPT_IN_KEY);
  if (!pushSupported()) return;
  try {
    const reg = await getServiceWorkerRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;
    try {
      await unsubscribePush(sub.endpoint);
    } finally {
      await sub.unsubscribe();
    }
  } catch {
    // nothing to clean up when the service worker is unavailable
  }
}

// Re-report an existing browser subscription to the server (e.g. after a
// login on a device that already opted in). Never asks for permission.
export async function syncPushSubscription() {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  if (localStorage.getItem(OPT_IN_KEY) !== '1') return false;
  try {
    const reg = await getServiceWorkerRegistration();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    await subscribePush(sub);
    return true;
  } catch {
    return false;
  }
}
