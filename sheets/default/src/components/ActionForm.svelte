<script lang="ts">
  import type { Character } from '../lib/character'
  import { t } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import EnumField from '../lib/EnumField.svelte'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'

  // An action's form, open under its row: the character's own, or one an item, a feature, a trait or
  // a feat grants, at the path it's stored at. The fields of the app's form
  // (forms/partials/character-action.json), by its conditions, read from the stored action: the row's
  // has the transform's numbers over it. The steps by level (uses, @scale) stay in the app's form.
  let { character, path, pool }: { character: Character, path: string, pool: boolean } = $props()

  const action = $derived.by<any>(() => {
    void $character
    return character.get(path) ?? {}
  })
  const uses = $derived(action.limitedUse ?? {})
  const limited = $derived(!!(uses.maxUses || uses.maxUsesByLevel?.length))
  // an item's action spends the item; a trait's or a feat's waits for the character's level (a class
  // feature's for the feature's)
  const ofItem = $derived(path.startsWith('data.items['))
  const waits = $derived(path.startsWith('data.species.') || path.startsWith('data.feats['))
  /** Stores its time, which picks its panel: one with no unit is in Other Actions. */
  function setTime(unit: string) {
    const at = `${path}.activation`
    if (!unit) return character.apply([{ op: 'remove', path: `${at}.unit` }, { op: 'remove', path: `${at}.time` }])
    const time = unit === 'minute' || unit === 'hour' ? action.activation?.time ?? 1 : 1
    return character.apply([{ op: 'set', path: `${at}.unit`, value: unit }, { op: 'set', path: `${at}.time`, value: time }])
  }

  // whether others spent its uses by its name when the form opened: renaming it lets go of them
  // svelte-ignore state_referenced_locally
  const wasPool = pool
</script>

<EntryForm hint={t('Character.ActionFormHint')}>
  <div class="fields">
    <Field {character} path={`${path}.name`} label={t('Common.Name')} />
    <EnumField {character} path={`${path}.activation.unit`} label={t('Common.Time')} set="ActivationUnit" none={t('Common.Other')} write={setTime} />
    {#if action.activation?.unit === 'minute' || action.activation?.unit === 'hour'}
      <Field {character} path={`${path}.activation.time`} label={t('Common.Count')} type="number" min={0} placeholder="1" />
    {/if}
    <Field {character} path={`${path}.range`} label={t('Common.Range')} unit={t('Common.Feet')} placeholder="5" />
    {#if waits}
      <Field {character} path={`${path}.minLevel`} label={t('GrantedSpell.MinLevel')} type="number" min={1} max={20} placeholder="1" />
    {/if}
    {#if wasPool}
      <p class="hint wide">{t('Character.PoolNameHint')}</p>
    {/if}
    <Field {character} path={`${path}.descr`} label={t('Common.Description')} type="markdown" />
  </div>

  <h4>{t('Spell.Effect')}</h4>
  <div class="fields">
    <EnumField {character} path={`${path}.ability`} label={t('Common.Ability')} set="Ability" />
    <EnumField {character} path={`${path}.attackType`} label={t('Action.AttackType')} set="Attack" />
    <Field {character} path={`${path}.attack`} label={t('Item.AttackBonus')} placeholder="@abilityModifier + @proficiency" />
    <Field {character} path={`${path}.savingThrow`} label={t('Action.SavingThrowDC')} placeholder="8 + @abilityModifier + @proficiency" />
    {#if action.savingThrow}
      <EnumField {character} path={`${path}.saveAbility`} label={t('Action.SaveAbility')} set="Ability" />
    {/if}
    <Field {character} path={`${path}.damage`} label={t('Common.Damage')} placeholder="1d8 + @abilityModifier" />
    <EnumField {character} path={`${path}.damageType`} label={t('Item.DamageType')} set="Damage" />
    <Field {character} path={`${path}.extraDamage`} label={t('Spell.ExtraDamage')} placeholder="1d6" />
    {#if action.extraDamage}
      <EnumField {character} path={`${path}.extraDamageType`} label={t('Spell.ExtraDamageType')} set="Damage" />
    {/if}
    <Field {character} path={`${path}.healing`} label={t('Spell.Healing')} placeholder="1d10 + @classLevel" />
    {#if action.healing}
      <Field {character} path={`${path}.selfHealing`} label={t('Action.SelfHealing')} type="switch" />
    {/if}
    <Field {character} path={`${path}.roll`} label={t('Action.Roll')} placeholder="1d6" />
    {#if action.damage}
      <EnumSet {character} path={`${path}.damageTypes`} label={t('Action.DamageTypes')} set="Damage" />
    {/if}
  </div>

  <h4>{t('Character.Uses')}</h4>
  <div class="fields">
    {#if !uses.maxUsesByLevel?.length}
      <Field {character} path={`${path}.limitedUse.maxUses`} label={t('Action.MaxUses')} placeholder="@data.proficiencyBonus" />
    {/if}
    {#if limited}
      <EnumField {character} path={`${path}.limitedUse.resetOn`} label={t('Action.ResetOn')} set="limitedUseResetType" />
      {#if uses.resetOn === 'longRest'}
        <Field {character} path={`${path}.limitedUse.shortRestRegain`} label={t('Action.ShortRestRegain')} type="number" min={0} />
        <Field {character} path={`${path}.limitedUse.shortRestFromLevel`} label={t('Action.ShortRestFromLevel')} type="number" min={1} max={20} />
      {/if}
    {/if}
    <EnumField {character} path={`${path}.restAction`} label={t('Action.RestAction')} set="limitedUseResetType" />
    <Field {character} path={`${path}.usesFrom`} label={t('Action.UsesFrom')} />
    {#if action.usesFrom}
      <Field {character} path={`${path}.usesCost`} label={t('Action.UsesCost')} type="number" min={1} placeholder="1" />
    {/if}
    {#if ofItem}
      <Field {character} path={`${path}.charges`} label={t('Action.Charges')} type="number" min={0} />
      <Field {character} path={`${path}.consumes`} label={t('Action.Consumes')} type="switch" />
    {/if}
  </div>
</EntryForm>
