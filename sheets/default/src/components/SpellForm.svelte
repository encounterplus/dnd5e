<script lang="ts">
  import type { Character } from '../lib/character'
  import { t } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import EnumField from '../lib/EnumField.svelte'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'

  // A spell's form, open under its row: the fields of the app's (forms/partials/character-spell.json),
  // by its conditions. Prepared and the class it's cast with are the row's. A new level moves the
  // spell under that level's heading, its form open.
  let { character, path }: { character: Character, path: string } = $props()

  // as stored: the row's has the uses its formula gives over it
  const spell = $derived.by<any>(() => {
    void $character
    return character.get(path) ?? {}
  })
  const timed = $derived(!spell.durationType || spell.durationType === 'concentration')
</script>

<EntryForm>
  <div class="fields">
    <Field {character} path={`${path}.name`} label={t('Common.Name')} />
    <EnumField {character} path={`${path}.level`} label={t('Common.Level')} set="SpellLevel" />
    <EnumField {character} path={`${path}.school`} label={t('Spell.School')} set="SpellSchool" />
    <Field {character} path={`${path}.descr`} label={t('Common.Description')} type="markdown" />
  </div>

  <h4>{t('Spell.CastingTime')}</h4>
  <div class="fields">
    <Field {character} path={`${path}.activation.time`} label={t('Common.Time')} type="number" min={0} placeholder="1" />
    <EnumField {character} path={`${path}.activation.unit`} label={t('Common.Unit')} set="ActivationUnit" />
    {#if spell.activation?.unit === 'reaction'}
      <Field {character} path={`${path}.activation.condition`} label={t('Common.Condition')} />
    {/if}
    <EnumField {character} path={`${path}.rangeType`} label={t('Common.Range')} set="SpellRange" />
    {#if !spell.rangeType}
      <Field {character} path={`${path}.range`} label={t('Common.Range')} unit={t(spell.rangeUnits === 'miles' ? 'Common.Miles' : 'Common.Feet')} type="number" min={0} step="any" />
    {/if}
    <EnumField {character} path={`${path}.durationType`} label={t('Spell.Duration')} set="SpellDuration" />
    {#if timed}
      <Field {character} path={`${path}.duration`} label={t('Common.Time')} type="number" min={0} />
      <EnumField {character} path={`${path}.durationUnit`} label={t('Common.Unit')} set="SpellDurationUnit" />
    {/if}
    <EnumField {character} path={`${path}.areaEffectShape`} label={t('Spell.AreaEffect')} set="AreaEffectShape" />
    {#if spell.areaEffectShape}
      <Field {character} path={`${path}.areaEffectSize`} label={t('AreaEffect.Size')} unit={t('Common.Feet')} type="number" min={0} step="any" />
    {/if}
    <EnumSet {character} path={`${path}.components`} label={t('Spell.Components')} set="SpellComponent" />
    {#if spell.components?.includes('M')}
      <Field {character} path={`${path}.componentsDetail`} label={t('SpellComponent.Material')} />
    {/if}
  </div>

  <h4>{t('Spell.Effect')}</h4>
  <div class="fields">
    <EnumField {character} path={`${path}.attackType`} label={t('Spell.AttackType')} set="Attack" />
    <EnumField {character} path={`${path}.saveAbility`} label={t('Spell.SaveAbility')} set="Ability" />
    <Field {character} path={`${path}.damage`} label={t('Common.Damage')} placeholder={'@{cantripDice}d10'} />
    {#if spell.damage}
      <EnumField {character} path={`${path}.damageType`} label={t('Item.DamageType')} set="Damage" />
      <Field {character} path={`${path}.higherLevelDamage`} label={t('Spell.HigherLevelDamage')} placeholder="1d6" />
    {/if}
    <Field {character} path={`${path}.extraDamage`} label={t('Spell.ExtraDamage')} placeholder="4d6" />
    {#if spell.extraDamage}
      <EnumField {character} path={`${path}.extraDamageType`} label={t('Spell.ExtraDamageType')} set="Damage" />
      <Field {character} path={`${path}.higherLevelExtraDamage`} label={t('Spell.HigherLevelExtraDamage')} placeholder="1d6" />
    {/if}
    <Field {character} path={`${path}.healing`} label={t('Spell.Healing')} placeholder="2d8 + @abilityModifier" />
    {#if spell.healing}
      <Field {character} path={`${path}.higherLevelHealing`} label={t('Spell.HigherLevelHealing')} placeholder="2d8" />
    {/if}
  </div>

  <h4>{t('Character.Spellcasting')}</h4>
  <div class="fields">
    <Field {character} path={`${path}.alwaysPrepared`} label={t('Character.AlwaysPrepared')} type="switch" />
    <Field {character} path={`${path}.countsAsKnownSpell`} label={t('Spell.CountsAsKnown')} type="switch" on />
    <Field {character} path={`${path}.ritual`} label={t('Spell.Ritual')} type="switch" />
    {#if spell.ritual}
      <Field {character} path={`${path}.castOnlyAsRitual`} label={t('Spell.CastOnlyAsRitual')} type="switch" />
    {/if}
    <!-- uses of its own, to cast it without a slot (Mystic Arcanum) -->
    <Field {character} path={`${path}.limitedUse.maxUses`} label={t('Action.MaxUses')} placeholder="@data.proficiencyBonus" />
    {#if spell.limitedUse?.maxUses}
      <EnumField {character} path={`${path}.limitedUse.resetOn`} label={t('Action.ResetOn')} set="limitedUseResetType" />
    {/if}
    <!-- in the Actions tab too: unset, attack spells and damage cantrips (lib/spellcasting) -->
    <EnumField {character} path={`${path}.showInActions`} label={t('Spell.ShowInActions')} set="ShowInActions" blank={t('Spell.ShowInActionsAutomatic')} />
  </div>
</EntryForm>
