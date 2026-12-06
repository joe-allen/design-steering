import { loadLocale } from 'wuchale/load-utils';
// Registers the catalog loaders before any locale is loaded.
import '../locales/main.loader.svelte.js';
import { DEFAULT_LANGUAGE, loadInterfaceLanguage, saveInterfaceLanguage } from './settings.js';

export const interfaceLanguage = $state({ current: DEFAULT_LANGUAGE });

/**
 * Loads the catalog for `language` and makes it active without remounting the app.
 * On failure the previous catalog and document language stay in place and the error is rethrown.
 */
export async function applyLanguage(language) {
  await loadLocale(language);
  interfaceLanguage.current = language;
  document.documentElement.lang = language;
}

/** Restores the stored language before the shell is shown, falling back to English. */
export async function initLanguage() {
  let language = DEFAULT_LANGUAGE;
  try {
    language = await loadInterfaceLanguage();
  } catch {
    // An unreadable store means English; Settings reports read failures separately.
  }
  try {
    await applyLanguage(language);
  } catch {
    if (language !== DEFAULT_LANGUAGE) await applyLanguage(DEFAULT_LANGUAGE);
  }
}

/**
 * Switches the interface language and remembers it.
 * Returns `'load-failed'` or `'save-failed'` so the caller can report what went wrong.
 */
export async function selectLanguage(language) {
  try {
    await applyLanguage(language);
  } catch {
    return 'load-failed';
  }
  try {
    await saveInterfaceLanguage(language);
  } catch {
    return 'save-failed';
  }
  return 'ok';
}
