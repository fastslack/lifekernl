<script lang="ts">
  // The text of a message. HTML mail is written for a white page, so it gets one.
  import { sanitizeHtml } from '$shared/sanitize';
  export let html = '';
  export let text = '';
  export let empty = '';
</script>

{#if html}
  <div class="paper">{@html sanitizeHtml(html)}</div>
{:else if text}
  <div class="text">{text}</div>
{:else}
  <p class="none">{empty}</p>
{/if}

<style>
  .text, .paper { font: 400 15.5px/1.65 system-ui, -apple-system, sans-serif; overflow-wrap: anywhere; }
  .text { white-space: pre-wrap; color: var(--text-1); }
  .paper { padding: 16px 18px; border-radius: 10px; background: #fff; color: #1f2937; overflow-x: auto; }
  .paper :global(a) { color: #1d4ed8; }
  .paper :global(img) { max-width: 100%; height: auto; }
  .none { margin: 0; color: var(--text-3); font-size: 13.5px; }
</style>
