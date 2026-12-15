<script>
  import { Button } from '$lib/components';
  import { modal } from '../lib/modal.js';

  let { prompt, onreplace, oncancel } = $props();
  const id = $props.id();
</script>

<dialog {@attach modal} aria-labelledby="{id}-title" aria-describedby="{id}-warning" {oncancel}>
  <h2 id="{id}-title">Replace critique?</h2>
  <p id="{id}-warning">
    If the replacement succeeds, it will discard {prompt.count} unsent {prompt.count === 1 ? 'update' : 'updates'}.
    {#if prompt.hasSent}
      This critique’s sent history will also be cleared.
    {/if}
  </p>
  <div class="actions">
    <Button variant="ghost" onclick={oncancel}>Cancel</Button>
    <Button variant="destructive" onclick={onreplace}>Replace</Button>
  </div>
</dialog>

<style>
  dialog {
    max-inline-size: min(900px, calc(100% - 64px));
    max-block-size: calc(100% - 64px);
    padding: 20px;
    overflow: auto;
    border: 2px solid var(--accent);
    border-radius: var(--radius);
    background: var(--card);
    color: var(--foreground);
    font-size: 14px;
    margin: auto;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 65%);
  }

  h2 {
    margin: 0 0 12px;
    font-size: 18px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-block-start: 16px;
  }
</style>
