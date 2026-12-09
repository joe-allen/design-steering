<script>
  import { open } from '@tauri-apps/plugin-dialog';
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { wireUp, release } from 'button-sounds';
  import Critique from '../components/Critique.svelte';
  import { ButtonGroup, Button, DropdownMenu } from '$lib/components';
  import { MoreHorizontal, ArrowDownToLine } from '$lib/icons';
  import LoadingLogo from '../components/LoadingLogo.svelte';
  import { copyRun } from '../lib/api.js';
  import { modal } from '../lib/modal.js';
  import { projectName } from '../lib/projects.js';
  import {
    backToCritique,
    cancelPushReview,
    confirmPush,
    dismissProjectUpdates,
    getCritique,
    lockCritique,
    navigateTo,
    readyUpdateCount,
    reviewPush,
    session,
    savePartialExport,
    discardPartialExport,
    startNewPage,
    syncRun,
    toggleCritiqueLayout as updateLayout,
    unlockCritique,
  } from '../lib/session.svelte.js';

  const skipReasons = {
    changed: 'its copy was changed',
    'missing-folder': 'its folder was not found',
    'unreadable-manifest': 'design-steering.json cannot be read',
  };
  const skipReason = (update) => skipReasons[update.status] ?? update.message ?? 'it could not be updated';

  async function download() {
    try {
      const dest = await open({
        directory: true,
        title: 'Choose where to save this run',
      });
      if (!dest) return;
      const saved = await copyRun(session.run.id, dest);
      session.error = null;
      session.notice = `Saved to ${saved}`;
    } catch (error) {
      session.notice = null;
      session.error = `Could not save the run: ${error}`;
    }
  }

  let download_label = $state('md');

  function downloadDocument(format = download_label) {
    if (format === 'pdf') window.print();
    if (format === 'md') download();
  }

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

  const showForm = $derived(!session.run || session.newPage);
  const readyCount = $derived(readyUpdateCount(session.outbox, session.replyDrafts));

  function threadLabel(rootId) {
    const thread = session.threadInfo?.threads.find((item) => item.rootId === rootId);
    return thread ? `${thread.screen} — Pin ${thread.pin} (thread ${thread.rootId})` : `Thread ${rootId}`;
  }

  function dismissReviewOnOutsideClick(event) {
    if (event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      cancelPushReview();
    }
  }

  // Links must not navigate the app window away; open them in the system browser.
  async function openDestination(event) {
    event.preventDefault();
    try {
      await openUrl(session.review.destination);
    } catch (error) {
      session.error = `Could not open Figma: ${error}`;
      session.errorNeedsSettings = false;
    }
  }

  function branchPath(branch) {
    return branch.path.map(({ name, id }) => `${name} (${id})`).join(' / ');
  }
</script>

