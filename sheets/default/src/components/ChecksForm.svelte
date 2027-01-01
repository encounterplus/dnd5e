<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { label, skillsByName, t } from '../lib/labels'
  import { givenModes } from '../lib/breakdown'
  import { abilities } from '../lib/rules'
  import EnumField from '../lib/EnumField.svelte'
  import Field from '../lib/Field.svelte'
  import ListField from '../lib/ListField.svelte'
  import Panel from '../lib/Panel.svelte'

  // The form of the saving throws or the skills, the panel their box's pencil opens: for each, what
  // the app's form has (forms/partials/character-ability.json, character-skill.json): the
  // proficiency, a bonus of another kind, a total that replaces the worked-out one, the mark for
  // Advantage or Disadvantage and, for a skill, the ability it uses; then the situational ones, a
  // line each. Empty fields show what stands without them, from the view.
  let { character, snapshot, locked, kind }: { character: Character, snapshot: CharacterSnapshot, locked: boolean, kind: 'saves' | 'skills' } = $props()

  const view = $derived(snapshot.view.data)
  const title = $derived(t(kind === 'saves' ? 'Character.SavingThrows' : 'Character.Skills'))

  const situational = $derived(kind === 'saves' ? 'data.savingThrow' : 'data.skill')
  const example = $derived(t(kind === 'saves' ? 'Character.SituationalSavePlaceholder' : 'Character.SituationalSkillPlaceholder'))

  const rows = $derived(kind === 'saves'
    ? abilities.map((key) => ({ key, name: label('Ability', key), path: `data.abilities.${key}.savingThrow`, shown: view.abilities?.[key]?.savingThrow }))
    : skillsByName().map((key) => ({ key, name: label('Skill', key), path: `data.skills.${key}`, shown: view.skills?.[key] })))

  /** What an empty menu stands for: what the view has while nothing is stored (a trait's proficiency, the skill's own ability). */
  function standing(path: string, set: string, shown: string | undefined, otherwise: string) {
    return !snapshot || character.get(path) || !shown ? otherwise : label(set, shown)
  }
</script>

<Panel name={kind} {title}>
  <fieldset class="panel-form" disabled={locked}>
    <div class="check-fields {kind}">
      <!-- the columns' names; each field has its own, with the row's, for a screen reader -->
      <div class="check-row head" aria-hidden="true">
        <span class="name"></span>
        {#if kind === 'skills'}<span class="label">{t('Common.Ability')}</span>{/if}
        <span class="label">{t('Character.ProficiencyLevel')}</span>
        <span class="label">{t('Character.OtherBonus')}</span>
        <span class="label">{t('Character.Override')}</span>
        <span class="label">{t('Character.RollModeShort')}</span>
      </div>
      {#each rows as { key, name, path, shown } (key)}
        <div class="check-row">
          <span class="name">{name}</span>
          {#if kind === 'skills'}
            <EnumField {character} path={`${path}.ability`} label={`${name}: ${t('Common.Ability')}`} set="Ability" names="AbilityAbbr"
              blank={standing(`${path}.ability`, 'AbilityAbbr', shown?.ability, t('Common.Default'))} />
          {/if}
          <EnumField {character} path={`${path}.proficiency`} label={`${name}: ${t('Character.ProficiencyLevel')}`} set="ProficiencyLevel"
            blank={standing(`${path}.proficiency`, 'ProficiencyLevel', shown?.proficiency, '—')} />
          <Field {character} path={`${path}.otherBonus`} label={`${name}: ${t('Character.OtherBonus')}`} type="number" step={1} placeholder="0" />
          <Field {character} path={`${path}.bonus`} label={`${name}: ${t('Character.Override')}`} type="number" step={1} placeholder={String(shown?.bonus ?? 0)} />
          <!-- None only where a trait, an item or the armor gives a mark to hide (or it's stored:
               EnumField lists that); the dash is nothing set by hand -->
          <EnumField {character} path={`${path}.rollMode`} label={`${name}: ${t('Character.RollMode')}`} set={givenModes(snapshot, `${path}.rollMode`).length ? 'D20ModeChoice' : 'D20Mode'} names="D20ModeAbbr" />
        </div>
      {/each}
    </div>
    <p class="hint">{t('Character.ChecksFormHint')} {t('Character.RollModeHint')}</p>
    <div class="fields situational-fields">
      <ListField {character} path={`${situational}Advantages`} label={t('Character.SituationalAdvantage')} placeholder={example} lines />
      <ListField {character} path={`${situational}Disadvantages`} label={t('Character.SituationalDisadvantage')} lines />
      <p class="hint wide">{t('Character.SituationalHint')}</p>
    </div>
  </fieldset>
</Panel>
