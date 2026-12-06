// @ts-check
import { adapter as svelte } from '@wuchale/svelte';
import { defineConfig } from 'wuchale';

export default defineConfig({
  locales: ['en', 'es'],
  adapters: {
    main: svelte({
      loader: 'svelte',
      files: ['src/App.svelte', 'src/screens/Settings.svelte'],
    }),
  },
});
