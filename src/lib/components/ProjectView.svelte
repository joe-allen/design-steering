<script>
  import { open } from '@tauri-apps/plugin-dialog';
  import { getCurrentWindow } from '@tauri-apps/api/window';
  import { Button, ConfirmDialog, LinkPages, SyncLabel, SyncReplaceDialog } from '$lib/components';

  import {
    lintDesign,
    listPages,
    openProjectItem,
    readProject,
    replaceCopy,
    saveProject,
    saveProjectAs,
  } from '$lib/api.js';
  import { formatDate } from '$lib/history.js';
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
  } from '$lib/projects.js';
  import { loadSettings } from '$lib/settings.js';
  import { cancelSync, confirmSync, openRun, pullLinkedPage, refreshNavigation, session } from '$lib/session.svelte.js';

  let { path, onmoved, onremoved } = $props();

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
  const pullBlocked = $derived(
    busy ||
      session.running ||
      session.queueBusy ||
      session.transitionBusy ||
      Boolean(session.syncPrompt || session.pendingCandidate),
  );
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

  async function syncPage(action) {
    error = null;
    error = (await action()) ?? null;
  }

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
    'no-run': 'has no run in the app; sync the page',
    error: 'could not be saved',
  };
  const outcomeTitle = (outcome) => {
    const link = draft.find((item) => linkKey(item) === linkKey(outcome));
    return link?.title || link?.runName || outcome.runName || 'Page';
  };
  const severityLabel = { error: 'Error', warning: 'Warning', info: 'Note' };
</script>

