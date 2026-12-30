<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tick } from 'svelte'
  import { dialogs, type DialogName } from './dialogs.svelte'
  import { t } from './labels'

  // A panel from the right (sheet.css, section 10), open while `dialogs.open` names it: a rest, a
  // class's features. Escape, the close button and a tap outside close it. As Pirate Borg's and
  // Dračí Hlídka's sheets have it. `centered` makes it a small dialog in the middle instead, over the
  // same darkening (components/HitPoints).
  let { name, title, centered = false, children }: { name: DialogName, title: string, centered?: boolean, children: Snippet } = $props()

  let dialog: HTMLDialogElement
  let closing = $state(false)

  $effect(() => {
    if (dialogs.open === name && !dialog.open) {
      dialog.showModal()
    }
  })

  export async function close() {
    if (closing) return
    closing = true
    await tick()
    await Promise.all(dialog.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => {})))
    dialog.close()
  }

  function onclose() {
    closing = false
    if (dialogs.open === name) dialogs.open = null
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class="panel-dialog" class:centered class:closing bind:this={dialog} aria-label={title} {onclose}
  oncancel={(event) => { event.preventDefault(); close() }}
  onclick={(event) => { if (event.target === dialog) close() }}>
  <article>
    <header>
      <h2>{title}</h2>
      <button class="dismiss" aria-label={t('Common.Close')} title={t('Common.Close')} onclick={close}>
        <!-- Lucide's x (ISC), centered in the button and its focus ring -->
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
      </button>
    </header>
    {#if dialogs.open === name}{@render children()}{/if}
  </article>
</dialog>
