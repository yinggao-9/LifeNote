import client from './client';

// Returns the VAPID public key, or null when push is not configured server-side.
export function getVapidPublicKey() {
  return client.get('/push/vapid-public-key');
}

export function subscribePush(subscription) {
  // The browser's PushSubscription JSON: { endpoint, keys: { p256dh, auth } }
  return client.post('/push/subscribe', subscription.toJSON());
}

export function unsubscribePush(endpoint) {
  return client.post('/push/unsubscribe', { endpoint });
}
