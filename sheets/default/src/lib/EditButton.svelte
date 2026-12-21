<script lang="ts">
  import { edit, stopEditing } from './editing.svelte'
  import { t, tf } from './labels'
  import PencilIcon from './PencilIcon.svelte'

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

<button class="edit" aria-label={title} {title} aria-pressed={editing} {onclick}><PencilIcon /></button>
