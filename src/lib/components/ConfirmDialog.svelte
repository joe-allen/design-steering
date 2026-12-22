<script>
  import { modal } from '$lib/modal.js';

  // Without `oncancel`, Escape is ignored so the user must pick one of the actions.
  let { title, oncancel, children, actions } = $props();
  const id = $props.id();

  function cancel(event) {
    if (oncancel) oncancel(event);
    else event.preventDefault();
  }
</script>

<dialog {@attach modal} aria-labelledby="{id}-title" aria-describedby="{id}-body" oncancel={cancel}>
  <h2 id="{id}-title">{title}</h2>
  <div id="{id}-body">{@render children()}</div>
  <div class="actions">{@render actions()}</div>
</dialog>

<style>
  dialog {
    inline-size: min(450px, calc(100% - 64px));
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
