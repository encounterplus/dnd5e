<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { activeConditions, exhaustionCondition, exhaustionEffect, loadConditions, setCondition, type Condition } from '../lib/conditions.svelte'
  import { label, nameOf, t, tf } from '../lib/labels'
  import { d20, endConcentration, exhaustionLevel, signed, testDice, testPenalty } from '../lib/rules'
  import BoxHeader from '../lib/BoxHeader.svelte'
  import Reference from '../lib/Reference.svelte'
  import RollLink from '../lib/RollLink.svelte'

  // What the character suffers and withstands: conditions, exhaustion, what it concentrates on, and
  // its resistances, immunities and vulnerabilities. The pencil opens their form (components/ConditionsForm).
  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)

  loadConditions()
  const conditions = $derived(activeConditions(snapshot))

  // what every D20 Test loses to Exhaustion (2024)
  const penalty = $derived(testPenalty(snapshot))
  const exhaustion = $derived(exhaustionLevel(snapshot))

  // the Constitution saving throw, which keeps concentration after damage, with the dice every save
  // adds (Bless)
  const conSave = $derived(view.abilities?.con?.savingThrow?.bonus as number | undefined)
  const dice = $derived(testDice(snapshot, 'save'))

  // entered in the form or added by modifiers; only those the character has
  const damageList = (keys: string[] | undefined) => (keys ?? []).map((key) => label('Damage', key))
  const defenses = $derived([
    { title: t('Monster.Resistances'), values: damageList(view.damageResistances) },
    { title: t('Monster.Immunities'), values: [...damageList(view.damageImmunities), ...(view.conditionImmunities ?? [])] },
    { title: t('Monster.Vulnerabilities'), values: damageList(view.damageVulnerabilities) },
    { title: t('Character.Defenses'), values: view.defensesOther ? [view.defensesOther] : [] }
  ].filter((group) => group.values.length))
</script>

{#snippet tag(condition: Condition, remove: () => void, level?: number)}
  <li>
    <Reference entry={condition} />{#if level}<span class="level">{level}</span>{/if}
    <button aria-label={tf('Character.RemoveCondition', { name: nameOf(condition) })} title={t('Common.Remove')} onclick={remove}>
      <!-- Lucide's x (ISC) -->
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
    </button>
  </li>
{/snippet}

<section class="box conditions">
  <BoxHeader title={t('Character.ConditionsAndDefenses')} form="conditions" />

  {#if conditions.length || exhaustion}
    <ul class="condition-tags">
      {#each conditions as condition (condition.key ?? condition.path)}
        {@render tag(condition, () => setCondition(character, condition, false))}
      {/each}
      <!-- with its level; its boxes are in the form -->
      {#if exhaustion}{@render tag(exhaustionCondition(), () => set(character, 'data.exhaustion', null), exhaustion)}{/if}
    </ul>
    {#if exhaustion}<small class="exhaustion-effect">{exhaustionEffect(snapshot)}</small>{/if}
  {:else}
    <p class="empty">{t('Character.NoConditions')}</p>
  {/if}

  <!-- Cast sets it for a Concentration spell, End or taking the combatant's Concentration status
       effect off ends it; the Constitution save after damage is rolled here, the DC left to the player -->
  {#if data.concentrating}
    <div class="line concentration">
      <strong>{t('ActiveEffect.Concentration')}</strong>
      <span class="spell">{data.concentration || t('Character.Concentrating')}</span>
      <span class="save">{t('Character.Save')}
        <RollLink formula={d20(conSave, penalty, dice)} label={t('Character.ConcentrationSave')} type="save" {dice}>{signed(conSave)}</RollLink>
        <button class="outline small" onclick={() => change(character, endConcentration)}>{t('Character.EndConcentration')}</button></span>
      <small>{t('Character.ConcentrationSaveHint')}</small>
    </div>
  {/if}

  {#if defenses.length}
    <div class="line defense-list">
      {#each defenses as { title, values }}
        <span><strong>{title}</strong> {values.join(', ')}</span>
      {/each}
    </div>
  {/if}
</section>
