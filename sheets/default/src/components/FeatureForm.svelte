<script lang="ts">
  import type { Character } from '../lib/character'
  import { nameOf, t, tf } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import EnumField from '../lib/EnumField.svelte'
  import Field from '../lib/Field.svelte'
  import EntryBonuses from './EntryBonuses.svelte'

  // The form of a class feature, a species trait or a feat, open under it: its name, its text and
  // its simple settings, as the app's forms have them (class-feature.json, species-trait.json,
  // character-feat.json), and its bonuses, with those of its chosen options (a trait has only
  // those). The actions and spells it grants and the options themselves stay in the app's form.
  let { character, path, kind }: { character: Character, path: string, kind: 'feature' | 'trait' | 'feat' } = $props()

  const entry = $derived.by<any>(() => {
    void $character
    return character.get(path) ?? {}
  })
</script>

<EntryForm hint={t('Character.FeatureFormHint')}>
  <div class="fields">
    <Field {character} path={`${path}.name`} label={t('Common.Name')} />
    {#if kind === 'feature'}
      <Field {character} path={`${path}.level`} label={t('Common.Level')} type="number" min={1} max={20} placeholder="1" />
      <Field {character} path={`${path}.prerequisite`} label={t('ClassFeature.Prerequisite')} />
      <EnumField {character} path={`${path}.spellChoice`} label={t('ClassFeature.SpellChoice')} set="SpellLevel" />
    {:else}
      <EnumField {character} path={`${path}.spellcastingAbility`} label={t('Trait.SpellcastingAbility')} set="Ability" />
    {/if}
    {#if entry.options?.length}
      <Field {character} path={`${path}.multipleChoice`} label={t('Trait.MultipleChoice')} type="switch" />
    {/if}
    <Field {character} path={`${path}.${kind === 'feat' ? 'descr' : 'text'}`} label={t('Common.Description')} type="markdown" />
  </div>

  {#if kind !== 'trait'}<EntryBonuses {character} {path} ofClass={kind === 'feature'} />{/if}
  {#each entry.options ?? [] as option, index}
    {#if option.chosen}
      <EntryBonuses {character} path={`${path}.options[${index}]`} title={tf('Character.BonusesOf', { name: nameOf(option) })} ofClass={kind === 'feature'} />
    {/if}
  {/each}
</EntryForm>
