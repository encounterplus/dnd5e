<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import BoxHeader from '../lib/BoxHeader.svelte'

  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  // the training lists, as the 2024 sheet's Equipment Training & Proficiencies, each with its free
  // text after it (named weapons, other languages)
  const training = $derived([
    { title: t('Class.Armor'), values: (view.armorProficiencies ?? []).map((key: string) => label('Armor', key)) },
    { title: t('Class.Weapons'), values: [...(view.weaponProficiencies ?? []).map((key: string) => label('Weapon', key)), view.weaponProficienciesOther].filter(Boolean) },
    { title: t('Class.Tools'), values: view.toolProficiencies ?? [] },
    { title: t('Monster.Languages'), values: [...(view.languages ?? []).map((key: string) => label('Language', key)), view.languagesOther].filter(Boolean) }
  ])
</script>

<section class="box framed proficiencies">
  <BoxHeader title={t('Character.Proficiencies')} form="proficiencies" />
  {#each training as { title, values }}
    <p><strong>{title}</strong> {values.length ? values.join(', ') : '—'}</p>
  {/each}
</section>
