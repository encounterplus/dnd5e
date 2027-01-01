<script lang="ts">
  import { label, t } from './labels'
  import { rollAttack, type Effect } from './rolls'
  import { d20, signed } from './rules'
  import { noHit } from './spellcasting'
  import RollLink from './RollLink.svelte'

  // A spell's attack roll (its card offers the damage after it) or save DC, at its own level.
  let { effect }: { effect: Effect } = $props()
</script>

{#if effect.attack !== null && effect.attack !== undefined}
  <RollLink formula={d20(effect.attack, effect.penalty, effect.dice)} label={effect.name} type="attack" dice={effect.dice} run={() => rollAttack(effect)}>{signed(effect.attack)}</RollLink>
{:else if !noHit(effect)}
  {t('Character.SaveDC')} {effect.dc} {label('AbilityAbbr', effect.saveAbility)}
{:else}—{/if}
