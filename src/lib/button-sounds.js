import { load, press, release, setPath } from 'button-sounds';
import { loadSettings } from './settings.js';

const SOUND = 'hi75-soft';
const SOUND_OPTIONS = { volume: 0.2, lofi: true, lofiOptions: { bits: 4, downsample: 0.925 } };

let enabled = false;

function safely(play) {
  try {
    play();
  } catch {
    // A failed sound must never interrupt the action the button performs.
  }
}

function buttonFrom(target) {
  const button = target instanceof Element ? target.closest('button') : null;
  return button && !button.disabled ? button : null;
}

// Each press and release lands up to 20% higher or lower in pitch.
function buttonOptions() {
  return { ...SOUND_OPTIONS, playbackRate: 0.8 + Math.random() * 0.4 };
}

function onPointerDown(event) {
  if (enabled && buttonFrom(event.target)) safely(() => press(SOUND, buttonOptions()));
}

function onPointerUp(event) {
  if (enabled && buttonFrom(event.target)) safely(() => release(SOUND, buttonOptions()));
}

function onKeyDown(event) {
  const activates = event.key === 'Enter' || event.key === ' ';
  if (enabled && activates && !event.repeat && buttonFrom(event.target)) {
    safely(() => press(SOUND, buttonOptions()));
  }
}

export function setButtonSoundsEnabled(on) {
  enabled = Boolean(on);
}

export function playMenuSelectSound() {
  if (enabled) safely(() => release(SOUND, SOUND_OPTIONS));
}

export async function initButtonSounds() {
  safely(() => setPath(`${import.meta.env.BASE_URL}sounds/`));
  safely(() => load(SOUND));
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointerup', onPointerUp, true);
  document.addEventListener('keydown', onKeyDown, true);
  try {
    setButtonSoundsEnabled((await loadSettings()).sound);
  } catch {
    // Without a readable setting, stay silent rather than guess.
  }
}
