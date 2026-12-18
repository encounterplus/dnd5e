<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, ordinal, properties, t, tf } from '../lib/labels'
  import { addFromLibrary, copyKeys } from '../lib/library'
  import { d20, signed } from '../lib/rules'
  import Markdown from '../lib/Markdown.svelte'
  import Pips from '../lib/Pips.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  // each casting class's attack and DC (the transform's spellCasters)
  const casters = $derived<any[]>((snapshot.view.spellCasters as any[]) ?? [])
  // the spells with their description as HTML (the transform's sheet.spells), in stored order
  const resolved = $derived(sheetList(snapshot, 'spells'))

  // the spells the character's items, species traits and feats grant (the transform's
  // grantedSpells), by source
  const granted = $derived<any[]>((snapshot.view.grantedSpells as any[]) ?? [])
  const grantedBySource = $derived.by(() => {
    const bySource = new Map<string, any[]>()
    for (const spell of granted) bySource.set(spell.source ?? '', [...(bySource.get(spell.source ?? '') ?? []), spell])
    return [...bySource.entries()]
  })

  const levels = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const slotLevels = $derived(levels.filter((level) => (data.spellSlots?.[level]?.available ?? 0) > 0))

  /** The spells by level, cantrips first; each with the index it is stored at. */
  const groups = $derived.by(() => {
    const byLevel = new Map<number, { spell: any, index: number }[]>()
    ;(data.spells ?? []).forEach((stored, index) => {
      const spell = { ...(resolved[index] ?? {}), ...stored }
      const level = Number(stored.level ?? 0) || 0
      byLevel.set(level, [...(byLevel.get(level) ?? []), { spell, index }])
    })
    return [...byLevel.entries()].sort(([a], [b]) => a - b)
  })

  let editing = $state(false)

  function levelTitle(level: number) {
    return level ? tf('Character.LevelSpells', { level: ordinal(level) }) : t('Character.Cantrips')
  }

  /** Casting time, range and duration, as short as the 2024 sheet's spell table. */
  function castingTime(spell: any) {
    const activation = spell.activation
    if (!activation?.unit) return '—'
    return `${activation.time && activation.time !== 1 ? `${activation.time} ` : ''}${label('ActivationUnit', activation.unit)}`
  }

  function range(spell: any) {
    if (spell.rangeType) return label('SpellRange', spell.rangeType)
    return spell.range ? `${spell.range} ${spell.rangeUnits === 'miles' ? 'mi.' : 'ft.'}` : '—'
  }
</script>

<!-- spellcasting: each class's ability, attack and DC; the slots, ticked as spent; the spells by
     level with what the 2024 sheet's list shows -->
<section class="box spellcasting">
  <div class="box-header">
    <h3>{t('Character.Spellcasting')}</h3>
    <button class="outline small" aria-pressed={editing} onclick={() => (editing = !editing)}>{t(editing ? 'Common.Done' : 'Character.EditSlots')}</button>
  </div>
  {#each casters as caster}
    <div class="caster">
      <strong>{caster.name}</strong>
      {#if caster.spellcastingAbility}<span>{label('Ability', caster.spellcastingAbility)}</span>{/if}
      <span>{t('Character.SpellAttack')} <RollLink formula={d20(caster.spellAttack)} label={t('Character.SpellAttack')} type="attack">{signed(caster.spellAttack)}</RollLink></span>
      <span>{t('Character.SpellSaveDC')} <strong>{caster.spellDC ?? 10}</strong></span>
    </div>
  {:else}
    <p class="empty">{t('Character.NoSpellcasting')}</p>
  {/each}

  {#if editing}
    <!-- what the classes give; the form's Spell Slots -->
    <div class="slot-editor">
      {#each levels as level}
        <label>
          <span class="label">{ordinal(level)}</span>
          <input type="number" min="0" placeholder="—" use:EP.field={{ store: character, path: `data.spellSlots.${level}.available` }}>
        </label>
      {/each}
      <label>
        <span class="label">{t('Character.PactMagic')}</span>
        <input type="number" min="0" placeholder="—" use:EP.field={{ store: character, path: 'data.pactMagic.available' }}>
      </label>
      <label>
        <span class="label">{t('Character.PactLevel')}</span>
        <input type="number" min="1" max="9" placeholder="—" use:EP.field={{ store: character, path: 'data.pactMagic.level' }}>
      </label>
    </div>
  {:else if slotLevels.length || data.pactMagic?.available}
    <div class="slots">
      {#each slotLevels as level}
        {@const slots = data.spellSlots?.[level] ?? {}}
        <div class="slot-level">
          <span class="label">{ordinal(level)}</span>
          <Pips value={slots.used} boxes={slots.available ?? 0} shape="square" label={levelTitle(level)}
            onchange={(count) => set(character, `data.spellSlots.${level}.used`, count)} />
        </div>
      {/each}
      {#if data.pactMagic?.available}
        <div class="slot-level">
          <span class="label">{t('Character.PactMagic')}{data.pactMagic.level ? ` (${ordinal(data.pactMagic.level)})` : ''}</span>
          <Pips value={data.pactMagic.used} boxes={data.pactMagic.available} shape="square" label={t('Character.PactMagic')}
            onchange={(count) => set(character, 'data.pactMagic.used', count)} />
        </div>
      {/if}
    </div>
  {/if}
</section>

<section class="box">
  <div class="box-header">
    <h3>{t('Entity.Spell.many')}</h3>
    <button class="outline small" onclick={() => addFromLibrary(character, 'data.spells', 'Spell', copyKeys.Spell)}>{t('Character.AddSpell')}</button>
  </div>
  {#each groups as [level, entries]}
    <h4>{levelTitle(level)}</h4>
    <div class="table-responsive">
      <table class="spells">
        <thead>
          <tr>
            {#if level}<th class="narrow" title={t('Character.Prepared')}>{t('Character.PreparedShort')}</th>{/if}
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Time')}</th>
            <th>{t('Common.Range')}</th>
            <th class="narrow"></th>
          </tr>
        </thead>
        <tbody>
          {#each entries as { spell, index }}
            <tr>
              {#if level}
                <td class="narrow">
                  {#if spell.alwaysPrepared}
                    <span class="always" title={t('Character.AlwaysPrepared')}>●</span>
                  {:else}
                    <input type="checkbox" aria-label={t('Character.Prepared')} use:EP.field={{ store: character, path: `data.spells[${index}].prepared` }}>
                  {/if}
                </td>
              {/if}
              <td>
                <details>
                  <summary><strong><Reference entry={spell} /></strong>
                    <small>{properties(spell.school ? label('SpellSchool', spell.school) : '', spell.durationType === 'concentration' ? t('SpellDuration.Concentration') : '', spell.ritual ? t('Spell.Ritual') : '', spell.source)}</small>
                  </summary>
                  <Markdown html={spell.descrHTML} />
                </details>
              </td>
              <td>{castingTime(spell)}</td>
              <td>{range(spell)}</td>
              <td class="narrow"><RemoveButton name={spell.name} onremove={() => character.remove(`data.spells[${index}]`)} /></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="empty">{t('Character.NoSpells')}</p>
  {/each}
</section>

<!-- what each granted spell takes: the item's charges (Cast spends them), uses of its own, or
     nothing (at will); its DC and attack are the source's, else the character's -->
{#if granted.length}
  <section class="box">
    <h3>{t('Character.GrantedSpells')}</h3>
    {#each grantedBySource as [source, spells] (source)}
      <h4>{source}</h4>
      <div class="table-responsive">
        <table class="spells granted">
          <thead>
            <tr>
              <th>{t('Common.Name')}</th>
              <th>{t('Common.Time')}</th>
              <th>{t('Common.Range')}</th>
              <th>{t('Character.HitDC')}</th>
              <th>{t('GrantedSpell.Cost')}</th>
            </tr>
          </thead>
          {#each spells as spell (spell.path)}
            <tbody>
              <tr>
                <td>
                  <strong><Reference entry={spell} /></strong>
                  <small>{properties(spell.level ? tf('Character.LevelN', { level: spell.level }) : t('SpellLevel.Cantrip'), spell.school ? label('SpellSchool', spell.school) : '')}</small>
                </td>
                <td>{castingTime(spell)}</td>
                <td>{range(spell)}</td>
                <td>
                  {t('Character.SaveDC')} {spell.saveDC}
                  · <RollLink formula={d20(spell.attackBonus)} label={spell.name} type="attack">{signed(spell.attackBonus)}</RollLink>
                </td>
                <td class="cost">
                  {#if spell.charges && spell.sourcePath}
                    {@const left = (spell.sourceCharges ?? 0) - (spell.sourceChargesUsed ?? 0)}
                    <button class="outline small" disabled={left < spell.charges} title={tf('Character.CastCost', { count: spell.charges })}
                      onclick={() => character.increment(`${spell.sourcePath}.chargesUsed`, spell.charges).catch(() => {})}>{t('Character.Cast')}</button>
                    <small>{tf('Character.ChargesShort', { left, count: spell.sourceCharges ?? 0 })}</small>
                  {:else if spell.limitedUse?.maxUses}
                    <Pips value={spell.limitedUse.numberUsed} boxes={spell.limitedUse.maxUses} label={t('Character.Uses')}
                      onchange={(count) => set(character, `${spell.path}.limitedUse.numberUsed`, count)} />
                    {#if spell.limitedUse.resetOn}<small>{label('limitedUseResetType', spell.limitedUse.resetOn)}</small>{/if}
                  {:else}
                    {t('Character.AtWill')}
                  {/if}
                </td>
              </tr>
            </tbody>
          {/each}
        </table>
      </div>
    {/each}
  </section>
{/if}
