<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { activeConditions, exhaustionCondition, exhaustionEffect, loadConditions, setCondition, type Condition } from '../lib/conditions.svelte'
  import { nameOf, t, tf } from '../lib/labels'
  import { d20, endConcentration, exhaustionLevel, signed, testDice, testPenalty } from '../lib/rules'
  import { layout } from '../lib/layout.svelte'
  import BoxHeader from '../lib/BoxHeader.svelte'
  import Reference from '../lib/Reference.svelte'
  import RollLink from '../lib/RollLink.svelte'

  // What the character suffers: conditions, exhaustion, and what it concentrates on. The pencil opens
  // their form (components/ConditionsForm). In the side column a box with its heading on top; among
  // the vitals, over the tabs (below 768px), a low one like theirs, the concentration a tag too.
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
</script>

<!-- Lucide's x (ISC) -->
{#snippet cross()}
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
{/snippet}

{#snippet save()}
  <RollLink formula={d20(conSave, penalty, dice)} label={t('Character.ConcentrationSave')} type="save" {dice}>{signed(conSave)}</RollLink>
{/snippet}

{#snippet tag(condition: Condition, remove: () => void, level?: number)}
  <li>
    <Reference entry={condition} />{#if level}<span class="level">{level}</span>{/if}
    <button aria-label={tf('Character.RemoveCondition', { name: nameOf(condition) })} title={t('Common.Remove')} onclick={remove}>{@render cross()}</button>
  </li>
{/snippet}

<section class="box conditions" class:framed={!layout.narrow}>
  <BoxHeader title={t('Character.Conditions')} form="conditions" />

  {#if conditions.length || exhaustion || (layout.narrow && data.concentrating)}
    <ul class="condition-tags">
      {#each conditions as condition (condition.key ?? condition.path)}
        {@render tag(condition, () => setCondition(character, condition, false))}
      {/each}
      <!-- with its level; its boxes are in the form -->
      {#if exhaustion}{@render tag(exhaustionCondition(), () => set(character, 'data.exhaustion', null), exhaustion)}{/if}
      {#if layout.narrow && data.concentrating}
        {@const spell = data.concentration || t('Character.Concentrating')}
        <li class="concentration-tag" title="{t('ActiveEffect.Concentration')}: {spell}. {t('Character.ConcentrationSaveHint')}">
          <!-- Lucide's focus (ISC) -->
          <svg class="focus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label={t('ActiveEffect.Concentration')}><circle cx="12" cy="12" r="3" /><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /></svg>
          <span class="spell">{spell}</span>
          <span class="save">{@render save()}</span>
          <button aria-label="{t('Character.EndConcentration')}: {spell}" title={t('Character.EndConcentration')} onclick={() => change(character, endConcentration)}>{@render cross()}</button>
        </li>
      {/if}
    </ul>
    {#if exhaustion}<small class="exhaustion-effect">{exhaustionEffect(snapshot)}</small>{/if}
  {:else}
    <p class="empty">{t('Character.NoConditions')}</p>
  {/if}

  <!-- Cast sets it for a Concentration spell, End or taking the combatant's Concentration status
       effect off ends it; the Constitution save after damage is rolled here, the DC left to the player -->
  {#if data.concentrating && !layout.narrow}
    <div class="line concentration">
      <strong>{t('ActiveEffect.Concentration')}</strong>
      <span class="spell">{data.concentration || t('Character.Concentrating')}</span>
      <span class="save">{t('Character.Save')} {@render save()}
        <button class="outline small" onclick={() => change(character, endConcentration)}>{t('Character.EndConcentration')}</button></span>
      <small>{t('Character.ConcentrationSaveHint')}</small>
    </div>
  {/if}
</section>
