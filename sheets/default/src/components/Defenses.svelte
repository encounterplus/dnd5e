<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import { layout } from '../lib/layout.svelte'
  import BoxHeader from '../lib/BoxHeader.svelte'

  // What the character withstands, beside the hit points for the damage taken: its resistances,
  // immunities and vulnerabilities. The pencil opens their form (components/DefensesForm).
  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  // entered in the form or added by modifiers; only those the character has, the free text last
  const damageList = (keys: string[] | undefined) => (keys ?? []).map((key) => label('Damage', key))
  const defenses = $derived([
    { title: t('Monster.Resistances'), values: damageList(view.damageResistances) },
    { title: t('Monster.Immunities'), values: [...damageList(view.damageImmunities), ...(view.conditionImmunities ?? [])] },
    { title: t('Monster.Vulnerabilities'), values: damageList(view.damageVulnerabilities) },
    { title: '', values: view.defensesOther ? [view.defensesOther] : [] }
  ].filter((group) => group.values.length))
</script>

<section class="box defense-box" class:framed={layout.tablet}>
  <BoxHeader title={t('Character.Defenses')} form="defenses" />
  {#if defenses.length}
    <div class="defense-list">
      {#each defenses as { title, values }}
        <span>{#if title}<strong>{title}</strong>{' '}{/if}{values.join(', ')}</span>
      {/each}
    </div>
  {:else}
    <p class="empty">{t('Character.NoDefenses')}</p>
  {/if}
</section>
