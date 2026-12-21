<script lang="ts">
  import type { Character } from '../lib/character'
  import { t } from '../lib/labels'
  import EnumSet from '../lib/EnumSet.svelte'
  import Field from '../lib/Field.svelte'
  import ListField from '../lib/ListField.svelte'
  import Panel from '../lib/Panel.svelte'

  // The form of the proficiencies and training, the panel their box's pencil opens: the fields of
  // the app's form (forms/character.json). The tools are free text, as nothing lists them all; a
  // tool the character carries is proficient when it's named here.
  let { character, locked }: { character: Character, locked: boolean } = $props()
</script>

<Panel name="proficiencies" title={t('Character.Proficiencies')}>
  <fieldset class="panel-form" disabled={locked}>
    <div class="fields">
      <EnumSet {character} path="data.armorProficiencies" label={t('Class.Armor')} set="Armor" />
      <EnumSet {character} path="data.weaponProficiencies" label={t('Class.Weapons')} set="Weapon" />
      <div class="wide"><Field {character} path="data.weaponProficienciesOther" label={t('Character.WeaponsOther')} /></div>
      <ListField {character} path="data.toolProficiencies" label={t('Class.Tools')} placeholder={t('Character.ToolsPlaceholder')} />
      <p class="hint wide">{t('Character.ToolsFormHint')}</p>
      <EnumSet {character} path="data.languages" label={t('Monster.Languages')} set="Language" />
      <div class="wide"><Field {character} path="data.languagesOther" label={t('Character.LanguagesOther')} /></div>
    </div>
  </fieldset>
</Panel>
