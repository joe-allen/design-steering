<script>
  import { open } from '@tauri-apps/plugin-dialog';
  import { createDesignMd, listStarters, readProject, saveProject, useStarter } from '../lib/api.js';
  import { buildDesignMd } from '../lib/design-template.js';
  import {
    addProject,
    linkKey,
    listProjects,
    normalizePath,
    projectName,
    setDraft,
    setLinks,
  } from '../lib/projects.js';
  import { loadSettings } from '../lib/settings.js';
  import LinkPages from './LinkPages.svelte';

  let { onopen, oncancel } = $props();

  // folder → (design → scratch | starter) → link
  let step = $state('folder');
  let path = $state('');
  let existing = $state({ links: [], digest: null });
  let error = $state(null);
  let busy = $state(false);

  let answers = $state({
    name: '',
    primary: '#1D6A99',
    secondary: '',
    tertiary: '',
    neutral: '',
    headingFont: '',
    bodyFont: '',
  });
  let fieldErrors = $state({});

  let starters = $state([]);
  let startersLoaded = $state(false);
  let starterError = $state(null);

  const nodePath = async () => {
    try {
      return (await loadSettings()).nodePath;
    } catch {
      return '';
    }
  };

  async function chooseFolder() {
    error = null;
    let chosen;
    try {
      chosen = await open({ directory: true });
    } catch (reason) {
      error = `Could not open the folder chooser: ${reason}`;
      return;
    }
    if (!chosen || Array.isArray(chosen)) return;
    path = normalizePath(chosen);
    try {
      if ((await listProjects()).some((project) => project.path === path)) {
        onopen(path);
        return;
      }
      const state = await readProject(path);
      if (state.missing) {
        error = 'That folder could not be found.';
        return;
      }
      existing = { links: state.links, digest: state.manifestDigest };
      if (state.manifestError) {
        error = `${state.manifestError} The project can still be created, but Save will not overwrite that file.`;
      }
      step = state.hasDesign ? 'link' : 'design';
    } catch (reason) {
      error = String(reason);
    }
  }

  function startScratch() {
    fieldErrors = {};
    step = 'scratch';
  }

  async function createScratch(event) {
    event.preventDefault();
    const built = buildDesignMd($state.snapshot(answers));
    if (!built.ok) {
      fieldErrors = built.errors;
      return;
    }
    fieldErrors = {};
    busy = true;
    error = null;
    try {
      await createDesignMd(path, built.content);
      step = 'link';
    } catch (reason) {
      error = String(reason);
    } finally {
      busy = false;
    }
  }

  async function chooseStarter() {
    step = 'starter';
    starterError = null;
    if (startersLoaded) return;
    try {
      starters = await listStarters(await nodePath());
      startersLoaded = true;
    } catch (reason) {
      starterError = `The list of starters could not be read: ${reason}`;
    }
  }

  async function pickStarter(id) {
    busy = true;
    starterError = null;
    try {
      await useStarter(path, id, await nodePath());
      step = 'link';
    } catch (reason) {
      starterError = `The starter could not be downloaded or used: ${reason}`;
    } finally {
      busy = false;
    }
  }

  // The folder's own links are kept, so a project cloned with a manifest is not unlinked by saving.
  async function create(chosen) {
    busy = true;
    error = null;
    try {
      const known = existing.links.map(({ pageUrl, runName, title }) => ({ pageUrl, runName, title }));
      const knownKeys = new Set(known.map(linkKey));
      const links = [...known, ...chosen.filter((link) => !knownKeys.has(linkKey(link)))];
      await addProject(path);
      if (chosen.length === 0) {
        await setLinks(path, known, existing.digest);
      } else {
        await setDraft(path, links);
        const result = await saveProject(path, links);
        await setLinks(path, result.links, result.manifestDigest);
      }
      onopen(path);
    } catch (reason) {
      error = String(reason);
      busy = false;
    }
  }
</script>

