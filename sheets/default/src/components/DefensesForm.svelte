<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { conditionImmunities, setImmunity, type Condition } from '../lib/conditions.svelte'
  import { nameOf, t } from '../lib/labels'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'
  import Panel from '../lib/Panel.svelte'

  // The form of the defenses, the panel their box's pencil opens: the fields of the app's form
  // (forms/character.json); those that modifiers add are shown ticked, from the view.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const view = $derived(snapshot.view.data)

  async function toggleImmunity(condition: Condition, event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const on = box.checked
    // refused: the box goes back to what's stored
    if (!await setImmunity(character, condition, on)) box.checked = !on
  }
</script>

<Panel name="defenses" title={t('Character.Defenses')}>
  <fieldset class="panel-form" disabled={locked}>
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
