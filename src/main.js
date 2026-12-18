import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { initButtonSounds } from './lib/button-sounds.js';
import { initLanguage } from './lib/locale.svelte.js';

initButtonSounds();

initLanguage().finally(() => mount(App, { target: document.getElementById('app') }));
