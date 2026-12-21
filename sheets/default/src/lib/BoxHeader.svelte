<script lang="ts">
  import { dialogs, type DialogName } from './dialogs.svelte'
  import { tf } from './labels'
  import PencilIcon from './PencilIcon.svelte'

  // A side box's heading with the pencil that opens its form, a panel from the right (lib/Panel):
  // the boxes are too narrow for one of their own.
  let { title, form }: { title: string, form: DialogName } = $props()

  const edit = $derived(tf('Common.EditName', { name: title }))
</script>

<div class="box-header">
  <h3>{title}</h3>
  <button class="edit" aria-haspopup="dialog" aria-label={edit} title={edit} onclick={() => { dialogs.open = form }}><PencilIcon /></button>
</div>
