<script>
  import { open } from '@tauri-apps/plugin-dialog';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import { wireUp, release } from 'button-sounds';

  import {
    lintDesign,
    listPages,
    openProjectItem,
    readProject,
    replaceCopy,
    saveProject,
    saveProjectAs,
  } from '../lib/api.js';
  import { formatDate } from '../lib/history.js';
  import {
    draftChanged,
    isUnsaved,
    linkKey,
    listProjects,
    normalizePath,
    projectName,
    removeProject,
    replacePath,
    savedLinks,
    setDraft,
    setLinks,
    setSaved,
    touchProject,
  } from '../lib/projects.js';
  import { loadSettings } from '../lib/settings.js';
  import { openRun, pullLinkedPage, refreshNavigation, session } from '../lib/session.svelte.js';
  import LinkPages from './LinkPages.svelte';

  // Grab a reference to the element you want to add sounds to:
  function buttonSound(button) {
    wireUp(
      button,
      'hi75-soft',
      // Optionally provide custom parameters:
      {
        volume: 0.2,
        pitchVariation: 0.2,
        lofi: true,
        lofiOptions: {
          bits: 4,
          downsample: 0.925,
        },
      },
    );
  }

  function linkSound() {
    release('hi75-soft', {
      volume: 0.2,
      pitchVariation: 0.2,
      lofi: true,
      lofiOptions: {
        bits: 4,
        downsample: 0.925,
      },
    });
  }

  import { ButtonGroup, Button, DropdownMenu } from '$lib/components';
  import { MoreHorizontal, ArrowDownToLine } from '$lib/icons';

  let { path, onmoved, onremoved } = $props();
  let label = $state('markdown');

  let project = $state(null);
  let info = $state(null);
  let pages = $state([]);
  let lint = $state(null);
  let outcomes = $state(null);
  let error = $state(null);
  let busy = $state(false);
  let linking = $state(false);
  // What the user is being asked about: a link to replace, a Save As choice, or a manifest conflict.
  let confirmingReplace = $state(null);
  let saveAsChoice = $state(null);
  let conflict = $state(null);

  let loadVersion = 0;
  let lintVersion = 0;

  const draft = $derived(project?.draft ?? []);
  const unsaved = $derived(project ? isUnsaved(project, info?.links ?? []) : false);
  const pullBlocked = $derived(session.running || session.queueBusy || Boolean(session.pendingCandidate));
  const name = $derived(projectName(path));

  const stateFor = (link) => info?.links.find((item) => linkKey(item) === linkKey(link));
  const pageFor = (link) => pages.find((item) => linkKey(item) === linkKey(link));
  const sameKeys = (a, b) =>
    a.length === b.length && a.every((link) => b.some((other) => linkKey(other) === linkKey(link)));

  async function refresh() {
    const version = ++loadVersion;
    try {
      const found = (await listProjects()).find((item) => item.path === path);
      const next = await readProject(path);
      const known = await listPages().catch(() => []);
      if (version !== loadVersion) return;
      project = found ?? null;
      info = next;
      pages = known;
      if (found && !next.missing && !next.manifestError) await reconcile(found, next);
    } catch (reason) {
      if (version === loadVersion) error = String(reason);
    }
  }

  // The folder's manifest is the source of truth for saved links.
  async function reconcile(found, next) {
    if (!next.manifestDigest || next.manifestDigest === found.saved?.manifestDigest) return;
    if (sameKeys(next.links, savedLinks(found))) {
      // Only digests moved: an update after a run, or a replaced copy.
      await setSaved(path, next.links, next.manifestDigest);
    } else if (!draftChanged(found)) {
      await setLinks(path, next.links, next.manifestDigest);
    } else {
      conflict = { links: next.links, digest: next.manifestDigest };
      return;
    }
    project = (await listProjects()).find((item) => item.path === path) ?? found;
  }

  async function resolveConflict(useFolder) {
    const { links, digest } = conflict;
    conflict = null;
    if (useFolder) await setLinks(path, links, digest);
    else await setSaved(path, links, digest);
    await refresh();
  }

  async function runLint() {
    const version = ++lintVersion;
    let result;
    try {
      const { nodePath } = await loadSettings();
      result = await lintDesign(path, nodePath);
    } catch (reason) {
      result = { kind: 'couldNotCheck', message: String(reason) };
    }
    if (version === lintVersion) lint = result;
  }

  const reload = () => Promise.all([refresh(), runLint()]);
  reload();

  // Re-check when the window regains focus, in case files were edited elsewhere.
  $effect(() => {
    let unlisten;
    let timer;
    let disposed = false;
    try {
      getCurrentWindow()
        .onFocusChanged(({ payload }) => {
          if (!payload) return;
          clearTimeout(timer);
          timer = setTimeout(reload, 500);
        })
        .then(
          (stop) => (disposed ? stop() : (unlisten = stop)),
          () => {},
        );
    } catch {
      // Outside the desktop app there is no window to watch.
    }
    return () => {
      disposed = true;
      clearTimeout(timer);
      unlisten?.();
    };
  });

  async function guarded(action) {
    busy = true;
    error = null;
    try {
      await action();
    } catch (reason) {
      error = String(reason);
    } finally {
      busy = false;
    }
  }

  const openItem = (item) => openProjectItem(path, item).catch((reason) => (error = String(reason)));

  async function addLinks(links) {
    linking = false;
    await setDraft(path, [...draft, ...links]);
    await refresh();
  }

  async function unlink(link) {
    await setDraft(
      path,
      draft.filter((item) => linkKey(item) !== linkKey(link)),
    );
    await refresh();
  }

  const save = () =>
    guarded(async () => {
      outcomes = null;
      const result = await saveProject(path, $state.snapshot(draft));
      await setLinks(path, result.links, result.manifestDigest);
      await touchProject(path);
      refreshNavigation();
      outcomes = result.outcomes;
      await reload();
    });

  async function replaceWithLatest() {
    const link = confirmingReplace;
    confirmingReplace = null;
    await guarded(async () => {
      const outcome = await replaceCopy(path, { pageUrl: link.pageUrl, runName: link.runName, title: link.title });
      outcomes = [outcome];
      await refresh();
    });
  }

  async function chooseSaveAs() {
    error = null;
    let chosen;
    try {
      chosen = await open({ directory: true });
    } catch (reason) {
      error = `Could not open the folder chooser: ${reason}`;
      return;
    }
    if (!chosen || Array.isArray(chosen)) return;
    const to = normalizePath(chosen);
    if (to === path) {
      error = 'Choose a different folder.';
      return;
    }
    await guarded(async () => {
      const check = await saveProjectAs(path, to, $state.snapshot(draft), 'check');
      if (check.conflicts.length > 0) saveAsChoice = { to, conflicts: check.conflicts };
      else await finishSaveAs(to, 'keep');
    });
  }

  async function finishSaveAs(to, mode) {
    saveAsChoice = null;
    await guarded(async () => {
      const result = await saveProjectAs(path, to, $state.snapshot(draft), mode);
      await replacePath(path, to);
      await setLinks(to, result.links, result.manifestDigest);
      await touchProject(to);
      onmoved(to, result.outcomes);
    });
  }

  async function remove() {
    await removeProject(path);
    onremoved();
  }

  const linkStatus = (link) => {
    const item = stateFor(link);
    if (!item) return 'Not saved yet';
    if (item.error) return item.error;
    if (!item.copyExists) return 'Copy missing. Save to write it again.';
    if (!item.unchanged) return 'Copy changed in the folder';
    if (!item.hasRun) return 'No run of this page in the app';
    if (item.newerRun) return 'Newer run not saved yet';
    return 'Up to date';
  };

  const outcomeText = {
    copied: 'copied',
    replaced: 'updated to the newest run',
    current: 'already up to date',
    changed: 'not updated because its copy was changed',
    'no-run': 'has no run in the app; pull the page from Figma',
    error: 'could not be saved',
  };
  const outcomeTitle = (outcome) => {
    const link = draft.find((item) => linkKey(item) === linkKey(outcome));
    return link?.title || link?.runName || outcome.runName || 'Page';
  };
  const severityLabel = { error: 'Error', warning: 'Warning', info: 'Note' };
