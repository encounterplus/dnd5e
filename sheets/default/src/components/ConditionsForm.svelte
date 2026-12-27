<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { addCondition, conditionImmunities, exhaustionEffect, immuneTo, listedConditions, loadConditions, offeredConditions, setCondition, setImmunity, type Condition } from '../lib/conditions.svelte'
  import { set } from '../lib/change'
  import { nameOf, t } from '../lib/labels'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'
  import Panel from '../lib/Panel.svelte'
  import Pips from '../lib/Pips.svelte'

  // The form of the conditions and defenses, the panel their box's pencil opens. The conditions to
  // choose from: the ones the token shows too, then the library's others and the player's own; an
  // immunity is noted, never in the way. The defenses are the fields of the app's form
  // (forms/character.json); those that modifiers add are shown ticked, from the view.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const flags = $derived(snapshot.model.data.conditions as Record<string, boolean | undefined> | undefined)
  const view = $derived(snapshot.view.data)
  const others = $derived(offeredConditions(snapshot))

  let name = $state('')

  async function toggle(condition: Condition, event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const on = box.checked
    // refused: the box goes back to what's stored
    if (!await setCondition(character, condition, on)) box.checked = !on
  }

  async function toggleImmunity(condition: Condition, event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const on = box.checked
    if (!await setImmunity(character, condition, on)) box.checked = !on
  }

  async function add(event: SubmitEvent) {
    event.preventDefault()
    if (name.trim() && await addCondition(character, snapshot, name)) name = ''
  }
</script>

{#snippet choice(condition: Condition, on: boolean)}
  <label>
    <input type="checkbox" checked={on} onchange={(event) => toggle(condition, event)}>
    <span>{nameOf(condition)}{#if immuneTo(snapshot, condition)}{' '}<small>{t('Character.ImmuneTo')}</small>{/if}</span>
  </label>
{/snippet}

<Panel name="conditions" title={t('Character.ConditionsAndDefenses')}>
  <fieldset class="panel-form condition-form" disabled={locked}>
    <h3>{t('Character.Conditions')}</h3>
    <div class="condition-list">
      {#each listedConditions() as condition (condition.key)}
        {@render choice(condition, !!flags?.[condition.key!])}
      {/each}
    </div>

    <div class="exhaustion">
      <span>{t('Character.Exhaustion')}</span>
      <Pips value={snapshot.model.data.exhaustion} boxes={6} shape="square" label={t('Character.Exhaustion')} onchange={(count) => set(character, 'data.exhaustion', count || null)} />
      <small>{exhaustionEffect(snapshot)}</small>
    </div>

    <h3>{t('Character.OtherConditions')}</h3>
    {#if others.length}
      <div class="condition-list">
        {#each others as condition (condition.path ?? condition.reference ?? condition.name)}
          {@render choice(condition, !!condition.path)}
        {/each}
      </div>
    {/if}
    <form onsubmit={add}>
      <input type="text" aria-label={t('Character.OwnCondition')} placeholder={t('Character.OwnConditionPlaceholder')} bind:value={name}>
      <button class="outline">{t('Common.Add')}</button>
    </form>
    <p class="hint">{t('Character.OtherConditionsHint')}</p>

    <h3>{t('Character.Defenses')}</h3>
    <div class="fields">
      <EnumSet {character} path="data.damageResistances" label={t('Monster.DamageResistances')} set="Damage" granted={view.damageResistances} />
      <EnumSet {character} path="data.damageImmunities" label={t('Monster.DamageImmunities')} set="Damage" granted={view.damageImmunities} />
      <EnumSet {character} path="data.damageVulnerabilities" label={t('Monster.DamageVulnerabilities')} set="Damage" granted={view.damageVulnerabilities} />
      <div class="field wide" role="group" aria-label={t('Monster.ConditionImmunities')}>
        <span class="label">{t('Monster.ConditionImmunities')}</span>
        <div class="field-set">
          {#each conditionImmunities(snapshot) as condition (condition.key ?? condition.name)}
            <label class:granted={condition.granted} title={condition.granted ? t('Modifier.Granted') : undefined}>
              <input type="checkbox" checked={condition.stored || condition.granted} disabled={condition.granted} onchange={(event) => toggleImmunity(condition, event)}>
              {nameOf(condition)}
            </label>
          {/each}
        </div>
      </div>
      <div class="wide"><Field {character} path="data.defensesOther" label={t('Character.DefensesOther')} /></div>
    </div>
  </fieldset>
</Panel>
