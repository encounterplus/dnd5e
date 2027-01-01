<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { breakdown, breakdownTitle, type Part } from '../lib/breakdown'
  import { dialogs, type DialogName } from '../lib/dialogs.svelte'
  import { t } from '../lib/labels'
  import { ignoresModifiers } from '../lib/rules'
  import Panel from '../lib/Panel.svelte'

  // How a number is worked out, the panel its name opens (lib/BreakdownLabel): its parts with where
  // they come from, the total, and what its roll adds. Edit goes on to the form that has its values.
  let { snapshot, locked }: { snapshot: CharacterSnapshot, locked: boolean } = $props()

  let panel: Panel

  const of = $derived(dialogs.breakdown)
  const sections = $derived(breakdown(snapshot, of))
  // the panel's form that has its values: none for what's edited on the sheet itself (the maximum hit
  // points) or in the app's form (the Speed is the species', a caster's ability the class's)
  const forms: Partial<Record<typeof of.kind, DialogName>> = {
    ability: 'stats', ac: 'stats', initiative: 'stats', proficiency: 'stats', save: 'saves', skill: 'skills', passive: 'senses'
  }
  const form = $derived(forms[of.kind])

  async function edit() {
    const next = form ?? null
    await panel.close()
    dialogs.open = next
  }
</script>

{#snippet row({ name, value, note, unused }: Part)}
  <div class:unused>
    <dt>{name}{#if note}<small>{note}</small>{/if}</dt>
    <dd>{#if unused}<s>{value}</s>{:else}{value}{/if}</dd>
  </div>
{/snippet}

<Panel bind:this={panel} name="breakdown" title={breakdownTitle(of)}>
  <div class="breakdown">
    {#each sections as { title, parts, totals, rolls, modes, hint }}
      {#if title}<h3>{title}</h3>{/if}
      <dl>
        {#each parts as part}{@render row(part)}{/each}
        {#each totals as { name, value, note }, index}
          <div class="total" class:first={!index}><dt>{name}{#if note}<small>{note}</small>{/if}</dt><dd>{value}</dd></div>
        {/each}
      </dl>
      {#if rolls?.length}
        <p class="label">{t('Character.AddedToRolls')}</p>
        <dl>{#each rolls as part}{@render row(part)}{/each}</dl>
      {/if}
      {#if modes?.length}
        <p class="label">{t('Character.RollMode')}</p>
        <dl>{#each modes as part}{@render row(part)}{/each}</dl>
        <p class="hint">{t('Character.RollModeReminder')}</p>
      {/if}
      {#if hint}<p class="hint">{hint}</p>{/if}
    {/each}
    {#if ignoresModifiers(snapshot)}<p class="hint">{t('Character.ModifiersIgnored')}</p>{/if}
    {#if form && !locked}
      <button class="outline small" onclick={edit}>{t('Character.EditValues')}</button>
    {/if}
  </div>
</Panel>
