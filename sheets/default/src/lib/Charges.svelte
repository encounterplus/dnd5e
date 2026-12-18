<script lang="ts">
  // An item's charges: boxes for the ones spent, or the number left when there are more than fit
  // (a Staff of the Magi has 50), with how they come back. Stored as chargesUsed; recharged by hand.
  import { set } from './change'
  import type { Character } from './character'
  import { t, tf } from './labels'
  import Pips from './Pips.svelte'

  let { character, item, path }: { character: Character, item: any, path: string } = $props()

  // more charges than this are a number left, not boxes
  const maxPips = 10

  /** Charges left, entered as a number: stored as the ones spent. */
  function setLeft(event: Event) {
    const left = Number((event.currentTarget as HTMLInputElement).value)
    const used = item.charges - (Number.isFinite(left) ? left : item.charges)
    set(character, `${path}.chargesUsed`, Math.min(item.charges, Math.max(0, used)))
  }
</script>

<div class="uses">
  <span class="label">{t('Character.Charges')}</span>
  {#if item.charges <= maxPips}
    <Pips value={item.chargesUsed ?? 0} boxes={item.charges} label={t('Character.Charges')}
      onchange={(count) => set(character, `${path}.chargesUsed`, count)} />
  {:else}
    <input type="number" class="quantity" min="0" max={item.charges} value={item.charges - (item.chargesUsed ?? 0)}
      aria-label={t('Character.Charges')} onchange={setLeft}>
    <small>{tf('Character.ChargesLeft', { count: item.charges })}</small>
  {/if}
  {#if item.recharge}<small>{item.recharge}</small>{/if}
</div>
