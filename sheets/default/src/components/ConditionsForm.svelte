<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { addCondition, exhaustionEffect, immuneTo, listedConditions, offeredConditions, setCondition, type Condition } from '../lib/conditions.svelte'
  import { set } from '../lib/change'
  import { nameOf, t } from '../lib/labels'
  import Panel from '../lib/Panel.svelte'
  import Pips from '../lib/Pips.svelte'

  // The form of the conditions, the panel their box's pencil opens. The conditions to choose from: the
  // ones the token shows too, then the library's others and the player's own; an immunity is noted,
  // never in the way.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const flags = $derived(snapshot.model.data.conditions as Record<string, boolean | undefined> | undefined)
  const others = $derived(offeredConditions(snapshot))

  let name = $state('')

  async function toggle(condition: Condition, event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const on = box.checked
    // refused: the box goes back to what's stored
    if (!await setCondition(character, condition, on)) box.checked = !on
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

<Panel name="conditions" title={t('Character.Conditions')}>
  <fieldset class="panel-form condition-form" disabled={locked}>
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
  </fieldset>
</Panel>
