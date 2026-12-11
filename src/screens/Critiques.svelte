<script>
  import { Button } from '$lib/components';
  import { listRuns } from '../lib/api.js';
  import { filterRuns, formatDate } from '../lib/history.js';
  import { openRun, removeAllRuns, removeRun, session } from '../lib/session.svelte.js';

  let runs = $state([]);
  let loaded = $state(false);
  let error = $state(null);
  let query = $state('');
  // What the user is being asked to confirm: { all: true } or { id, label }.
  let confirming = $state(null);
  let removeError = $state(null);

  async function load() {
    try {
      runs = await listRuns();
      error = null;
    } catch (reason) {
      error = `Could not read past runs: ${reason}`;
    }
    loaded = true;
  }
  load();

  async function confirmRemoval() {
    const target = confirming;
    confirming = null;
    removeError = null;
    removeError = target.all ? await removeAllRuns() : await removeRun(target.id);
    if (target.all) query = '';
    await load();
  }

  const visible = $derived(filterRuns(runs, query));
</script>

<section class="screen">
  <div class="scroll">
    <h1>Critiques</h1>

    {#if error}
      <p class="note error" role="alert">{error}</p>
    {/if}
    {#if removeError}
      <p class="note error" role="alert">{removeError}</p>
    {/if}

    {#if confirming}
      <div class="confirm" role="alertdialog" aria-label="Confirm removal">
        <p>
          {#if confirming.all}
            Permanently delete all runs, including their comments and images?
          {:else}
            Permanently delete “{confirming.label}”, including its comments and images?
          {/if}
        </p>
        <div class="confirm__actions">
          <Button variant="destructive" size="sm" onclick={confirmRemoval}>Remove</Button>
          <Button variant="ghost" size="sm" onclick={() => (confirming = null)}>Cancel</Button>
        </div>
      </div>
    {/if}

    {#if !error && loaded && runs.length === 0}
      <p class="note">No runs yet. Use “Get critique” to create the first one.</p>
    {:else if !error && loaded}
      <div class="tools">
        <input
          type="search"
          autocapitalize="none"
          autocorrect="off"
          autocomplete="off"
          spellcheck="false"
          aria-label="Search"
          placeholder="Search"
          bind:value={query}
        />
        <Button
          variant="destructive"
          size="sm"
          class="h-auto self-stretch"
          disabled={session.running || session.queueBusy || Boolean(session.pendingCandidate)}
          onclick={() => (confirming = { all: true })}
        >
          Remove all
        </Button>
      </div>
      {#if visible.length === 0}
        <p class="note">No critiques match “{query.trim()}”.</p>
      {:else}
        <ul>
          {#each visible as run (run.id)}
            {@const label = `${formatDate(run.modifiedMs)} ${run.name}`}
            <li>
              <Button
                variant="secondary"
                class="h-auto flex-1 justify-between p-3 text-start font-normal"
                onclick={() => openRun(run.id)}
              >
                <span class="muted">{formatDate(run.modifiedMs)}</span>
                <span>
                  {run.name}
                  {#if run.partial}
                    <span class="partial-label">Partial export</span>
                  {/if}
                </span>
              </Button>
              <Button
                variant="destructive"
                size="sm"
                class="h-auto"
                aria-label={`Remove ${label}`}
                title="Remove"
                disabled={session.running || session.queueBusy || Boolean(session.pendingCandidate)}
                onclick={() => (confirming = { id: run.id, label })}
              >
                Remove
              </Button>
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </div>
</section>

<style>
  .tools {
    display: flex;
    align-items: stretch;
    gap: 8px;
    max-inline-size: 560px;
    margin-block-end: 24px;
  }

  input[type='search'] {
    box-sizing: border-box;
    flex: 1;
    padding-block: 0;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--radius);
    background: var(--card);
    font: inherit;
    font-size: 14px;
  }

  .confirm {
    max-inline-size: 560px;
    margin-block-end: 24px;
    padding-block: 12px;
    padding-inline: 16px;
    border-radius: var(--radius);
    background: var(--card);
  }

  .confirm p {
    margin-block: 0 12px;
    margin-inline: 0;
    font-size: 14px;
  }

  .confirm__actions {
    display: flex;
    gap: 8px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-inline-size: 560px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    gap: 8px;
  }

  .partial-label {
    display: inline-block;
    margin-inline-start: 8px;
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

  li :global(.space-between) {
    width: 100%;
    display: flex;
    flex-direction: row-reverse;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }
</style>
