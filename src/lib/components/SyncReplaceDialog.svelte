<script>
  import { Button, ConfirmDialog } from '$lib/components';

  let { prompt, onreplace, oncancel } = $props();
</script>

<ConfirmDialog title="Replace critique?" {oncancel}>
  If the replacement succeeds, it will discard {prompt.count} unsent {prompt.count === 1 ? 'update' : 'updates'}.
  {#if prompt.hasSent}
    This critique’s sent history will also be cleared.
  {/if}
  {#snippet actions()}
    <Button variant="ghost" onclick={oncancel}>Cancel</Button>
    <Button variant="destructive" onclick={onreplace}>Replace</Button>
  {/snippet}
</ConfirmDialog>