<section class="new-project">
  <h1>New project</h1>

  {#if error}<p class="note error" role="alert">{error}</p>{/if}

  {#if step === 'folder'}
    <p>Choose the folder for the project. It will be named after the folder.</p>
    <div class="actions">
      <button type="button" class="action" onclick={chooseFolder}>Choose folder</button>
      <button type="button" class="action" onclick={oncancel}>Cancel</button>
    </div>
  {:else if step === 'design'}
    <p><strong>{projectName(path)}</strong> has no DESIGN.md. Nothing is written until you finish one of these.</p>
    <div class="actions">
      <button type="button" class="action" onclick={startScratch}>Start from scratch</button>
      <button type="button" class="action" onclick={chooseStarter}>Use a starter</button>
      <button type="button" class="action" onclick={oncancel}>Cancel</button>
    </div>
  {:else if step === 'scratch'}
    <form onsubmit={createScratch} novalidate>
      <label>
        <span>Design name</span>
        <input
          type="text"
          autocapitalize="none"
          autocorrect="off"
          autocomplete="off"
          spellcheck="false"
          bind:value={answers.name}
        />
        {#if fieldErrors.name}<span class="note error" role="alert">{fieldErrors.name}</span>{/if}
      </label>
      {#each [['primary', 'Primary color'], ['secondary', 'Secondary color (optional)'], ['tertiary', 'Tertiary color (optional)'], ['neutral', 'Neutral color (optional)']] as [key, label] (key)}
        <label>
          <span>{label}</span>
          <span class="row">
            <input
              type="color"
              aria-label={`${label} picker`}
              value={answers[key] || '#000000'}
              oninput={(event) => (answers[key] = event.currentTarget.value)}
            />
            <input type="text" aria-label={label} bind:value={answers[key]} placeholder="#1A2B3C" />
          </span>
          {#if fieldErrors[key]}<span class="note error" role="alert">{fieldErrors[key]}</span>{/if}
        </label>
      {/each}
      <label>
        <span>Heading font</span>
        <input type="text" bind:value={answers.headingFont} placeholder="Avenir Next" />
      </label>
      <label>
        <span>Body font</span>
        <input type="text" bind:value={answers.bodyFont} placeholder="Avenir Next" />
      </label>
      <div class="actions">
        <button type="submit" class="action" disabled={busy}>Create DESIGN.md</button>
        <button type="button" class="action" onclick={() => (step = 'design')}>Back</button>
        <button type="button" class="action" onclick={oncancel}>Cancel</button>
      </div>
    </form>
  {:else if step === 'starter'}
    {#if starterError}
      <p class="note error" role="alert">{starterError}</p>
    {/if}
    {#if startersLoaded}
      <ul>
        {#each starters as starter (starter.id)}
          <li>
            <span class="title">{starter.label}</span>
            <span class="muted">{starter.source} · {starter.license}</span>
            <button type="button" class="action" disabled={busy} onclick={() => pickStarter(starter.id)}>
              {starterError ? 'Retry' : 'Use'}
            </button>
          </li>
        {/each}
      </ul>
    {:else if !starterError}
      <p class="note">Loading starters…</p>
    {:else}
      <button type="button" class="action" onclick={chooseStarter}>Retry</button>
    {/if}
    <div class="actions">
      <button type="button" class="action" onclick={startScratch}>Start from scratch</button>
      <button type="button" class="action" onclick={() => (step = 'design')}>Back</button>
      <button type="button" class="action" onclick={oncancel}>Cancel</button>
    </div>
  {:else}
    <p>Link critiques to <strong>{projectName(path)}</strong>, or create the project without any.</p>
    <LinkPages linked={existing.links} confirmLabel="Create project" onconfirm={create} {oncancel} />
  {/if}
</section>

<style>
  .new-project {
    max-inline-size: 560px;
  }

  form {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
  }

  input[type='text'] {
    flex: 1;
    padding-block: 0;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font-size: 14px;
  }

  input[type='color'] {
    inline-size: 48px;
    block-size: 48px;
    padding: 0;
    border: 0;
    background: none;
  }

  .row,
  .actions {
    display: flex;
    gap: 8px;
  }

  .actions {
    margin-block-start: 16px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: var(--radius);
    background: var(--card);
    font-size: 14px;
  }

  .title {
    flex: 1;
  }

  .note {
    font-size: 14px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }
</style>
