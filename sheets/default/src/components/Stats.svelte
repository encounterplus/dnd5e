<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { inFeet, label, t, tf } from '../lib/labels'
  import { abilities, d20, signed, testDice, testPenalty, walkingSpeed } from '../lib/rules'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)
  const species = $derived(view.species?.name ? view.species : view.race)
  // what every D20 Test loses to Exhaustion (2024)
  const penalty = $derived(testPenalty(snapshot))
  // the dice every ability check adds (Guidance), initiative included
  const dice = $derived(testDice(snapshot, 'check'))
  // the walking speed, with what Exhaustion and too heavy armor take from it
  const { speed, exhausted, tooHeavy } = $derived(walkingSpeed(snapshot))
  // the equipped armor and shield (the transform's), for the hints below: display only
  const armor = $derived(snapshot.view.activeArmor as any)
  const shield = $derived(snapshot.view.activeShield as any)
  const trained = $derived<string[]>(view.armorProficiencies ?? [])
  // armor or a shield the character has no training with
  const untrained = $derived(!!trained.length && ((!!armor && !!armorKind(armor.type) && !trained.includes(armorKind(armor.type)!)) || (!!shield && !trained.includes('shield'))))
  // the other speeds, small under the walking one
  const otherSpeeds = $derived((['fly', 'swim', 'climb', 'burrow'] as const).filter((key) => species?.speed?.[key]).map((key) => `${label('Movement', key)} ${inFeet(species.speed[key])}`))

  /** The training an armor type needs (types.json Armor): light, medium or heavy; none known for plain `armor`. */
  function armorKind(type: string) {
    return type === 'lightArmor' ? 'light' : type === 'mediumArmor' ? 'medium' : type === 'heavyArmor' ? 'heavy' : undefined
  }
</script>

<!-- the six abilities, AC, initiative and speed in boxes of one size. Scores and overrides are edited in the panel the header's pencil
     opens (StatsForm); a name opens how its number is worked out (Breakdown) -->
<div class="sheet-stats">
  <div class="abilities">
    <!-- folded on a phone, only the short names and the modifiers, in one line (sheet.css) -->
    {#each abilities as key}
      {@const ability = view.abilities?.[key] ?? {}}
      <div class="ability">
        <BreakdownLabel class="label" of={{ kind: 'ability', key }}><span class="full">{label('Ability', key)}</span><span class="short">{label('AbilityAbbr', key)}</span></BreakdownLabel>
        <span class="modifier"><RollLink formula={d20(ability.checkBonus ?? ability.modifier, penalty, dice)} label={label('Ability', key)} type="check">{signed(ability.modifier)}</RollLink></span>
        <span class="score">{ability.value ?? 8}</span>
      </div>
    {/each}
    <!-- the shield; marked, with a note under it, when the equipped armor or shield isn't one the
         character is trained with -->
    <div class="armor-class" class:untrained title={untrained ? t('Character.ArmorUntrained') : undefined}>
      <div class="ac-shield">
        <span class="value">{view.ac ?? 10}</span>
        <BreakdownLabel class="label" of={{ kind: 'ac' }}>{t('Common.ArmorClass')}</BreakdownLabel>
      </div>
      {#if untrained}<small class="stat-note">{t('Character.ArmorUntrainedShort')}</small>{/if}
    </div>
    <div class="stat box">
      <BreakdownLabel class="label" of={{ kind: 'initiative' }}>{t('Common.Initiative')}</BreakdownLabel>
      <span class="value"><RollLink formula={d20(view.initiativeBonus, penalty, dice)} label={t('Common.Initiative')} type="check" {dice}>{signed(view.initiativeBonus)}</RollLink></span>
    </div>
    <!-- the walking speed, less Exhaustion's and too heavy armor's; the other speeds under it -->
    <div class="stat box speed" class:reduced={exhausted || tooHeavy}>
      <BreakdownLabel class="label" of={{ kind: 'speed' }}>{t('Common.Speed')}</BreakdownLabel>
      <span class="value">{speed} <small>{t('Common.Feet')}</small></span>
      {#if exhausted || tooHeavy}
        <small class="stat-note">{[exhausted ? tf('Character.ExhaustionSpeed', { speed: exhausted }) : '', tooHeavy ? t('Character.HeavyArmorSpeed') : ''].filter(Boolean).join(' · ')}</small>
      {/if}
      {#if otherSpeeds.length || species?.speed?.hover || species?.speed?.other}
        <small class="stat-note">{[...otherSpeeds, species?.speed?.hover ? label('Movement', 'hover') : '', species?.speed?.other].filter(Boolean).join(', ')}</small>
      {/if}
    </div>
  </div>
</div>
