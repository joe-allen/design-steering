import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { disk, faults } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));

const { getRuntime } = await import('../locales/main.loader.svelte.js');
const { applyLanguage, initLanguage, interfaceLanguage, selectLanguage } = await import('./locale.svelte.js');

const activeCatalog = () => ({ locale: getRuntime().l, messages: getRuntime()._.c });

beforeEach(() => disk.clear());
afterEach(async () => {
  faults.save = null;
  await applyLanguage('en');
});

describe('interface language', () => {
  test('startup uses English when nothing is stored or the value is unsupported', async () => {
    await initLanguage();
    expect(interfaceLanguage.current).toBe('en');
    expect(document.documentElement.lang).toBe('en');

    disk.set('interfaceLanguage', 'ar');
    await initLanguage();
    expect(interfaceLanguage.current).toBe('en');
    expect(activeCatalog().locale).toBe('en');
  });

  test('startup restores a stored Spanish preference', async () => {
    disk.set('interfaceLanguage', 'es');
    await initLanguage();
    expect(interfaceLanguage.current).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(activeCatalog().messages).toContain('Configuración');
  });

  test('switching updates the catalog and document language both ways', async () => {
    await applyLanguage('es');
    expect(document.documentElement.lang).toBe('es');
    expect(activeCatalog().messages).toContain('Configuración');

    await applyLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(activeCatalog().messages).toContain('Settings');
  });

  test('a failed catalog load keeps the last working language', async () => {
    await applyLanguage('es');
    expect(await selectLanguage('xx')).toBe('load-failed');
    expect(interfaceLanguage.current).toBe('es');
    expect(document.documentElement.lang).toBe('es');
    expect(activeCatalog()).toMatchObject({ locale: 'es', messages: expect.arrayContaining(['Configuración']) });
    expect(disk.has('interfaceLanguage')).toBe(false);
  });

  test('selecting persists only the language; a failed write still switches but is reported', async () => {
    expect(await selectLanguage('es')).toBe('ok');
    expect([...disk.entries()]).toEqual([['interfaceLanguage', 'es']]);

    faults.save = new Error('disk full');
    expect(await selectLanguage('en')).toBe('save-failed');
    expect(interfaceLanguage.current).toBe('en');
    expect(disk.get('interfaceLanguage')).toBe('es');
  });
});