<section class="screen">
  <div class="scroll">
    {#if session.running}
      <div class="center">
        <div class="logo-loading">
          <LoadingLogo />
        </div>

        <p class="muted" role="status">
          {session.step === 'push'
            ? 'Pushing changes to Figma...'
            : session.step === 'generate'
              ? 'Generating the critique...'
              : 'Fetching comments from Figma...'}
        </p>
      </div>
    {:else}
      {#if !session.running}
        {#if showForm}
          {#if session.run}
            <div class="toolbar">
              <div class="toolbar__start">
                <button
                  type="button"
                  class="action"
                  disabled={Boolean(session.pendingCandidate)}
                  onclick={backToCritique}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>Back to critique
                </button>
              </div>
            </div>
          {/if}
        {/if}
      {/if}
    {/if}

    {#if session.error}
      <div class="error" role="alert">
        <p>{session.error}</p>
        {#if session.errorNeedsSettings}
          <button type="button" class="link" onclick={() => navigateTo('settings')}>Open Settings</button>
        {/if}
      </div>
    {:else if session.running}
      <pre class="log text-muted" aria-label="Output">{session.log.join('\n')}</pre>
    {/if}
    {#if session.notice}<pre class="log muted" aria-label="Output">{session.notice}</pre>{/if}
    {#if session.projectUpdates}
      {@const updated = session.projectUpdates.filter((update) => update.status === 'updated')}
      {@const skipped = session.projectUpdates.filter((update) => update.status !== 'updated')}
      <div class="project-notice" role="status" aria-label="Linked projects">
        {#if updated.length}
          <p>Updated in {updated.map((update) => projectName(update.path)).join(', ')}.</p>
        {/if}
        {#each skipped as update (update.path)}
          <p>Skipped {projectName(update.path)}: {skipReason(update)}</p>
        {/each}
        <button type="button" class="link" onclick={dismissProjectUpdates}>Dismiss</button>
      </div>
    {/if}

    {#if session.pendingCandidate}
      <section class="partial-decision" aria-labelledby="partial-decision-heading">
        <h2 id="partial-decision-heading">Review partial export</h2>
        <p>
          {session.pendingCandidate.summary.confirmedThreads} confirmed threads. The scan could not check the whole page,
          so additional comments might be missing.
        </p>
        {#if session.pendingCandidate.summary.unreadable.length}
          <h3>Unreadable branches</h3>
          <ul>
            {#each session.pendingCandidate.summary.unreadable as branch (`unreadable:${branch.id}`)}
              <li>{branchPath(branch)}</li>
            {/each}
          </ul>
        {/if}
        {#if session.pendingCandidate.summary.unexamined.length}
          <h3>Not examined</h3>
          <ul>
            {#each session.pendingCandidate.summary.unexamined as branch (`unexamined:${branch.id}`)}
              <li>{branchPath(branch)}</li>
            {/each}
          </ul>
        {/if}
        <div class="partial-decision__actions">
          <button type="button" class="action" disabled={session.running} onclick={savePartialExport}>
            Save partial export
          </button>
          <button type="button" class="action" disabled={session.running} onclick={discardPartialExport}>
            Discard
          </button>
        </div>
      </section>
    {/if}

    {#if !session.running}
      {#if showForm}
        <form class="center page-form" onsubmit={(event) => (event.preventDefault(), getCritique())}>
          <label>
            <span>Page URL (Figma)</span>
            <input
              type="text"
              bind:value={session.draft.pageUrl}
              aria-invalid={session.urlError ? 'true' : undefined}
              placeholder="https://www.figma.com/design/…?node-id=…"
            />
            {#if session.urlError}
              <span class="field-error" role="alert">{session.urlError}</span>
            {/if}
          </label>
          <label>
            <span>Page name</span>
            <input
              type="text"
              bind:value={session.draft.runName}
              autocapitalize="none"
              autocorrect="off"
              autocomplete="off"
              spellcheck="false"
              placeholder="Defaults to Figma's page name"
            />
          </label>
          <button type="submit" class="action" disabled={Boolean(session.pendingCandidate)}>Get critique</button>
        </form>
      {:else}
        <div class="toolbar">
          <div class="toolbar__start">
            <button
              type="button"
              class="action"
              disabled={session.queueBusy || Boolean(session.review) || Boolean(session.pendingCandidate)}
              onclick={startNewPage}
            >
              New page
            </button>
            <div class="download">
              <ButtonGroup.Root>
                <Button
                  {@attach buttonSound}
                  onclick={() => downloadDocument()}
                  aria-label={download_label === 'pdf' ? 'Download PDF' : 'Download markdown'}
                >
                  <ArrowDownToLine color="#fff" />
                  {download_label.toUpperCase()}
                </Button>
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
                    <DropdownMenu.RadioGroup bind:value={download_label}>
                      <DropdownMenu.RadioItem
                        onSelect={() => downloadDocument('md')}
                        closeOnSelect
                        onclick={linkSound}
                        value="md"
                      >
                        MD
                      </DropdownMenu.RadioItem>
                      <DropdownMenu.RadioItem
                        onSelect={() => downloadDocument('pdf')}
                        closeOnSelect
                        onclick={linkSound}
                        value="pdf"
                      >
                        PDF
                      </DropdownMenu.RadioItem>
                    </DropdownMenu.RadioGroup>
                  </DropdownMenu.Content>
                </DropdownMenu.Root>
              </ButtonGroup.Root>
            </div>
          </div>
          <div class="toolbar__end">
            <button
              type="button"
              class="action layout-toggle"
              aria-label="Two-column layout"
              aria-pressed={session.critiqueLayout === 'grid'}
              title="Two-column layout (stacks when the content is 1024px wide or narrower)"
              disabled={!session.critiqueLayoutReady || session.critiqueLayoutSaving}
              onclick={updateLayout}
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ffffff"
                stroke-width="1"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="lucide lucide-columns-2 preview-icon"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" /><path d="M12 3v18" />
              </svg>
            </button>
            {#if session.unlocked && readyCount}
              <button
                type="button"
                class="action"
                disabled={session.transitionBusy || Boolean(session.review) || Boolean(session.pendingCandidate)}
                onclick={reviewPush}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  stroke-width="1"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="lucide lucide-save preview-icon"
                >
                  <title>Save</title>
                  <path
                    d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
                  /><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" /><path d="M7 3v4a1 1 0 0 0 1 1h7" />
                </svg>
                {readyCount}
                {readyCount === 1 ? 'update' : 'updates'}
              </button>
            {:else}
              <button
                type="button"
                class="action"
                disabled={session.queueBusy ||
                  session.transitionBusy ||
                  Boolean(session.review) ||
                  Boolean(session.pendingCandidate)}
                onclick={syncRun}
              >
                Pull from <svg
                  width="440"
                  height="640"
                  viewBox="0 0 440 640"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Figma</title>
                  <path
                    d="M20 520C20 464.772 64.772 420 120 420H220V520C220 575.228 175.228 620 120 620C64.772 620 20 575.228 20 520Z"
                    fill="#24CB71"
                  />
                  <path
                    d="M220 20V220H320C375.228 220 420 175.228 420 120C420 64.772 375.228 20 320 20H220Z"
                    fill="#FF7237"
                  />
                  <path
                    d="M319.167 420C374.395 420 419.167 375.228 419.167 320C419.167 264.772 374.395 220 319.167 220C263.939 220 219.167 264.772 219.167 320C219.167 375.228 263.939 420 319.167 420Z"
                    fill="#00B6FF"
                  />
                  <path
                    d="M20 120C20 175.228 64.772 220 120 220H220V20H120C64.772 20 20 64.772 20 120Z"
                    fill="#FF3737"
                  />
                  <path
                    d="M20 320C20 375.228 64.772 420 120 420H220V220H120C64.772 220 20 264.772 20 320Z"
                    fill="#874FFF"
                  />
                </svg>
              </button>
            {/if}
            {#if !session.unlocked}
              <button
                type="button"
                class="action edit-toggle"
                aria-label="Unlock critique"
                aria-pressed={session.unlocked}
                disabled={session.unlocked ||
                  session.actionsLoading ||
                  !session.threadInfo ||
                  !session.outbox ||
                  Boolean(session.actionsError) ||
                  session.transitionBusy ||
                  Boolean(session.review) ||
                  Boolean(session.pendingCandidate)}
                onclick={unlockCritique}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  stroke-width="1"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="lucide lucide-square-pen preview-icon"
                >
                  <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path
                    d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"
                  />
                </svg>Edit
              </button>
            {:else}
              <button
                type="button"
                class="action edit-toggle"
                aria-label="Lock critique"
                aria-pressed={!session.unlocked}
                disabled={!session.unlocked ||
                  session.transitionBusy ||
                  Boolean(session.review) ||
                  Boolean(session.pendingCandidate)}
                onclick={lockCritique}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fff"
                  stroke-width="1"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  class="lucide lucide-lock preview-icon"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                Lock
              </button>
            {/if}
          </div>
        </div>
        {#if session.run.partial}
          <p class="partial-label" role="status">Partial export</p>
        {/if}
        <div class="scroll critique-container">
          {#if session.actionsLoading}
            <p class="muted" role="status">Loading thread actions...</p>
          {:else if session.actionsError}
            <p class="muted" role="status">{session.actionsError}</p>
          {/if}
          {#key session.run.id}
            <Critique
              markdown={session.run.markdown}
              runDir={session.run.dir}
              pins={session.run.pins}
              layout={session.critiqueLayout}
              threadInfo={session.threadInfo}
              outbox={session.outbox}
            />
          {/key}
        </div>
        {#if session.review}
          <dialog
            {@attach modal}
            class="review"
            aria-labelledby="review-heading"
            oncancel={cancelPushReview}
            onclick={dismissReviewOnOutsideClick}
          >
            <h2 id="review-heading">Review changes</h2>

            <ul>
              {#each session.review.actions as action (action.id)}
                <li>
                  <strong>{threadLabel(action.rootId)}</strong>
                  <span class="lowercase">
                    {action.kind === 'reply' ? 'Reply' : 'Done mark'}
                  </span>
                  {#if action.kind === 'reply'}
                    <p class="reply-text">{action.text}</p>
                  {/if}
                </li>
              {/each}
            </ul>

            <p class="muted">
              Changes will be sent to <a href={session.review.destination} onclick={openDestination}>Figma</a> using the account
              associated with the token saved in Settings.
            </p>
            <div class="review-buttons">
              <button type="button" class="action" onclick={confirmPush}>
                Send to <svg
                  width="440"
                  height="640"
                  viewBox="0 0 440 640"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <title>Figma</title>
                  <path
                    d="M20 520C20 464.772 64.772 420 120 420H220V520C220 575.228 175.228 620 120 620C64.772 620 20 575.228 20 520Z"
                    fill="#24CB71"
                  />
                  <path
                    d="M220 20V220H320C375.228 220 420 175.228 420 120C420 64.772 375.228 20 320 20H220Z"
                    fill="#FF7237"
                  />
                  <path
                    d="M319.167 420C374.395 420 419.167 375.228 419.167 320C419.167 264.772 374.395 220 319.167 220C263.939 220 219.167 264.772 219.167 320C219.167 375.228 263.939 420 319.167 420Z"
                    fill="#00B6FF"
                  />
                  <path
                    d="M20 120C20 175.228 64.772 220 120 220H220V20H120C64.772 20 20 64.772 20 120Z"
                    fill="#FF3737"
                  />
                  <path
                    d="M20 320C20 375.228 64.772 420 120 420H220V220H120C64.772 220 20 264.772 20 320Z"
                    fill="#874FFF"
                  />
                </svg>
              </button>
              <button type="button" class="action" onclick={cancelPushReview}>Cancel</button>
            </div>
          </dialog>
        {/if}
      {/if}
    {/if}
  </div>
</section>

<style>
  .download {
    display: flex;
  }

  /* It sits inside the screen's real scroller. As a scroll container of its own it would never
     scroll but would still capture the sticky comment lists, so they would scroll away. */
  .critique-container {
    overflow: visible;
  }

  /* Auto margins center a fit-content box in both axes; a translate would not flip in RTL. */
  .center {
    position: absolute;
    inset: 0;
    margin: auto;
    inline-size: fit-content;
    block-size: fit-content;
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .logo-loading {
    margin-block: 2rem;
  }

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .partial-decision {
    margin-block: 16px;
    padding: 16px;
    border: 1px solid var(--danger);
    border-radius: var(--radius);
    background: var(--card);
  }

  .partial-decision h2,
  .partial-decision h3 {
    margin-block: 0 8px;
  }

  .partial-decision p {
    margin-block: 0 12px;
  }

  .partial-decision ul {
    margin-block: 0 12px;
    padding-inline-start: 24px;
  }

  .partial-decision__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .partial-label {
    display: inline-block;
    margin: 0 0 8px;
    padding: 4px 8px;
    border-radius: var(--radius);
    background: var(--surface-item);
    color: var(--foreground);
    font-weight: 700;
  }

  .toolbar__start button:hover {
    background: var(--surface-item-hover);
  }

  .toolbar__start,
  .toolbar__end {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0.5rem;
  }

  .layout-toggle,
  .edit-toggle {
    justify-content: center;
  }

  .edit-toggle[aria-pressed='true'] {
    background: var(--surface-item);
  }

  .layout-toggle[aria-pressed='true'] svg {
    rotate: 90deg;
  }

  .page-form {
    inline-size: 100%;
    max-inline-size: 420px;
    align-self: center;
    align-items: stretch;
    gap: 16px;
  }

  .page-form button:last-of-type {
    margin-block-start: 1rem;
  }

  .page-form label {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 15px;
  }

  .page-form input {
    padding-block: 0;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font: inherit;
    font-size: 14px;
  }

  .field-error {
    font-size: 13px;
    color: var(--danger);
  }

  .error {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding-block: 0;
    padding-inline: 4px;
    color: var(--danger);
  }

  .error p {
    margin: 0;
    white-space: pre-wrap;
    font-size: 14px;
  }

  .link {
    padding-block: 6px;
    padding-inline: 10px;
    border: 0;
    border-radius: var(--radius);
    background: var(--muted);
    color: var(--foreground);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  .project-notice {
    font-size: 14px;
    color: var(--muted-foreground);
  }

  .project-notice p {
    margin-block: 0 4px;
  }

  .log {
    max-block-size: 220px;
    margin: 0;
    padding: 12px 12px 12px 0;
    overflow: auto;
    border-radius: var(--radius);
    font-size: 12px;
    white-space: pre-wrap;
  }

  .review {
    max-inline-size: min(900px, calc(100% - 64px));
    max-block-size: calc(100% - 64px);
    padding: 20px;
    overflow: auto;
    border: 2px solid var(--accent);
    border-radius: var(--radius);
    background: var(--card);
    color: var(--foreground);
    font-size: 14px;
  }

  .review::backdrop {
    background: rgb(0 0 0 / 65%);
  }

  .review h2 {
    margin: 0 0 12px;
    font-size: 18px;
  }
  .review ul {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .review li {
    padding: 12px;
    border-radius: var(--radius);
    background: var(--surface-item);
  }
  .review-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-block-start: 16px;
  }
  .review-buttons .action {
    background: var(--surface-item);
  }
  .reply-text {
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  @container screen (inline-size <= 1024px) {
    .layout-toggle {
      display: none !important;
    }
  }
</style>
