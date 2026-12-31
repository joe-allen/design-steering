import { fireEvent } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { disk } from '../test/fake-store.js';

vi.mock('@tauri-apps/plugin-store', async () => import('../test/fake-store.js'));
vi.mock('button-sounds', () => ({ load: vi.fn(), press: vi.fn(), release: vi.fn(), setPath: vi.fn() }));

const { load, press, release, setPath } = await import('button-sounds');
const { initButtonSounds, playMenuSelectSound, setButtonSoundsEnabled } = await import('./button-sounds.js');

function renderButton({ disabled = false } = {}) {
  const button = document.createElement('button');
  button.disabled = disabled;
  document.body.append(button);
  return button;
}

beforeEach(() => {
  disk.clear();
  vi.clearAllMocks();
  document.body.replaceChildren();
});

describe('button sounds', () => {
  test('load the hi75-soft sound from the app sounds folder on startup', async () => {
    await initButtonSounds();
    expect(setPath).toHaveBeenCalledWith(expect.stringMatching(/sounds\/$/));
    expect(load).toHaveBeenCalledWith('hi75-soft');
  });

  test('by default, a press and release on a button play the sound once each', async () => {
    await initButtonSounds();
    const button = renderButton();
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    expect(press).toHaveBeenCalledOnce();
    expect(press).toHaveBeenCalledWith('hi75-soft', expect.objectContaining({ volume: 0.2, lofi: true }));
    expect(release).toHaveBeenCalledOnce();
  });

  test('Enter and Space play the press sound once, ignoring key repeats', async () => {
    await initButtonSounds();
    const button = renderButton();
    fireEvent.keyDown(button, { key: ' ' });
    fireEvent.keyDown(button, { key: 'Enter' });
    fireEvent.keyDown(button, { key: ' ', repeat: true });
    expect(press).toHaveBeenCalledTimes(2);
  });

  test('disabled buttons and other keys stay silent', async () => {
    await initButtonSounds();
    const disabled = renderButton({ disabled: true });
    fireEvent.pointerDown(disabled);
    fireEvent.pointerUp(disabled);
    fireEvent.keyDown(disabled, { key: ' ' });
    fireEvent.keyDown(renderButton(), { key: 'a' });
    expect(press).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  test('a saved sound-off setting keeps presses silent', async () => {
    disk.set('sound', false);
    await initButtonSounds();
    const button = renderButton();
    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(press).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();
  });

  test('setButtonSoundsEnabled gates presses and the menu selection sound', async () => {
    disk.set('sound', false);
    await initButtonSounds();
    const button = renderButton();
    fireEvent.pointerDown(button);
    playMenuSelectSound();
    expect(press).not.toHaveBeenCalled();
    expect(release).not.toHaveBeenCalled();

    setButtonSoundsEnabled(true);
    fireEvent.pointerDown(button);
    playMenuSelectSound();
    expect(press).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledWith('hi75-soft', expect.objectContaining({ volume: 0.2 }));
  });

  test('a sound failure never reaches the app or blocks the click', async () => {
    await initButtonSounds();
    press.mockImplementationOnce(() => {
      throw new Error('audio unavailable');
    });
    const onError = vi.fn();
    window.addEventListener('error', onError);
    const onClick = vi.fn();
    const button = renderButton();
    button.addEventListener('click', onClick);
    fireEvent.pointerDown(button);
    fireEvent.click(button);
    window.removeEventListener('error', onError);
    expect(press).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledOnce();
  });
});