<div class="toolbar">
  <div class="toolbar__start">
    <h1 class="toolbar__title">{name}</h1>
  </div>
  <div class="toolbar__end">
    {#if unsaved}<span class="tag">Unsaved changes</span>{/if}
    <Button disabled={busy || info?.missing} onclick={save}>Save</Button>
    <Button disabled={busy} onclick={chooseSaveAs}>Save As…</Button>
  </div>
</div>

<section class="project scroll">
  <!-- <button type="button" class="action back" onclick={onback}>All projects</button> -->

  <div class="head-actions"></div>

  {#if error}<p class="note error" role="alert">{error}</p>{/if}

  {#if session.syncPrompt?.fromProject && session.syncPrompt.projectPath === path}
    <SyncReplaceDialog prompt={session.syncPrompt} onreplace={() => syncPage(confirmSync)} oncancel={cancelSync} />
  {/if}

  {#if saveAsChoice}
    <ConfirmDialog title="Files already in the folder" oncancel={() => (saveAsChoice = null)}>
      The chosen folder already has: {saveAsChoice.conflicts.join(', ')}.
      {#snippet actions()}
        <Button variant="ghost" onclick={() => (saveAsChoice = null)}>Cancel</Button>
        <Button onclick={() => finishSaveAs(saveAsChoice.to, 'keep')}>Keep the files already there</Button>
        <Button variant="destructive" onclick={() => finishSaveAs(saveAsChoice.to, 'replace')}>Replace</Button>
      {/snippet}
    </ConfirmDialog>
  {/if}

  {#if conflict}
    <ConfirmDialog title="Project file changed">
      design-steering.json was changed outside the app. Keep the links from the folder or your unsaved links?
      {#snippet actions()}
        <Button onclick={() => resolveConflict(true)}>Use the folder's links</Button>
        <Button onclick={() => resolveConflict(false)}>Keep my unsaved links</Button>
      {/snippet}
    </ConfirmDialog>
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
      <Button onclick={remove}>Remove from list</Button>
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

    <div class="e-project__main-content">
      <div class="e-project__location">
        <h2 class="font-bold">Project</h2>
        <ul>
          <li class="flex w-full justify-between py-0">
            <div class="flex gap-2">
              <span class="title">Location</span>
              <p class="path" title={path}>{path}</p>
            </div>
            <Button variant="secondary" aria-label="Open project folder" onclick={() => openItem('')}>Open</Button>
          </li>
          <li class="flex w-full justify-between py-0">
            <div class="flex gap-2">
              <span class="title">Critiques</span>
              <p class="text-muted">{draft.length}</p>
            </div>
            <Button variant="secondary" disabled={linking} onclick={() => (linking = true)}>Add critique</Button>
          </li>
        </ul>
      </div>
      <div class="e-project__critiques">
        <h2 class="font-bold">Critiques</h2>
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
                  <p>{label}</p>
                  {#if page?.partial}<span class="tag">Partial export</span>{/if}
                  {#if page}<span class="muted">{formatDate(page.modifiedMs)}: </span>{/if}
                  <span class="note">{linkStatus(link)}</span>
                </div>
                <div class="row">
                  <Button disabled={pullBlocked} onclick={() => syncPage(() => pullLinkedPage(link))}>
                    <SyncLabel />
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label={`Open ${label}`}
                    disabled={!page}
                    onclick={() => openRun(page.newestRunId)}
                  >
                    Open
                  </Button>
                  {#if item?.copyExists && !item.unchanged && item.hasRun}
                    <Button
                      variant="secondary"
                      aria-label={`Replace ${label} with latest`}
                      onclick={() => (confirmingReplace = link)}
                    >
                      Replace with latest
                    </Button>
                  {/if}
                  <Button variant="destructive" aria-label={`Unlink ${label}`} onclick={() => unlink(link)}>
                    Remove
                  </Button>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
        {#if confirmingReplace}
          <ConfirmDialog title="Replace copy?" oncancel={() => (confirmingReplace = null)}>
            Replace the copy of “{confirmingReplace.title || confirmingReplace.runName}” with the newest run? Changes
            made in the folder will be lost.
            {#snippet actions()}
              <Button variant="ghost" onclick={() => (confirmingReplace = null)}>Cancel</Button>
              <Button variant="destructive" onclick={replaceWithLatest}>Replace</Button>
            {/snippet}
          </ConfirmDialog>
        {/if}
        {#if linking}
          <LinkPages linked={draft} onconfirm={addLinks} oncancel={() => (linking = false)} />
        {/if}
      </div>
      <div class="e-project__files">
        <div class="e-project__files--files">
          <h2 class="font-bold">Files</h2>
          <ul>
            {#each info.files as file (file)}
              <li>
                <span class="title">{file}</span>
                <div class="actions">
                  <Button variant="ghost" onclick={runLint}>Run audit</Button>
                  <Button variant="secondary" aria-label={`Open ${file}`} onclick={() => openItem(file)}>Open</Button>
                </div>
              </li>
            {/each}
          </ul>
        </div>
        <div class="e-project__files--designmd">
          <h2>Audit of DESIGN.md</h2>
          <div class="lint" aria-label="DESIGN.md check">
            {#if !lint}
              <p class="note">Checking…</p>
            {:else if lint.kind === 'findings'}
              <p class="text-muted">
                {lint.summary.errors} errors, {lint.summary.warnings} warnings, {lint.summary.infos} notes
              </p>
              <ul>
                {#each lint.findings as finding, index (index)}
                  <li class="finding">
                    <div>
                      <p class={`${severityLabel[finding.severity].toLowerCase()}`}>
                        {severityLabel[finding.severity] ?? finding.severity}:
                      </p>
                      {#if finding.path}<code>{finding.path}</code>{/if}
                      <p>{finding.message}</p>
                    </div>
                  </li>
                {/each}
              </ul>
            {:else if lint.kind === 'missing'}
              <p class="note">DESIGN.md is missing.</p>
            {:else}
              <p class="note error">{lint.message}</p>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</section>

<style>
  .project {
    max-inline-size: 100%;
  }

  .e-project__main-content {
    display: flex;
    flex-direction: column;
    gap: 2rem;

    & [class^='e-project__'] {
      background: var(--background);
      padding: 1rem;
      border-radius: var(--radius);
    }
  }

  /* h2 {
    margin-block: 24px 8px;
    font-size: 13px;
    text-transform: uppercase;
  } */

  .path {
    margin: 0;
    overflow: hidden;
    color: var(--muted-foreground);
    font-size: 13px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .toolbar__end .tag {
    align-self: center;
  }

  .head-actions,
  .row,
  .actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .row {
    flex-wrap: wrap;
    justify-content: flex-end;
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
    padding: 12px 0;
    font-size: 14px;
  }

  .e-project__location li {
    padding: 0;

    &:first-of-type {
      padding-block-start: 1rem;
    }
  }

  .title {
    flex: 1;
  }

  .tag {
    padding: 3px 6px 3px 0;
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
</style>
