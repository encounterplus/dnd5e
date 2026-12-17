<script lang="ts">
  import type { Snippet } from 'svelte'
  import { tf } from './labels'

  // A dice link, `/roll/<dice>/<name>/<type>`, as the templates write them: the app rolls it, in
  // the dice roller, and the SDK does in a browser, with the result in ep-ui.js's banner. A
  // right-click or a long press offers the system's options (config.json `dice.options`):
  // advantage and disadvantage on a d20, critical damage on the others.
  let { formula, label, type, children }: { formula: string, label?: string, type?: string, children: Snippet } = $props()

  const href = $derived(`/roll/${encodeURIComponent(formula)}${label ? `/${encodeURIComponent(label)}` : ''}${label && type ? `/${type}` : ''}`)
</script>

<a class="roll" {href} title={label ? tf('Common.RollName', { name: label }) : undefined}>{@render children()}</a>
