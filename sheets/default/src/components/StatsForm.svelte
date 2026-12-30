<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import { abilities } from '../lib/rules'
  import EnumField from '../lib/EnumField.svelte'
  import Field from '../lib/Field.svelte'
  import Panel from '../lib/Panel.svelte'
  import Appearance from './Appearance.svelte'

  // The form of the numbers at the top of the sheet, the panel the header's pencil opens: the
  // ability scores (forms/partials/character-ability.json) and the values that replace the
  // worked-out Armor Class, initiative and proficiency bonus, then what the worked-out initiative and
  // Armor Class count in (forms/character.json), and the switch that leaves out the modifiers of
  // items and features (the entity's attribute, as the app's form has it), and last the sheet's look. Empty fields show what
  // stands without them, from the view.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const view = $derived(snapshot.view.data)
  const overrides = $derived([
    { path: 'data.ac', name: t('Common.ArmorClass'), shown: view.ac ?? 10 },
    { path: 'data.initiativeBonus', name: t('Common.Initiative'), shown: view.initiativeBonus ?? 0 },
    { path: 'data.proficiencyBonus', name: t('Monster.ProficiencyBonus'), shown: view.proficiencyBonus ?? 2 }
  ])

  /** What an empty menu stands for: what the view has while nothing is stored (Alert's proficiency). */
  function standing(path: string, set: string, shown: string | undefined) {
    return !snapshot || character.get(path) || !shown ? '—' : label(set, shown)
  }
</script>

<Panel name="stats" title={t('Entity.Character')}>
  <fieldset class="panel-form" disabled={locked}>
    <div class="check-fields scores">
      <!-- the columns' names; each field has its own, with the row's, for a screen reader -->
      <div class="check-row head" aria-hidden="true">
        <span class="name"></span>
        <span class="label">{t('Character.BaseScore')}</span>
        <span class="label">{t('Character.OtherBonus')}</span>
        <span class="label">{t('Character.Override')}</span>
      </div>
      {#each abilities as key (key)}
        {@const name = label('Ability', key)}
        {@const path = `data.abilities.${key}`}
        <div class="check-row">
          <span class="name">{name}</span>
          <Field {character} path={`${path}.base`} label={`${name}: ${t('Character.BaseScore')}`} type="number" min={1} max={30} step={1} placeholder="8" />
          <Field {character} path={`${path}.otherBonus`} label={`${name}: ${t('Character.OtherBonus')}`} type="number" step={1} placeholder="0" />
          <Field {character} path={`${path}.value`} label={`${name}: ${t('Character.Override')}`} type="number" min={1} max={30} step={1} placeholder={String(view.abilities?.[key]?.value ?? 8)} />
        </div>
      {/each}
    </div>
    <p class="hint">{t('Character.ChecksFormHint')}</p>

    <h3>{t('Character.Overrides')}</h3>
    <div class="fields">
      {#each overrides as { path, name, shown } (path)}
        <Field {character} {path} label={name} type="number" step={1} placeholder={String(shown)} />
      {/each}
    </div>
    <p class="hint">{t('Character.OverridesFormHint')}</p>

    <h3>{t('Character.CalculatedValues')}</h3>
    <div class="fields">
      <EnumField {character} path="data.initiativeProficiency" label={t('Character.InitiativeProficiency')} set="ProficiencyLevel"
        blank={standing('data.initiativeProficiency', 'ProficiencyLevel', view.initiativeProficiency)} />
      <Field {character} path="data.unarmoredAC" label={t('Character.UnarmoredAC')} type="number" step={1} placeholder={String(view.unarmoredAC ?? 10)} />
    </div>
    <p class="hint">{t('Character.CalculatedFormHint')}</p>

    <h3>{t('Common.Modifiers')}</h3>
    <div class="fields">
      <Field {character} path="attributes.ignoreModifiers" label={t('Character.IgnoreModifiers')} type="switch" />
    </div>
    <p class="hint">{t('Character.IgnoreModifiersHint')}</p>

    <Appearance {character} {snapshot} />
  </fieldset>
</Panel>
