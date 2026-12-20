<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'

  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  const senseKeys = ['blindsight', 'darkvision', 'tremorsense', 'truesight'] as const
  const senses = $derived(senseKeys.filter((key) => view.senses?.[key]).map((key) => `${label('Sense', key)} ${view.senses[key]} ft.`))

  // the training lists, as the 2024 sheet's Equipment Training & Proficiencies; edited in the form
  // the training lists, as the 2024 sheet's Equipment Training & Proficiencies, each with its free
  // text after it (named weapons, other languages); edited in the form
  const training = $derived([
    { title: t('Class.Armor'), values: (view.armorProficiencies ?? []).map((key: string) => label('Armor', key)) },
    { title: t('Class.Weapons'), values: [...(view.weaponProficiencies ?? []).map((key: string) => label('Weapon', key)), view.weaponProficienciesOther].filter(Boolean) },
    { title: t('Class.Tools'), values: view.toolProficiencies ?? [] },
    { title: t('Monster.Languages'), values: [...(view.languages ?? []).map((key: string) => label('Language', key)), view.languagesOther].filter(Boolean) }
  ])

  // resistances, immunities and vulnerabilities, entered in the form; only those the character has
  const damageList = (keys: string[] | undefined) => (keys ?? []).map((key) => label('Damage', key))
  const defenses = $derived([
    { title: t('Monster.Resistances'), values: damageList(view.damageResistances) },
    { title: t('Monster.Immunities'), values: [...damageList(view.damageImmunities), ...(view.conditionImmunities ?? [])] },
    { title: t('Monster.Vulnerabilities'), values: damageList(view.damageVulnerabilities) }
  ].filter((group) => group.values.length))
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

{#if defenses.length || view.defensesOther}
  <section class="box defenses-box">
    <h3>{t('Character.Defenses')}</h3>
    {#each defenses as { title, values }}
      <p><strong>{title}</strong> {values.join(', ')}</p>
    {/each}
    {#if view.defensesOther}<p>{view.defensesOther}</p>{/if}
  </section>
{/if}

<section class="box proficiencies">
  <h3>{t('Character.Proficiencies')}</h3>
  {#each training as { title, values }}
    <p><strong>{title}</strong> {values.length ? values.join(', ') : '—'}</p>
  {/each}
</section>
