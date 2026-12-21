<script lang="ts">
  import { edit, stopEditing } from './editing.svelte'
  import { t, tf } from './labels'

  // The pencil of an entry's row: opens its form under the row, and closes it. `onopen` first goes
  // where the form is, for a row that isn't the entry's own (a weapon's attack: its item's).
  let { name, path, editing = false, onopen }: { name?: string, path: string, editing?: boolean, onopen?: () => void } = $props()

  function onclick() {
    if (editing) return stopEditing()
    onopen?.()
    edit(path)
  }

  const title = $derived(tf('Common.EditName', { name: name || t('Common.ThisEntry') }))
</script>

<!-- the icon: Lucide's pencil (ISC) -->
<button class="edit" aria-label={title} {title} aria-pressed={editing} {onclick}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
    <path d="m15 5 4 4" />
  </svg>
</button>
