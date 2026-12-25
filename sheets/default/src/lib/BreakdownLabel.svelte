<script lang="ts">
  // A number's name on the sheet: opens the panel with how it's worked out (components/Breakdown),
  // while the number beside it rolls, as on the app's own sheet. Not a <button>: the sheet's
  // fieldset disables those for a viewer who can't write, and this changes nothing.
  import type { Snippet } from 'svelte'
  import { breakdownTitle, type BreakdownOf } from './breakdown'
  import { dialogs } from './dialogs.svelte'
  import { tf } from './labels'

  let { of, class: classes = '', title, children }: {
    of: BreakdownOf
    class?: string
    /** Its hint, when it isn't "How … is calculated" (an info button for more than one number). */
    title?: string
    children: Snippet
  } = $props()

  const hint = $derived(title ?? tf('Character.ShowBreakdown', { name: breakdownTitle(of) }))

  function open() {
    dialogs.breakdown = of
    dialogs.open = 'breakdown'
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      open()
    }
  }
</script>

<span class="breakdown-label {classes}" role="button" tabindex="0" aria-haspopup="dialog" aria-label={hint} title={hint} onclick={open} {onkeydown}>{@render children()}</span>