</script>

<section class="project">
  <!-- <button type="button" class="action back" onclick={onback}>All projects</button> -->

  <div class="e-project__title-action">
    <div>
      <ButtonGroup.Root>
        <Button {@attach buttonSound}><span class="sr-only">Download</span><ArrowDownToLine color="#fff" /></Button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger>
            {#snippet child({ props })}
              <Button
                {@attach buttonSound}
                {...props}
                class="pointer-events-auto"
                size="icon"
                aria-label="More Options"
              >
                <MoreHorizontal />
              </Button>
            {/snippet}
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end" class="w-1/4 min-w-32">
            <DropdownMenu.RadioGroup bind:value={label}>
              <DropdownMenu.RadioItem onclick={linkSound} value="markdown">Markdown</DropdownMenu.RadioItem>
              <DropdownMenu.RadioItem onclick={linkSound} value="pdf">PDF</DropdownMenu.RadioItem>
            </DropdownMenu.RadioGroup>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </ButtonGroup.Root>
      <h1>{name}</h1>
      <p class="path text-muted">{path}</p>
    </div>
    {#if unsaved}<span class="tag">Unsaved changes</span>{/if}
    <span class="split">
      <button type="button" class="action" disabled={busy || info?.missing} onclick={save}>Save</button>
      <button type="button" class="action" disabled={busy} onclick={chooseSaveAs}>Save As…</button>
    </span>
  </div>
  <div class="head-actions"></div>

  {#if error}<p class="note error" role="alert">{error}</p>{/if}

  {#if saveAsChoice}
    <div class="confirm" role="alertdialog" aria-label="Files already in the folder">
      <p>The chosen folder already has: {saveAsChoice.conflicts.join(', ')}.</p>
      <div class="confirm__actions">
        <button type="button" class="danger" onclick={() => finishSaveAs(saveAsChoice.to, 'replace')}>Replace</button>
        <button type="button" onclick={() => finishSaveAs(saveAsChoice.to, 'keep')}>
          Keep the files already there
        </button>
        <button type="button" onclick={() => (saveAsChoice = null)}>Cancel</button>
      </div>
    </div>
  {/if}

  {#if conflict}
    <div class="confirm" role="alertdialog" aria-label="Project file changed">
      <p>design-steering.json was changed outside the app. Keep the links from the folder or your unsaved links?</p>
      <div class="confirm__actions">
        <button type="button" onclick={() => resolveConflict(true)}>Use the folder's links</button>
        <button type="button" onclick={() => resolveConflict(false)}>Keep my unsaved links</button>
      </div>
    </div>
  {/if}

  {#if info?.missing}
    <p class="note error" role="alert">The project folder was not found. It may have been moved or deleted.</p>
    {#if savedLinks(project ?? {}).length > 0}
      <h2>Last known critiques</h2>
      <ul>
        {#each savedLinks(project) as link (linkKey(link))}
          <li><span class="title">{link.title || link.runName || 'Untitled page'}</span></li>
        {/each}
      </ul>
    {/if}
    <div class="actions">
      <button type="button" class="action" onclick={remove}>Remove from list</button>
    </div>
  {:else if info}
    {#if info.manifestError}
      <p class="note error" role="alert">{info.manifestError} Save will not overwrite it.</p>
    {/if}

    {#if outcomes}
      <ul class="outcomes" aria-label="Save results">
        {#each outcomes as outcome (linkKey(outcome))}
          <li>
            {outcomeTitle(outcome)}: {outcomeText[outcome.status]}{outcome.message ? ` (${outcome.message})` : ''}
          </li>
        {/each}
      </ul>
    {/if}

    <h2>Files</h2>
    <ul>
      {#each info.files as file (file)}
        <li>
          <span class="title">{file}</span>
          <button type="button" class="action" aria-label={`Open ${file}`} onclick={() => openItem(file)}>Open</button>
        </li>
      {/each}
      <li>
        <span class="title muted">Project folder</span>
        <button type="button" class="action" aria-label="Open project folder" onclick={() => openItem('')}>Open</button>
      </li>
    </ul>

    <h2>DESIGN.md check</h2>
    <div class="lint" aria-label="DESIGN.md check">
      {#if !lint}
        <p class="note">Checking…</p>
      {:else if lint.kind === 'findings'}
        <p>{lint.summary.errors} errors, {lint.summary.warnings} warnings, {lint.summary.infos} notes</p>
        <ul>
          {#each lint.findings as finding, index (index)}
            <li class="finding">
              <span class="tag">{severityLabel[finding.severity] ?? finding.severity}</span>
              {#if finding.path}<code>{finding.path}</code>{/if}
              <span>{finding.message}</span>
            </li>
          {/each}
        </ul>
      {:else if lint.kind === 'missing'}
        <p class="note">DESIGN.md is missing.</p>
      {:else}
        <p class="note error">{lint.message}</p>
      {/if}
      <div class="actions"><button type="button" class="action" onclick={runLint}>Check again</button></div>
    </div>

    <h2>Critiques</h2>
    {#if draft.length === 0}
      <p class="note">No critiques are linked yet.</p>
    {:else}
      <ul>
        {#each draft as link (linkKey(link))}
          {@const item = stateFor(link)}
          {@const page = pageFor(link)}
          {@const label = link.title || link.runName || 'Untitled page'}
          <li class="critique">
            <div class="title">
              <strong>{label}</strong>
              {#if page}<span class="muted">{formatDate(page.modifiedMs)}</span>{/if}
              {#if page?.partial}<span class="tag">Partial export</span>{/if}
              <div class="note">{linkStatus(link)}</div>
            </div>
            <div class="row">
              <button
                type="button"
                class="action"
                aria-label={`Open ${label}`}
                disabled={!page}
                onclick={() => openRun(page.newestRunId)}
              >
                Open
              </button>
              <button
                type="button"
                class="action"
                aria-label={`Pull ${label} from Figma`}
                disabled={pullBlocked}
                onclick={() => pullLinkedPage(link)}
              >
                Pull from Figma
              </button>
              {#if item?.copyExists && !item.unchanged && item.hasRun}
                <button
                  type="button"
                  class="action"
                  aria-label={`Replace ${label} with latest`}
                  onclick={() => (confirmingReplace = link)}
                >
                  Replace with latest
                </button>
              {/if}
              <button type="button" class="action" aria-label={`Unlink ${label}`} onclick={() => unlink(link)}>
                Unlink
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}

    {#if confirmingReplace}
      <div class="confirm" role="alertdialog" aria-label="Confirm replace">
        <p>
          Replace the copy of “{confirmingReplace.title || confirmingReplace.runName}” with the newest run? Changes made
          in the folder will be lost.
        </p>
        <div class="confirm__actions">
          <button type="button" class="danger" onclick={replaceWithLatest}>Replace</button>
          <button type="button" onclick={() => (confirmingReplace = null)}>Cancel</button>
        </div>
      </div>
    {/if}

    {#if linking}
      <LinkPages linked={draft} onconfirm={addLinks} oncancel={() => (linking = false)} />
    {:else}
      <div class="actions">
        <button type="button" class="action" onclick={() => (linking = true)}>Link critiques</button>
      </div>
    {/if}
  {/if}
</section>

<style>
  .project {
    max-inline-size: 720px;
  }

  .e-project__title-action {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-block-end: 16px;
  }

  h1 {
    margin-block-end: 4px;
  }

  h2 {
    margin-block: 24px 8px;
    font-size: 13px;
    text-transform: uppercase;
  }

  .path {
    color: var(--muted-foreground);
    margin: 0;
    font-size: 13px;
    word-break: break-all;
  }

  .head-actions,
  .split,
  .row,
  .actions,
  .confirm__actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row {
    flex-wrap: wrap;
    justify-content: flex-end;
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

  li.finding {
    align-items: baseline;
    flex-wrap: wrap;
  }

  .title {
    flex: 1;
  }

  .tag {
    padding: 3px 6px;
    border-radius: var(--radius);
    background: var(--surface-item);
    font-size: 11px;
    font-weight: 700;
  }

  .note {
    font-size: 14px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }

  .confirm {
    margin-block: 16px;
    padding-block: 12px;
    padding-inline: 16px;
    border-radius: var(--radius);
    background: var(--card);
  }

  .confirm p {
    margin-block: 0 12px;
    font-size: 14px;
  }

  .confirm button {
    padding-block: 8px;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface-item);
    color: var(--foreground);
    font: inherit;
    font-size: 12px;
    font-weight: 700;
    min-block-size: 0;
    cursor: pointer;
  }

  .confirm .danger {
    background: var(--danger);
    color: #fff;
  }
</style>
