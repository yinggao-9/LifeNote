// Tiny in-app event bus. Pages re-fetch their lists when task or
// document data changed somewhere else (e.g. inside a sheet).
const DATA_CHANGED = 'lifenote:data-changed';

export function emitDataChanged() {
  window.dispatchEvent(new Event(DATA_CHANGED));
}

export function onDataChanged(handler) {
  window.addEventListener(DATA_CHANGED, handler);
  return () => window.removeEventListener(DATA_CHANGED, handler);
}
