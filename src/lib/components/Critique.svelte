<script>
  import { openUrl } from '@tauri-apps/plugin-opener';
  import { ThreadActions } from '$lib/components';
  import { modal } from '$lib/modal.js';
  import { handleCritiqueClick, prepareThreadCritique, renderCritique, watchPins } from '$lib/render.js';

  let { markdown, renderOptions, layout = 'single', threadInfo = null, outbox = null } = $props();

  const html = $derived(renderCritique(markdown, renderOptions));
  const structured = $derived(
    threadInfo && outbox ? prepareThreadCritique(markdown, renderOptions, threadInfo.threads) : null,
  );

  let viewedImage = $state(null);
  const closeImage = () => (viewedImage = null);
</script>

{#snippet threadList(list)}
  <ul {...list.attributes}>
    {#each list.items as item, index (item.thread?.rootId ?? index)}
      {#if item.thread}
        <ThreadActions
          thread={item.thread}
          {renderOptions}
          showAuthors={structured.showAuthors}
          showLinks={structured.showLinks}
        />
      {:else}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        {@html item.html}
      {/if}
    {/each}
  </ul>
{/snippet}

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  {@attach watchPins}
  class="critique"
  class:grid={layout === 'grid'}
  onclick={(event) => handleCritiqueClick(event, openUrl, (image) => (viewedImage = image))}
>
  {#if structured}
    {#each structured.blocks as block, index (index)}
      {#if block.kind === 'screen'}
        <div class="frame">
          <!-- eslint-disable-next-line svelte/no-at-html-tags -->
          <span class="e-frame__img">{@html block.image}</span>
          {@render threadList(block.list)}
        </div>
      {:else if block.kind === 'list'}
        {@render threadList(block.list)}
      {:else if block.kind === 'unmatched'}
        <p role="status">
          Some snapshot threads do not match the saved preview. Their actions are shown separately below.
        </p>
        {@render threadList(block.list)}
      {:else}
        <!-- eslint-disable-next-line svelte/no-at-html-tags -->
        {@html block.html}
      {/if}
    {/each}
  {:else}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html html}
  {/if}
</div>

{#if viewedImage}
  <!-- Escape (the native cancel) is the keyboard path; clicking anywhere also closes. -->
  <dialog
    {@attach (dialog) => modal(dialog, viewedImage.opener)}
    {@attach watchPins}
    class="image-viewer"
    aria-label={viewedImage.alt || 'Image'}
    oncancel={closeImage}
    onclick={closeImage}
  >
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html viewedImage.html}
  </dialog>
{/if}

<style>
  .critique {
    max-inline-size: 1440px;
    margin-block: 0;
    margin-inline: auto;
    font-size: 16px;
    line-height: 1.6;
  }

  .critique :global(h1) {
    margin-block: 0 24px;
    margin-inline: 0;
    font-size: 40px;
    font-weight: 400;
    text-transform: none;
    line-height: 1.15;
  }

  /* The toolbar shows the title on screen; the heading stays for screen readers and for print. */
  @media screen {
    .critique > :global(h1:first-child) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      margin: 0;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .critique :global(h2) {
    margin-block: 32px 12px;
    margin-inline: 0;
    font-size: 24px;
    font-weight: 500;
  }

  .critique :global(img) {
    display: block;
    max-inline-size: 1376px;
    block-size: auto;
    margin-block: 24px 12px;
    margin-inline: 0;
    border-radius: calc(var(--radius-2xl) * 2);
    inline-size: 100%;
  }

  .critique :global(.image-zoom) {
    display: block;
    inline-size: 100%;
    min-block-size: 0;
    padding: 0;
    border: 0;
    border-radius: calc(var(--radius-2xl) * 2);
    background: none;
  }

  .critique :global(.image-zoom::after) {
    content: none;
  }

  .critique :global(.image-zoom:active) {
    translate: none;
    scale: none;
  }

  .critique :global(.image-zoom:focus) {
    outline: none;
  }

  .critique :global(.image-zoom:focus-visible img) {
    outline: 2px solid var(--foreground);
    outline-offset: 2px;
  }

  /* The wrapper takes the image's box, so the overlay's viewBox lines up with the image exactly. */
  .critique :global(.screen-image) {
    position: relative;
    display: block;
    max-inline-size: 1376px;
    margin-block: 24px 12px;
    margin-inline: 0;
  }

  .critique :global(.screen-image img) {
    max-inline-size: 100%;
    margin: 0;
  }

  :global(.pin-overlay) {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    pointer-events: none;
  }

  /* Tailwind's preflight zeroes margins, which removes the browser's dialog centering. */
  .image-viewer {
    margin: auto;
    max-inline-size: 90vw;
    max-block-size: 90dvh;
    padding: 0;
    border: 0;
    background: transparent;
    overflow: hidden;
  }

  .image-viewer:focus {
    outline: none;
  }

  .image-viewer::backdrop {
    background: rgb(0 0 0 / 85%);
  }

  .image-viewer :global(.screen-image) {
    position: relative;
    display: block;
    inline-size: fit-content;
  }

  /* On the wrapper, not the img, so the pin overlay (inset: 0 fills the padding box) stays aligned. */
  .e-frame__img :global(.screen-image) {
    border: 8px solid var(--color-background);
    border-radius: calc(var(--radius-4xl) * 2);
    overflow: hidden;
    box-shadow: 2px 4px 24px rgba(0, 0, 0, 0.15);
  }

  .image-viewer :global(img) {
    display: block;
    max-inline-size: calc(90vw - 48px);
    max-block-size: calc(90dvh - 48px);
  }

  .critique :global(ul) {
    padding: 0;
    list-style: none;
  }

  .critique :global(li) {
    margin-block: 8px;
    margin-inline: 0;
  }

  /* when NOT in grid mode */
  .critique > :global(.frame > ul > li:last-child) {
    margin-block-end: 72px;
    max-width: 72ch;
  }

  .critique > :global(.frame > ul > li) {
    max-width: 72ch;
    text-wrap: pretty;
  }

  @container screen (inline-size > 1024px) {
    .critique.grid {
      display: grid;
      gap: 32px;
      overflow-wrap: anywhere;
    }

    .critique.grid > :global(*),
    .critique.grid > :global(.frame > *) {
      min-inline-size: 0;
      margin-block: 0;
    }

    .critique.grid > :global(.frame) {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
      gap: 120px;
      align-items: start;
    }

    .critique.grid > :global(.frame > p) {
      grid-area: 1 / 2;
    }

    /* A sticky element is bounded by its parent, so each list stays beside its own image.
       It shares a scroller with the sticky toolbar, so it stops below it (the screen sets the height). */
    .critique.grid > :global(.frame > ul) {
      grid-area: 1 / 1;
      position: sticky;
      inset-block-start: calc(var(--toolbar-block-size, 0px) + 24px);
    }

    .critique.grid > :global(.frame img),
    .critique.grid > :global(.frame .screen-image) {
      max-inline-size: 100%;
      margin-block: 0;
    }

    .critique.grid > :global(.frame > ul > li:first-child) {
      margin-block-start: 0;
    }

    /* when in grid mode */
    .critique.grid > :global(.frame > ul > li:last-child) {
      padding-block-end: 1rem;
    }
  }
</style>
