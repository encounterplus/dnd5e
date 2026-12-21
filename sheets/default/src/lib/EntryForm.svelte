<script lang="ts">
  import type { Snippet } from 'svelte'
  import { stopEditing } from './editing.svelte'
  import { t } from './labels'

  // The frame of an entry's form, open under its row: the fields, a hint of what the app's form has
  // beside them, and Done, which only closes it, since every field saves as it's left.
  let { hint, children }: { hint?: string, children: Snippet } = $props()

  /**
   * As it opens (a new entry at the end of its list, one that moved to another group), scrolls to
   * the entry and puts the cursor in the name of one that has none yet. Not in others': on a tablet
   * that brings up the keyboard.
   */
  function opened(form: HTMLElement) {
    ;(form.closest('tbody, .entry') ?? form).scrollIntoView({ block: 'nearest' })
    const name = form.querySelector<HTMLInputElement>('input[type="text"]')
    if (name && !name.value) name.focus({ preventScroll: true })
  }
</script>

<div class="entry-form" use:opened>
  {@render children()}
  <div class="form-foot">
    <small>{hint ?? ''}</small>
    <button class="outline small" onclick={stopEditing}>{t('Common.Done')}</button>
  </div>
</div>
