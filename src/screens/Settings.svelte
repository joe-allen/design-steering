<script>
  import { Button, Switch, ToggleGroup } from '$lib/components';
  import { detectNode } from '$lib/api.js';
  import { setButtonSoundsEnabled } from '$lib/button-sounds.js';
  import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '$lib/settings.js';
  import { interfaceLanguage, selectLanguage } from '$lib/locale.svelte.js';

  // Language names stay in their own language regardless of the active catalog.
  const LANGUAGE_NAMES = { es: /* @wc-ignore */ 'Español', en: /* @wc-ignore */ 'English' };

  let settings = $state({ ...DEFAULT_SETTINGS });
  // The last loaded or saved values, so Save is only enabled when something differs.
  let saved = $state.raw({ ...DEFAULT_SETTINGS });
  const dirty = $derived(Object.keys(DEFAULT_SETTINGS).some((key) => settings[key] !== saved[key]));
  let loaded = $state(false);
  let status = $state(null);
  let nodeStatus = $state(null);
  let languageStatus = $state(null);

  async function changeLanguage(code) {
    // A single toggle group deselects when the active item is pressed again; keep the current language.
    if (!code || code === interfaceLanguage.current) return;
    const result = await selectLanguage(code);
    if (result === 'load-failed') {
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
      saved = { ...value };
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
      saved = snapshot;
      setButtonSoundsEnabled(snapshot.sound);
      status = { ok: true, saved: true, text: 'Settings saved.' };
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
  <div class="toolbar">
    <div class="toolbar__start">
      <h1 class="toolbar__title">Settings</h1>
    </div>
    <div class="toolbar__end flex items-center">
      {#if status && !(status.saved && dirty)}
        <span class="note" class:error={!status.ok} role="status">{status.text}</span>
      {/if}
      <Button type="submit" form="settings-form" disabled={!dirty}>Save</Button>
    </div>
  </div>
  <div class="scroll">
    <div class="language">
      <span id="interface-language">Interface language</span>
      <ToggleGroup.Root
        type="single"
        variant="outline"
        aria-labelledby="interface-language"
        bind:value={() => interfaceLanguage.current, changeLanguage}
      >
        {#each Object.entries(LANGUAGE_NAMES) as [code, name] (code)}
          <ToggleGroup.Item class="hover:bg-background" value={code} lang={code}>{name}</ToggleGroup.Item>
        {/each}
      </ToggleGroup.Root>
      {#if languageStatus}
        <span class="note" class:error={!languageStatus.ok} role="status">{languageStatus.text}</span>
      {/if}
    </div>

    {#if loaded}
      <form id="settings-form" onsubmit={(event) => (event.preventDefault(), save())}>
        <label>
          <span>Figma Personal Access Token</span>
          <span class="row">
            <input
              type="password"
              autocomplete="off"
              bind:value={settings.token}
              placeholder="figd_abcdefghijklmopqrstuvwxyz-12345"
            />
            <Button class="h-auto" onclick={clearToken} disabled={!settings.token}>Clear token</Button>
          </span>
        </label>

        <label class="toggle">
          <span>Include frame images</span>
          <Switch bind:checked={settings.images} />
        </label>

        <label class="toggle">
          <span>Show comment author</span>
          <Switch bind:checked={settings.user} />
        </label>

        <label class="toggle">
          <span>Play button sounds</span>
          <Switch bind:checked={settings.sound} />
        </label>

        <label class="toggle">
          <span>Show comment link</span>
          <Switch bind:checked={settings.links} />
        </label>

        <label>
          <span>Node path (optional)</span>
          <span class="row">
            <input type="text" bind:value={settings.nodePath} placeholder="Detected automatically when empty" />
            <Button class="h-auto" onclick={detect}>Detect</Button>
          </span>
          {#if nodeStatus}
            <span class="note" class:error={!nodeStatus.ok} role="status">{nodeStatus.text}</span>
          {/if}
        </label>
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
    gap: 3rem;
    max-inline-size: 100%;
  }

  label,
  .language {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
  }

  .language {
    flex-direction: row;
    justify-content: space-between;
    max-inline-size: 100%;
    margin-block-end: 24px;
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

  .note {
    font-size: 13px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }

  .e-settings__footer {
    position: sticky;
    inset-block-end: 0;
    margin-block-start: 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 32px;
    background: var(--muted);
  }
</style>
