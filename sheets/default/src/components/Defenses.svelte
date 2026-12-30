<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import { layout } from '../lib/layout.svelte'
  import BoxHeader from '../lib/BoxHeader.svelte'

  // What the character withstands, beside the hit points for the damage taken: its resistances,
  // immunities and vulnerabilities, each kind behind its shield, one after another to keep the box
  // low. The pencil opens their form (components/DefensesForm), which names them.
  let { snapshot }: { snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)

  // entered in the form or added by modifiers; only those the character has, the free text last
  const damageList = (keys: string[] | undefined) => (keys ?? []).map((key) => label('Damage', key))
  const defenses = $derived([
    { kind: 'resistance', title: t('Monster.Resistances'), values: damageList(view.damageResistances) },
    { kind: 'immunity', title: t('Monster.Immunities'), values: [...damageList(view.damageImmunities), ...(view.conditionImmunities ?? [])] },
    { kind: 'vulnerability', title: t('Monster.Vulnerabilities'), values: damageList(view.damageVulnerabilities) },
    { kind: '', title: '', values: view.defensesOther ? [view.defensesOther] : [] }
  ].filter((group) => group.values.length))
</script>

<!-- Lucide's shield (ISC): half filled halves the damage, filled takes it all, crossed is weak to it -->
{#snippet shield(kind: string, title: string)}
  <span class="shield-icon {kind}" role="img" aria-label={title} {title}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path fill={kind === 'immunity' ? 'currentColor' : 'none'} d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      {#if kind === 'resistance'}<path fill="currentColor" d="M12 22V2c-.27 0-.54.09-.76.28C9.5 3.8 7 5 5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94z" />{/if}
      {#if kind === 'vulnerability'}<path d="m14.5 9.5-5 5" /><path d="m9.5 9.5 5 5" />{/if}
    </svg>
  </span>
{/snippet}

<section class="box defense-box" class:framed={layout.tablet}>
  <BoxHeader title={t('Character.Defenses')} form="defenses" />
  {#if defenses.length}
    <div class="defense-list">
      {#each defenses as { kind, title, values }}
        <!-- the shield stays on the first one's line -->
        <span class="defense-group"><span class="first">{#if kind}{@render shield(kind, title)}{/if}{values[0]}{values.length > 1 ? ',' : ''}</span>{' '}{values.slice(1).join(', ')}</span>{' '}
      {/each}
    </div>
  {:else}
    <p class="empty">{t('Character.NoDefenses')}</p>
  {/if}
</section>
