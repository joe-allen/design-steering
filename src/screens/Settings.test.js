import { render, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import pkg from '../../package.json';
import { disk, faults } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));
vi.mock('../lib/api.js', () => ({ detectNode: vi.fn() }));
vi.mock('../lib/button-sounds.js', () => ({ setButtonSoundsEnabled: vi.fn() }));

const { detectNode } = await import('../lib/api.js');
const { setButtonSoundsEnabled } = await import('../lib/button-sounds.js');
const { default: Settings } = await import('./Settings.svelte');
const { applyLanguage } = await import('../lib/locale.svelte.js');

beforeEach(() => {
  disk.clear();
  vi.mocked(detectNode).mockReset();
  vi.mocked(setButtonSoundsEnabled).mockClear();
});

afterEach(async () => {
  faults.save = null;
  await applyLanguage('en');
});

const renderLoaded = async () => {
  render(Settings);
  return screen.findByLabelText(/Figma Personal Access Token/);
};

describe('Settings screen', () => {
  test('the footer shows the app version from package.json', async () => {
    await renderLoaded();
    expect(screen.getByText(`v${pkg.version}`)).toBeTruthy();
  });

  test('first launch shows an empty token and Node path, images on, author off, sound on, a masked token field, and no page or run name fields', async () => {
    const token = await renderLoaded();
    expect(token.value).toBe('');
    expect(token.type).toBe('password');
    expect(screen.queryByLabelText(/Figma Page URL/)).toBeNull();
    expect(screen.queryByLabelText(/Run name/)).toBeNull();
    expect(screen.getByLabelText(/Node path/).value).toBe('');
    expect(screen.getByRole('switch', { name: 'Include frame images' }).checked).toBe(true);
    expect(screen.getByRole('switch', { name: 'Show comment author' }).checked).toBe(false);
    expect(screen.getByRole('switch', { name: 'Play button sounds' }).checked).toBe(true);
  });

  test('save confirms and persists; clearing the token then saving removes it', async () => {
    const token = await renderLoaded();
    await userEvent.type(token, 'figd_secret');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Settings saved.');
    expect(disk.get('token')).toBe('figd_secret');

    await userEvent.click(screen.getByRole('button', { name: 'Clear token' }));
    expect(token.value).toBe('');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(disk.has('token')).toBe(false));
  });

  test('saving after changing a toggle keeps the remembered page URL', async () => {
    disk.set('pageUrl', 'https://www.figma.com/design/K/f?node-id=1-1');
    await renderLoaded();
    await userEvent.click(screen.getByRole('switch', { name: 'Show comment author' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(disk.get('user')).toBe(true));
    expect(disk.get('pageUrl')).toBe('https://www.figma.com/design/K/f?node-id=1-1');
  });

  test('turning sound off and saving silences button sounds', async () => {
    await renderLoaded();
    await userEvent.click(screen.getByRole('switch', { name: 'Play button sounds' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(setButtonSoundsEnabled).toHaveBeenCalledWith(false));
    expect(disk.get('sound')).toBe(false);
  });

  test('the footer credits Josh Comeau for the button sounds, linking to the project', async () => {
    await renderLoaded();
    const credit = screen.getByRole('link', { name: 'Josh Comeau' });
    expect(credit.getAttribute('href')).toBe('https://github.com/joshwcomeau/button-sounds');
    expect(credit.getAttribute('target')).toBe('_blank');
  });

  test('Detect reports the Node found, or the error', async () => {
    await renderLoaded();
    vi.mocked(detectNode).mockResolvedValueOnce({ path: '/opt/homebrew/bin/node', version: '22.9.0' });
    await userEvent.click(screen.getByRole('button', { name: 'Detect' }));
    await screen.findByText('Found Node 22.9.0 at /opt/homebrew/bin/node');

    vi.mocked(detectNode).mockRejectedValueOnce('Node 22.9 or later is required.');
    await userEvent.click(screen.getByRole('button', { name: 'Detect' }));
    await screen.findByText('Node 22.9 or later is required.');
  });

  test('the language picker is first in tab order; choosing Español translates Settings live and keeps unsaved edits unsaved', async () => {
    await renderLoaded();
    const nodePath = screen.getByLabelText(/Node path/);
    await userEvent.type(nodePath, '/opt/node');

    const picker = screen.getByRole('combobox', { name: 'Interface language' });
    expect(picker.value).toBe('en');
    expect([...picker.options].map((option) => option.textContent)).toEqual(['English', 'Español']);
    nodePath.blur();
    await userEvent.tab();
    expect(document.activeElement).toBe(picker);
    await userEvent.selectOptions(picker, 'es');

    await screen.findByRole('heading', { name: 'Configuración' });
    expect(screen.getByRole('combobox', { name: 'Idioma de la interfaz' })).toBe(picker);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Incluir imágenes de los marcos' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Reproducir sonidos de botones' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('es');
    expect(screen.getByLabelText(/Ruta de Node/)).toBe(nodePath);
    expect(nodePath.value).toBe('/opt/node');
    await waitFor(() => expect(disk.get('interfaceLanguage')).toBe('es'));
    expect(disk.has('nodePath')).toBe(false);

    await userEvent.selectOptions(picker, 'en');
    await screen.findByRole('heading', { name: 'Settings' });
    await waitFor(() => expect(disk.get('interfaceLanguage')).toBe('en'));
    expect(document.documentElement.lang).toBe('en');
    expect(nodePath.value).toBe('/opt/node');
  });

  test('status messages use the selected language', async () => {
    await renderLoaded();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Interface language' }), 'es');
    await userEvent.click(await screen.findByRole('button', { name: 'Guardar' }));
    await screen.findByText('Configuración guardada.');
  });

  test('a failed language save switches but says the selection could not be saved', async () => {
    await renderLoaded();
    faults.save = new Error('disk full');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Interface language' }), 'es');
    expect((await screen.findByText(/no se pudo guardar la selección/)).getAttribute('role')).toBe('status');
    expect(disk.has('interfaceLanguage')).toBe(false);
  });
});
