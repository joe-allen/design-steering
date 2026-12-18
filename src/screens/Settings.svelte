<script>
  import { Button } from '$lib/components';
  import { detectNode } from '../lib/api.js';
  import { setButtonSoundsEnabled } from '../lib/button-sounds.js';
  import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../lib/settings.js';
  import { interfaceLanguage, selectLanguage } from '../lib/locale.svelte.js';

  // Language names stay in their own language regardless of the active catalog.
  const LANGUAGE_NAMES = { en: /* @wc-ignore */ 'English', es: /* @wc-ignore */ 'Español' };

  let settings = $state({ ...DEFAULT_SETTINGS });
  let loaded = $state(false);
  let status = $state(null);
  let nodeStatus = $state(null);
  let languageStatus = $state(null);

  async function changeLanguage(event) {
    const select = event.currentTarget;
    const result = await selectLanguage(select.value);
    if (result === 'load-failed') {
      select.value = interfaceLanguage.current;
      languageStatus = { ok: false, text: 'Could not load that language. The interface language was not changed.' };
    } else if (result === 'save-failed') {
      languageStatus = { ok: false, text: 'Language changed, but the selection could not be saved.' };
    } else {
      languageStatus = null;
    }
  }

  loadSettings().then(
    (value) => {
      settings = value;
      loaded = true;
    },
    (error) => {
      status = { ok: false, text: `Could not read settings: ${error}` };
      loaded = true;
    },
  );

  async function save() {
    try {
      const snapshot = $state.snapshot(settings);
      await saveSettings(snapshot);
      setButtonSoundsEnabled(snapshot.sound);
      status = { ok: true, text: 'Settings saved.' };
    } catch (error) {
      status = { ok: false, text: `Could not save settings: ${error}` };
    }
  }

  function clearToken() {
    settings.token = '';
    status = {
      ok: true,
      text: 'Token cleared. Save to remove it from the settings file.',
    };
  }

  async function detect() {
    try {
      const { path, version } = await detectNode(settings.nodePath);
      nodeStatus = { ok: true, text: `Found Node ${version} at ${path}` };
    } catch (error) {
      nodeStatus = { ok: false, text: String(error) };
    }
  }
</script>

<section class="screen">
  <div class="scroll">
    <h1>Settings</h1>

    <label class="language">
      <span>Interface language</span>
      <select value={interfaceLanguage.current} onchange={changeLanguage}>
        {#each Object.entries(LANGUAGE_NAMES) as [code, name] (code)}
          <option value={code} lang={code}>{name}</option>
        {/each}
      </select>
      {#if languageStatus}
        <span class="note" class:error={!languageStatus.ok} role="status">{languageStatus.text}</span>
      {/if}
    </label>

    {#if loaded}
      <form onsubmit={(event) => (event.preventDefault(), save())}>
        <label>
          <span>Figma Personal Access Token</span>
          <span class="row">
            <input
              type="password"
              autocomplete="off"
              bind:value={settings.token}
              placeholder="figd_abcdefghijklmopqrstuvwxyz-12345"
            />
            <Button onclick={clearToken} disabled={!settings.token}>Clear token</Button>
          </span>
        </label>

        <label class="toggle">
          <span>Include frame images</span>
          <input type="checkbox" role="switch" bind:checked={settings.images} />
        </label>

        <label class="toggle">
          <span>Show comment author</span>
          <input type="checkbox" role="switch" bind:checked={settings.user} />
        </label>

        <label class="toggle">
          <span>Play button sounds</span>
          <input type="checkbox" role="switch" bind:checked={settings.sound} />
        </label>

        <label class="toggle">
          <span>Show comment link</span>
          <input type="checkbox" role="switch" bind:checked={settings.links} />
        </label>

        <label>
          <span>Node path (optional)</span>
          <span class="row">
            <input type="text" bind:value={settings.nodePath} placeholder="Detected automatically when empty" />
            <Button onclick={detect}>Detect</Button>
          </span>
          {#if nodeStatus}
            <span class="note" class:error={!nodeStatus.ok} role="status">{nodeStatus.text}</span>
          {/if}
        </label>

        <div class="footer">
          <Button type="submit">Save</Button>
          {#if status}
            <span class="note" class:error={!status.ok} role="status">{status.text}</span>
          {/if}
        </div>
      </form>
    {/if}
  </div>
  <div class="e-settings__footer muted text-sm">
    <div class="e-settings__footer-start">
      <p>Logo credit: <a target="_blank" href="https://thenounproject.com/creator/zalhanilll/">@zalhanilll</a></p>
      <p>Button sounds by <a target="_blank" href="https://github.com/joshwcomeau/button-sounds">Josh Comeau</a></p>
    </div>
    <!-- @wc-ignore -->
    <div class="e-settings__footer-end">v{__APP_VERSION__}</div>
  </div>
</section>

<style>
  form {
    display: flex;
    flex-direction: column;
    gap: 24px;
    max-inline-size: 560px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
  }

  .language {
    max-inline-size: 560px;
    margin-block-end: 24px;
  }

  select {
    align-self: flex-start;
    padding-block: 6px;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font-size: 14px;
  }

  input[type='text'],
  input[type='password'] {
    flex: 1;
    padding-block: 0;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font-size: 14px;
  }

  .row {
    display: flex;
    gap: 12px;
    align-items: stretch;
  }

  .toggle {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .toggle input {
    inline-size: 20px;
    block-size: 20px;
  }

  .note {
    font-size: 13px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }

  .e-settings__footer {
    margin-block-start: 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
</style>
