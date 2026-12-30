<script lang="ts">
  import type { Character } from '../lib/character'
  import { t } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import EnumField from '../lib/EnumField.svelte'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'
  import EntryBonuses from './EntryBonuses.svelte'

  // An item's form, open under its row: the fields of the app's (forms/partials/character-item.json),
  // shown for the same types. What the row already edits (quantity, equipped, the charges spent, the
  // mastery) isn't repeated, and its actions and spells stay in the app's form.
  let { character, item, path }: { character: Character, item: any, path: string } = $props()

  const armor = $derived(['armor', 'lightArmor', 'mediumArmor', 'heavyArmor', 'shield'].includes(item.type))
  const weapon = $derived(['weapon', 'meleeWeapon', 'rangedWeapon'].includes(item.type))
  const ammunition = $derived(item.type === 'ammunition')
  const tool = $derived(item.type === 'tool' || item.type === 'instrument')
</script>

<EntryForm hint={t('Character.ItemFormHint')}>
  <div class="fields">
    <Field {character} path={`${path}.name`} label={t('Common.Name')} />
    <EnumField {character} path={`${path}.type`} label={t('Common.Type')} set="ItemType" />
    {#if weapon || (armor && item.type !== 'shield')}
      <Field {character} path={`${path}.typeDetail`} label={t('Common.TypeDetail')} />
    {/if}
    <EnumField {character} path={`${path}.rarity`} label={t('Item.Rarity')} set="ItemRarity" />
    <Field {character} path={`${path}.weight`} label={t('Common.Weight')} unit={t('Common.Pounds')} type="number" min={0} step="any" />
    <Field {character} path={`${path}.value`} label={t('Item.Value')} unit={t('Common.Currency.gp')} type="number" min={0} step="any" />
    <Field {character} path={`${path}.descr`} label={t('Common.Description')} type="markdown" />
  </div>

  {#if armor}
    <h4>{t('Item.ArmorProperties')}</h4>
    <div class="fields">
      <Field {character} path={`${path}.ac`} label={t('Common.ArmorClass')} type="number" />
      <Field {character} path={`${path}.acBonus`} label={t('Item.ACBonus')} type="number" />
      <Field {character} path={`${path}.str`} label={t('Item.STRRequirement')} type="number" min={0} />
      <Field {character} path={`${path}.stealth`} label={t('Item.StealthCheckDisadvantage')} type="switch" />
    </div>
  {/if}

  {#if weapon || ammunition}
    <h4>{t('Item.WeaponProperties')}</h4>
    <div class="fields">
      <Field {character} path={`${path}.dmg1`} label={t('Common.Damage')} placeholder="1d8" />
      {#if item.properties?.includes('versatile')}
        <Field {character} path={`${path}.dmg2`} label={t('Item.DamageVersatile')} placeholder="1d10" />
      {/if}
      <EnumField {character} path={`${path}.dmgType`} label={t('Item.DamageType')} set="Damage" />
      <Field {character} path={`${path}.range`} label={t('Item.Range')} unit={t('Common.Feet')} placeholder={item.type === 'rangedWeapon' ? '80/320' : '5'} />
      <EnumField {character} path={`${path}.weaponCategory`} label={t('Item.WeaponCategory')} set="Weapon" />
      <EnumField {character} path={`${path}.mastery`} label={t('Item.Mastery')} set="ItemMastery" />
      <Field {character} path={`${path}.attackBonus`} label={t('Item.AttackBonus')} type="number" />
      <Field {character} path={`${path}.damageBonus`} label={t('Item.DamageBonus')} type="number" />
      <Field {character} path={`${path}.extraDamage`} label={t('Item.ExtraDamage')} placeholder="2d6" />
      {#if item.extraDamage}
        <EnumField {character} path={`${path}.extraDamageType`} label={t('Item.ExtraDamageType')} set="Damage" />
      {/if}
      {#if weapon}
        <EnumField {character} path={`${path}.proficiency`} label={t('Character.ProficientWeapon')} set="WeaponProficiency" />
        <EnumField {character} path={`${path}.attackAbility`} label={t('Character.AttackAbility')} set="Ability" />
        <Field {character} path={`${path}.hideAttack`} label={t('Item.HideAttack')} type="switch" />
      {/if}
      <EnumSet {character} path={`${path}.properties`} label={t('Item.Properties')} set="ItemProperty" />
    </div>
  {/if}

  {#if tool}
    <h4>{t('Item.ToolProperties')}</h4>
    <div class="fields">
      <EnumField {character} path={`${path}.toolAbility`} label={t('Common.Ability')} set="Ability" />
      <EnumField {character} path={`${path}.proficiency`} label={t('Character.ProficientWeapon')} set="WeaponProficiency" />
    </div>
  {/if}

  <h4>{t('Item.OtherProperties')}</h4>
  <div class="fields">
    <Field {character} path={`${path}.charges`} label={t('Item.Charges')} type="number" min={0} />
    {#if item.charges}
      <Field {character} path={`${path}.recharge`} label={t('Item.Recharge')} />
    {/if}
    <Field {character} path={`${path}.attunement`} label={t('Item.RequiresAttunement')} type="switch" />
    {#if item.attunement}
      <Field {character} path={`${path}.attunementDetail`} label={t('Item.AttunementDetail')} />
    {/if}
    <Field {character} path={`${path}.container`} label={t('Item.Container')} type="switch" />
    {#if item.container}
      <Field {character} path={`${path}.capacity`} label={t('Item.ContainerCapacity')} unit={t('Common.Pounds')} type="number" min={0} placeholder={t('Common.Unlimited')} />
      <Field {character} path={`${path}.ignoreWeight`} label={t('Item.IgnoreWeight')} type="switch" />
    {/if}
  </div>

  <EntryBonuses {character} {path} hint={t('Character.ItemBonusesHint')} />
</EntryForm>
