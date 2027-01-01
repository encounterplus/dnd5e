<script lang="ts">
  import { label, t, tf } from './labels'
  import type { Effect } from './rolls'
  import RollLink from './RollLink.svelte'

  // A spell's damage (and the extra part of another type: Ice Storm's cold) and healing rolls at
  // its own level, nothing without any; Cast's card has them at the level cast at.
  let { effect }: { effect: Effect } = $props()
</script>

{#if effect.damage}
  <span class="effect-roll">
    <RollLink formula={effect.damage} label={tf('Common.NameDamage', { name: effect.name })} type="damage">{effect.damage}</RollLink>
    {#if effect.damageType}<small>{label('Damage', effect.damageType)}</small>{/if}
  </span>
{/if}
{#if effect.extraDamage}
  <span class="effect-roll">
    <RollLink formula={effect.extraDamage} label={tf('Common.NameDamage', { name: effect.name })} type="damage">{effect.extraDamage}</RollLink>
    {#if effect.extraDamageType}<small>{label('Damage', effect.extraDamageType)}</small>{/if}
  </span>
{/if}
{#if effect.healing}
  <span class="effect-roll">
    <RollLink formula={effect.healing} label={tf('Common.NameHealing', { name: effect.name })} type="heal">{effect.healing}</RollLink>
    <small>{t('Spell.Healing')}</small>
  </span>
{/if}
