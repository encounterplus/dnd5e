<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tf } from './labels'
  import { withChoice } from './dice'
  import { signedDice } from './rules'

  // A dice link, `/roll/<dice>/<name>/<type>`, as the templates write them: the app rolls it, in
  // the dice roller, and the SDK does in a browser, with the result in ep-ui.js's banner. A
  // right-click or a long press offers the system's options (config.json `dice.options`):
  // advantage and disadvantage on a d20, critical damage on the others. With `run`, the sheet rolls
  // it itself (an attack, to show its card): a tap runs `run`, and a menu choice comes back as an
  // `ep-roll` event, cancelled here, that runs `run` with the choice for its first roll (lib/dice).
  // `dice` are the dice the formula adds besides the bonus (rules testDice), shown small after it.
  let { formula, label, type, dice, run, children }: { formula: string, label?: string, type?: string, dice?: string, run?: () => unknown, children: Snippet } = $props()

  const href = $derived(`/roll/${encodeURIComponent(formula)}${label ? `/${encodeURIComponent(label)}` : ''}${label && type ? `/${type}` : ''}`)

  let link = $state<HTMLAnchorElement>()

  function onclick(event: MouseEvent) {
    if (!run) return
    event.preventDefault()
    run()
  }

  $effect(() => {
    if (!link || !run) return
    const element = link
    const action = run
    const onMenuRoll = (event: Event) => {
      event.preventDefault()
      const { formula, mode, option } = (event as CustomEvent<EPRollEventDetail>).detail
      withChoice({ formula, mode, option }, action)
    }
    element.addEventListener('ep-roll', onMenuRoll)
    return () => element.removeEventListener('ep-roll', onMenuRoll)
  })
</script>

<a class="roll" bind:this={link} {href} {onclick} title={label ? tf('Common.RollName', { name: label }) : undefined}>{@render children()}{#if dice}<small class="dice">{signedDice(dice)}</small>{/if}</a>
