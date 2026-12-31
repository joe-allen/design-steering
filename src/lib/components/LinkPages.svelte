<script>
  import { Button, Checkbox } from '$lib/components';
  import { listPages } from '$lib/api.js';
  import { formatDate } from '$lib/history.js';
  import { linkKey } from '$lib/projects.js';

  // `linked` are the links the project already has; they are shown as linked and cannot be added twice.
  let { linked = [], confirmLabel = 'Link selected', onconfirm, oncancel } = $props();

  let pages = $state([]);
  let loaded = $state(false);
  let error = $state(null);
  let selected = $state({});

  const linkedKeys = $derived(new Set(linked.map(linkKey)));

  listPages().then(
    (value) => {
      pages = value;
      loaded = true;
    },
    (reason) => {
      error = `Could not read past runs: ${reason}`;
      loaded = true;
    },
  );

  function confirm() {
    const links = pages
      .filter((page) => selected[linkKey(page)] && !linkedKeys.has(linkKey(page)))
      .map(({ pageUrl, runName, title }) => ({ pageUrl, runName, title }));
    onconfirm(links);
  }
</script>

<section class="link-pages" aria-label="Link critiques">
  {#if error}
    <p class="note error" role="alert">{error}</p>
  {:else if loaded && pages.length === 0}
    <p class="note">No critiques can be linked yet. Use “Get critique” to create one.</p>
  {:else}
    <ul>
      {#each pages as page (linkKey(page))}
        {@const key = linkKey(page)}
        <li>
          <label>
            <Checkbox
              checked={linkedKeys.has(key) || Boolean(selected[key])}
              disabled={linkedKeys.has(key)}
              onCheckedChange={(checked) => (selected[key] = checked)}
            />
            <span class={['title', { 'font-bold': linkedKeys.has(key) }]}>
              {page.title || page.runName || 'Untitled page'}
            </span>
            <span class="muted">{formatDate(page.modifiedMs)}</span>
            {#if page.partial}<span class="tag">Partial export</span>{/if}
          </label>
        </li>
      {/each}
    </ul>
  {/if}
  <div class="actions">
    <Button variant="ghost" onclick={oncancel}>Cancel</Button>
    <Button variant="secondary" onclick={confirm}>{confirmLabel}</Button>
  </div>
</section>

<style>
  .link-pages {
    max-inline-size: 100%;
    margin-block: 16px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  label {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 12px 0;
    border-radius: var(--radius);
    background: var(--card);
    font-size: 14px;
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

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-block-start: 16px;
    position: sticky;
    bottom: 0;
    background: white;
    padding-block: 1rem;
  }

  .note {
    font-size: 14px;
    color: var(--muted-foreground);
  }

  .note.error {
    color: var(--danger);
  }
</style>
