import '@testing-library/svelte/vitest';

// Lets convertFileSrc work without the Tauri runtime.
window.__TAURI_INTERNALS__ = { convertFileSrc: (path) => `asset://localhost/${encodeURIComponent(path)}` };

// JSDOM does not implement modal dialogs; browser checks cover native modality.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
};

// JSDOM has no ResizeObserver, which Svelte's size bindings (bind:offsetHeight) need; it lays nothing out anyway.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Components render empty text until a catalog is loaded, as in main.js before mounting.
import { beforeEach } from 'vitest';
import { loadLocale } from 'wuchale/load-utils';
import './locales/main.loader.svelte.js';

beforeEach(async () => {
  await loadLocale('en');
  document.documentElement.lang = 'en';
});
