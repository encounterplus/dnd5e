<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { inFeet, label, t } from '../lib/labels'
  import { passives, senses as senseKeys } from '../lib/rules'
  import BoxHeader from '../lib/BoxHeader.svelte'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'

  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  const senses = $derived(senseKeys.filter((key) => view.senses?.[key]).map((key) => `${label('Sense', key)} ${inFeet(view.senses[key])}`))
</script>

<section class="box framed senses">
  <BoxHeader title={t('Common.Senses')} form="senses" />
  <dl class="passives">
    {#each passives as { key, name } (key)}
      <div><dt><BreakdownLabel of={{ kind: 'passive', key }}>{t(name)}</BreakdownLabel></dt><dd>{view[key] ?? 10}</dd></div>
    {/each}
  </dl>
  {#if senses.length || view.senses?.other}
    <p>{[...senses, view.senses?.other].filter(Boolean).join(', ')}</p>
  {/if}
</section>
