<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import { passives, senses } from '../lib/rules'
  import Field from '../lib/Field.svelte'
  import Panel from '../lib/Panel.svelte'

  // The form of the senses, the panel their box's pencil opens: the fields of the app's form
  // (forms/character.json, forms/partials/senses.json). A passive score set here replaces the
  // worked-out one. Empty fields show what stands without them, from the view.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const view = $derived(snapshot.view.data)
</script>

<Panel name="senses" title={t('Common.Senses')}>
  <fieldset class="panel-form" disabled={locked}>
    <div class="fields">
      {#each passives as { key, name } (key)}
        <Field {character} path={`data.${key}`} label={t(name)} type="number" step={1} placeholder={String(view[key] ?? 10)} />
      {/each}
    </div>
    <p class="hint">{t('Character.PassivesFormHint')}</p>

    <h3>{t('Character.SpecialSenses')}</h3>
    <div class="fields">
      {#each senses as key (key)}
        <Field {character} path={`data.senses.${key}`} label={label('Sense', key)} unit={t('Common.Feet')} type="number" min={0} step="any" placeholder={view.senses?.[key] ? String(view.senses[key]) : '—'} />
      {/each}
      <div class="wide"><Field {character} path="data.senses.other" label={t('Sense.Other')} /></div>
    </div>
    <p class="hint">{t('Character.SensesFormHint')}</p>
  </fieldset>
</Panel>
