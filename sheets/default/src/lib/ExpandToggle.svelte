<script lang="ts">
  // A row's arrow: opens or closes its details. Not a <button>: the sheet's fieldset disables
  // those for a viewer who can't write, and opening a row changes nothing.
  import { tf } from './labels'

  let { open, name, ontoggle }: { open: boolean, name?: string, ontoggle: () => void } = $props()

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      ontoggle()
    }
  }
</script>

<span class="expand" role="button" tabindex="0" aria-expanded={open}
  aria-label={tf(open ? 'Character.HideDetails' : 'Character.ShowDetails', { name: name ?? '' })}
  onclick={ontoggle} {onkeydown}></span>
