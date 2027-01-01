<script lang="ts">
  import type { Character } from '../lib/character'
  import { label, properties, t, tf } from '../lib/labels'
  import { openSection } from '../lib/section.svelte'
  import { levelOf, noEffect, noHit, noRange, spellRange, type ActionSpell } from '../lib/spellcasting'
  import CastButton from '../lib/CastButton.svelte'
  import EditButton from '../lib/EditButton.svelte'
  import Reference from '../lib/Reference.svelte'
  import SpellHit from '../lib/SpellHit.svelte'
  import SpellRolls from '../lib/SpellRolls.svelte'

  // A spell's row among the actions: the spell itself, not a copy, so its rolls and Cast are the
  // Spells tab's. `cost` is what casting it takes of what grants it, `caster` the class it's cast
  // with when there are more.
  let { character, entry, cost = '', caster = '' }: { character: Character, entry: ActionSpell, cost?: string, caster?: string } = $props()

  const spell = $derived(entry.spell)
  const effect = $derived(entry.effect)
  const uses = $derived.by(() => {
    const most = Number(spell.limitedUse?.maxUses) || 0
    return most ? `${t('Character.Uses')} ${Math.max(0, most - (Number(spell.limitedUse.numberUsed) || 0))}/${most}` : ''
  })
</script>

<tbody>
  <tr>
    <td>
      <strong><Reference entry={spell} /></strong>
      <small>{properties(
        levelOf(spell) ? t('Entity.Spell') : t('SpellLevel.Cantrip'),
        levelOf(spell) ? tf('Character.LevelN', { level: spell.level }) : '',
        spell.durationType === 'concentration' ? label('SpellDuration', spell.durationType) : '',
        entry.ownPath ? caster : spell.source, cost, uses
      )}</small>
    </td>
    <td class:none={noRange(spell)}>{spellRange(spell)}</td>
    <td class:none={noHit(effect)}><SpellHit {effect} /></td>
    <td class="effect" class:none={noEffect(effect)}><SpellRolls {effect} />{#if noEffect(effect)}—{/if}</td>
    <!-- Cast where the Spells tab has it. The character's own is edited there; a granted one with
         what grants it, its Cast still in line with the others -->
    <td class="narrow">
      <div class="row-actions" class:no-edit={!entry.ownPath}>
        <CastButton name={spell.name ?? ''} options={entry.options} oncast={(option) => entry.cast(character, option)} />
        {#if entry.ownPath}
          <EditButton name={spell.name} path={entry.ownPath} onopen={() => openSection('spells')} />
        {/if}
      </div>
    </td>
  </tr>
</tbody>
