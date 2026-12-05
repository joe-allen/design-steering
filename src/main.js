import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { load, setPath } from 'button-sounds';

setPath(`${import.meta.env.BASE_URL}sounds/`);
load('hi75-soft');

mount(App, { target: document.getElementById('app') });
