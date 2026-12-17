<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'

  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  const senseKeys = ['blindsight', 'darkvision', 'tremorsense', 'truesight'] as const
  const senses = $derived(senseKeys.filter((key) => view.senses?.[key]).map((key) => `${label('Sense', key)} ${view.senses[key]} ft.`))

  // the training lists, as the 2024 sheet's Equipment Training & Proficiencies; edited in the form
  const training = $derived([
    { title: t('Class.Armor'), values: (view.armorProficiencies ?? []).map((key: string) => label('Armor', key)) },
    { title: t('Class.Weapons'), values: (view.weaponProficiencies ?? []).map((key: string) => label('Weapon', key)) },
    { title: t('Class.Tools'), values: view.toolProficiencies ?? [] },
    { title: t('Monster.Languages'), values: (view.languages ?? []).map((key: string) => label('Language', key)) }
  ])
</script>

<section class="box senses">
  <h3>{t('Common.Senses')}</h3>
  <dl class="passives">
    <div><dt>{t('Sense.PassivePerception')}</dt><dd>{view.passivePerception ?? 10}</dd></div>
    <div><dt>{t('Sense.PassiveInvestigation')}</dt><dd>{view.passiveInvestigation ?? 10}</dd></div>
    <div><dt>{t('Sense.PassiveInsight')}</dt><dd>{view.passiveInsight ?? 10}</dd></div>
  </dl>
  {#if senses.length || view.senses?.other}
    <p>{[...senses, view.senses?.other].filter(Boolean).join(', ')}</p>
  {/if}
</section>

<section class="box proficiencies">
  <h3>{t('Character.Proficiencies')}</h3>
  {#each training as { title, values }}
    <p><strong>{title}</strong> {values.length ? values.join(', ') : '—'}</p>
  {/each}
</section>
