import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { load, setPath } from 'button-sounds';
import { initLanguage } from './lib/locale.svelte.js';

setPath(`${import.meta.env.BASE_URL}sounds/`);
load('hi75-soft');

initLanguage().finally(() => mount(App, { target: document.getElementById('app') }));
