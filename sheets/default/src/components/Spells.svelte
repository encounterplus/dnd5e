<script lang="ts">
  import { layout } from '../lib/layout.svelte'
  import { ownSpells, type Character, type CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { isEditing, rowKey } from '../lib/editing.svelte'
  import { byName, inFeet, label, levelValues, ordinal, properties, t, tf } from '../lib/labels'
  import { addBlank, addFromLibrary, copyKeys } from '../lib/library'
  import { openedRows } from '../lib/opened.svelte'
  import { matches, searchableFrom } from '../lib/search'
  import { cast, type CastOption } from '../lib/casting'
  import { d20, itemQuantity, signed } from '../lib/rules'
  import { noEffect, noHit, noRange, slotLevels, spellcasting, spellRange } from '../lib/spellcasting'
  import CastButton from '../lib/CastButton.svelte'
  import EditButton from '../lib/EditButton.svelte'
  import ExpandToggle from '../lib/ExpandToggle.svelte'
  import HeaderButton from '../lib/HeaderButton.svelte'
  import ListFilter from '../lib/ListFilter.svelte'
  import Markdown from '../lib/Markdown.svelte'
  import Pips from '../lib/Pips.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'
  import RollLink from '../lib/RollLink.svelte'
  import SpellHit from '../lib/SpellHit.svelte'
  import SpellRolls from '../lib/SpellRolls.svelte'
  import SpellForm from './SpellForm.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  // the casting classes, the slots, and what each spell does and how it's cast (lib/spellcasting)
  const { casters, granted, penalty, dice, slotData, ownEffect, grantedEffect, castable, ownOptions, grantedOptions } = $derived(spellcasting(snapshot))

  // the spells the character's items, species traits, feats and class features grant (the transform's
  // grantedSpells), by source: an item, a trait or a feat of the same name are separate sources; within one by level,
  // cantrips first, then by name, as the character's own
  const grantedBySource = $derived.by(() => {
    const bySource = new Map<string, { source: string, kind: string, spells: any[] }>()
    for (const spell of granted) {
      if (!matches(spell.name, search)) continue
      const key = `${spell.sourceKind ?? ''}\u0000${spell.source ?? ''}`
      const group = bySource.get(key) ?? { source: spell.source ?? '', kind: kindLabel(spell.sourceKind), spells: [] as any[] }
      group.spells.push(spell)
      bySource.set(key, group)
    }
    for (const { spells } of bySource.values()) {
      spells.sort((a, b) => (Number(a.level ?? 0) || 0) - (Number(b.level ?? 0) || 0) || byName(a.name, b.name))
    }
    return [...bySource.entries()]
  })

  /** What a granted spell's source is, beside its name: Item, Feat, Class, or the species (Elf). */
  function kindLabel(kind: string | undefined) {
    switch (kind) {
      case 'item': return t('Entity.Item')
      case 'feat': return t('Entity.Feat')
      case 'class': return t('Entity.Class')
      case 'species': return snapshot.view.data.species?.name || snapshot.view.data.race?.name || t('Entity.Species')
      default: return ''
    }
  }

  // how many slots the classes give (the transform's), which a number the form stores replaces
  const worked = $derived.by<Record<string, number>>(() => {
    const slots = (snapshot.view.data as any)?.spellSlots ?? {}
    const table = (snapshot.view.spellSlotTable as any) ?? {}
    return { ...Object.fromEntries(slotLevels.map((level) => [level, slots[level]?.worked])), pact: table.pact, pactLevel: table.pactLevel }
  })
  const shownSlots = $derived(slotLevels.filter((level) => slotData.spellSlots[level].available > 0))

  /**
   * A casting class's cantrips and prepared spells against its table's row at its level (the
   * class's Cantrips and Prepared Spells columns), when it has one: only shown, never enforced.
   * Its spells are those whose source names it, and those with none for the first class; always
   * prepared ones and those that don't count as known (countsAsKnownSpell off) are left out. A
   * class that doesn't prepare spells counts all of its leveled ones.
   */
  function countsOf(caster: any, at: number) {
    const row = caster.spellcastingLevels?.[(Number(caster.level) || 1) - 1]
    if (!row || (row.cantrips === undefined && row.spells === undefined)) return null
    const mine = spells.map(({ spell }) => spell)
      .filter((spell) => !spell.alwaysPrepared && spell.countsAsKnownSpell !== false && (spell.source ? spell.source === caster.name : at === 0))
    return {
      cantrips: mine.filter((spell) => !Number(spell.level ?? 0)).length,
      cantripsMax: row.cantrips as number | undefined,
      prepared: mine.filter((spell) => Number(spell.level ?? 0) > 0 && (spell.prepared || !caster.prepareSpells)).length,
      preparedMax: row.spells as number | undefined
    }
  }

  // the Spellcasting box's table: a row per casting class
  const casterRows = $derived((casters as any[]).map((caster, at) => ({ caster, counts: countsOf(caster, at) })))
  const showCantrips = $derived(casterRows.some(({ counts }) => counts?.cantripsMax !== undefined))
  const showPrepared = $derived(casterRows.some(({ counts }) => counts?.preparedMax !== undefined))
  /** The last column's heading: the classes prepare their spells, know them, or some of each. */
  const preparedTitle = $derived.by(() => {
    const counted = casterRows.filter(({ counts }) => counts?.preparedMax !== undefined)
    if (counted.every(({ caster }) => caster.prepareSpells)) return 'Character.Prepared'
    return counted.some(({ caster }) => caster.prepareSpells) ? 'Entity.Spell.many' : 'Class.SpellsKnown'
  })

  /** Sets the class a spell is cast with (its source, as the form's), or none: the first class. */
  function setClass(path: string, event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value
    if (value) character.set(`${path}.source`, value).catch(() => {})
    else character.remove(`${path}.source`).catch(() => {})
  }

  // the character's own spells, with their description as HTML and their uses (lib/character)
  const spells = $derived(ownSpells(snapshot))

  // the name a spell had when its form was opened, by row: it keeps its place until the form is
  // closed, since a row that moves while it's being renamed takes the focus from the next field
  const heldNames = new Map<string, string>()

  function sortName(spell: any, path: string) {
    const row = rowKey(path)
    const name = spell.name ?? ''
    if (!isEditing(path)) {
      heldNames.delete(row)
      return name
    }
    if (!heldNames.has(row)) heldNames.set(row, name)
    return heldNames.get(row)
  }

  // the search field, once the lists are long: it covers the granted spells too. The counts above
  // take every spell, shown or not
  let searchText = $state('')
  const searchable = $derived(spells.length + granted.length >= searchableFrom)
  const search = $derived(searchable ? searchText.trim() : '')

  /** Shows every spell again: before one is added, which the search could hide. */
  const showAll = () => (searchText = '')

  /** The spells by level, cantrips first, and by name within one; each with the path it is stored at. */
  const groups = $derived.by(() => {
    const byLevel = new Map<number, { spell: any, path: string, name: string | undefined }[]>()
    for (const { spell, path } of spells) {
      // the one being edited stays, whatever it's renamed to
      if (!isEditing(path) && !matches(spell.name, search)) continue
      const level = Number(spell.level ?? 0) || 0
      byLevel.set(level, [...(byLevel.get(level) ?? []), { spell, path, name: sortName(spell, path) }])
    }
    for (const entries of byLevel.values()) entries.sort((a, b) => byName(a.name, b.name))
    return [...byLevel.entries()].sort(([a], [b]) => a - b)
  })

  let editing = $state(false)

  // the spells opened to show their description, by path
  const opened = openedRows()

  function levelTitle(level: number) {
    return level ? tf('Character.LevelSpells', levelValues(level)) : t('Character.Cantrips')
  }

  /** Casting time, range and duration, as short as the 2024 sheet's spell table. */
  function castingTime(spell: any) {
    const activation = spell.activation
    if (!activation?.unit) return '—'
    return `${activation.time && activation.time !== 1 ? `${activation.time} ` : ''}${label('ActivationUnit', activation.unit)}`
  }

  /**
   * What the table's columns leave out, for the opened row: the duration (the transform's, as the
   * spell page phrases it: Concentration, up to 10 Minutes), the components with the material's
   * details, and the area.
   */
  function facts(spell: any): { label: string, text: string }[] {
    const list: { label: string, text: string }[] = []
    const duration = String(spell.durationText ?? '').trim()
    if (duration) list.push({ label: t('Spell.Duration'), text: duration })
    if (spell.components?.length) {
      list.push({ label: t('Spell.Components'), text: `${spell.components.join(', ')}${spell.componentsDetail ? ` (${spell.componentsDetail})` : ''}` })
    }
    if (spell.areaEffectSize && spell.areaEffectShape) {
      list.push({ label: t('Spell.AreaEffect'), text: tf('Spell.AreaEffectOf', { size: inFeet(spell.areaEffectSize), shape: label('AreaEffectShape', spell.areaEffectShape) }) })
    }
    return list
  }
</script>

<!-- an opened spell, the character's or a granted one: what the columns leave out, then its
     description -->
{#snippet detail(spell: any, details: { label: string, text: string }[])}
  {#if details.length}
    <p class="spell-facts">
      {#each details as fact}<span><strong>{fact.label}:</strong> {fact.text}</span>{/each}
    </p>
  {/if}
  {#if spell.descrHTML?.trim()}<Markdown html={spell.descrHTML} />{/if}
{/snippet}

<!-- a level's slots and Pact Magic's, ticked as spent: in the Spellcasting box (every level, for
     casting at a higher one too) and beside the heading of the level's spells -->
{#snippet slotPips(level: number)}
  {@const slots = slotData.spellSlots[level]}
  <Pips value={slots.used} boxes={slots.available} shape="square" label={levelTitle(level)}
    onchange={(count) => set(character, `data.spellSlots.${level}.used`, count)} />
{/snippet}

{#snippet pactPips()}
  <Pips value={slotData.pactMagic.used} boxes={slotData.pactMagic.available} shape="square" label={t('Character.PactMagic')}
    onchange={(count) => set(character, 'data.pactMagic.used', count)} />
{/snippet}

<!-- spellcasting: each class's ability, attack and DC; the slots, ticked as spent; the spells by
     level with what the 2024 sheet's list shows -->
<section class="box spellcasting">
  <div class="box-header">
    <h3>{t('Character.Spellcasting')}</h3>
    <HeaderButton icon="edit" title={t('Character.EditSlots')} pressed={editing} onclick={() => (editing = !editing)} />
  </div>
  {#if casterRows.length}
    <!-- a row per class, so their numbers line up, its name opening how they're worked out (Breakdown); the counts' columns only when a class has them -->
    <div class="table-responsive">
      <table class="casters">
        <thead>
          <tr>
            <th>{t('Entity.Class')}</th>
            <th>{t('Common.Ability')}</th>
            <th>{t('Character.SpellAttack')}</th>
            <th title={t('Character.SpellSaveDC')}>{t('Character.SaveDC')}</th>
            {#if showCantrips}<th>{t('Character.Cantrips')}</th>{/if}
            {#if showPrepared}<th>{t(preparedTitle)}</th>{/if}
          </tr>
        </thead>
        <tbody>
          {#each casterRows as { caster, counts }, index}
            <tr>
              <td><strong><BreakdownLabel of={{ kind: 'caster', index, name: caster.name ?? '' }}>{caster.name}</BreakdownLabel></strong></td>
              <td>{caster.spellcastingAbility ? label(layout.narrow ? 'AbilityAbbr' : 'Ability', caster.spellcastingAbility) : '—'}</td>
              <td><RollLink formula={d20(caster.spellAttack, penalty, dice)} label={t('Character.SpellAttack')} type="attack" {dice}>{signed(caster.spellAttack)}</RollLink></td>
              <td><strong>{caster.spellDC ?? 10}</strong></td>
              <!-- how many it has of what its table allows at its level, marked when over -->
              {#if showCantrips}
                <td>{#if counts?.cantripsMax !== undefined}<strong class:over={counts.cantrips > counts.cantripsMax}>{counts.cantrips}/{counts.cantripsMax}</strong>{:else}—{/if}</td>
              {/if}
              {#if showPrepared}
                <td>{#if counts?.preparedMax !== undefined}<strong class:over={counts.prepared > counts.preparedMax}>{counts.prepared}/{counts.preparedMax}</strong>{:else}—{/if}</td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else}
    <p class="empty">{t('Character.NoSpellcasting')}</p>
  {/if}

  {#if editing}
    <!-- the form's Spell Slots: a number replaces what the classes give, shown when left empty -->
    <div class="slot-editor">
      {#each slotLevels as level}
        <label>
          <span class="label">{ordinal(level)}</span>
          <input type="number" min="0" placeholder={String(worked[level] || '—')} use:EP.field={{ store: character, path: `data.spellSlots.${level}.available` }}>
        </label>
      {/each}
      <label>
        <span class="label">{t('Character.PactMagic')}</span>
        <input type="number" min="0" placeholder={String(worked.pact || '—')} use:EP.field={{ store: character, path: 'data.pactMagic.available' }}>
      </label>
      <label>
        <span class="label">{t('Character.PactLevel')}</span>
        <input type="number" min="1" max="9" placeholder={String(worked.pactLevel || '—')} use:EP.field={{ store: character, path: 'data.pactMagic.level' }}>
      </label>
    </div>
  {:else if shownSlots.length || slotData.pactMagic.available}
    <div class="slots">
      {#each shownSlots as level}
        <div class="slot-level">
          <span class="label">{ordinal(level)}</span>
          {@render slotPips(level)}
        </div>
      {/each}
      {#if slotData.pactMagic.available}
        {@const pact = slotData.pactMagic}
        <div class="slot-level">
          <span class="label">{t('Character.PactMagic')}{pact.level ? ` (${ordinal(pact.level)})` : ''}</span>
          {@render pactPips()}
        </div>
      {/if}
    </div>
  {/if}
</section>

<section class="box">
  <div class="box-header">
    <h3>{t('Entity.Spell.many')}</h3>
    <HeaderButton icon="library" title={t('Character.AddSpell')} onclick={() => { showAll(); addFromLibrary(character, 'data.spells', 'Spell', copyKeys.Spell) }} />
    <HeaderButton icon="new" title={t('Character.NewSpell')} onclick={() => { showAll(); addBlank(character, 'data.spells', { level: 0 }) }} />
  </div>
  {#if searchable}
    <ListFilter bind:text={searchText} title={t('Character.SearchSpells')} />
  {/if}
  <!-- every level in one table, a heading row each, so the columns line up; a spell per tbody,
       its description in a row under it when opened, striped by spell within its level -->
  {#if groups.length}
    <div class="table-responsive">
      <table class="spells">
        <thead>
          <tr>
            <th class="check" title={t('Character.Prepared')}>{t('Character.PreparedShort')}</th>
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Time')}</th>
            <th>{t('Common.Range')}</th>
            <th>{t('Character.HitDC')}</th>
            <th>{t('Spell.Effect')}</th>
            <th class="narrow"></th>
            <th class="narrow"></th>
          </tr>
        </thead>
        {#each groups as [level, entries] (level)}
          <tbody class="heading">
            <tr>
              <th colspan="8">
                <div class="level-heading">
                  <span>{levelTitle(level)}</span>
                  {#if shownSlots.includes(level)}
                    <span class="heading-slots"><span class="label">{t('Character.Slots')}</span>{@render slotPips(level)}</span>
                  {/if}
                  <!-- Pact Magic's are all of one level, the first when none is set (lib/casting) -->
                  {#if slotData.pactMagic.available && level === (slotData.pactMagic.level ?? 1)}
                    <span class="heading-slots pact"><span class="label">{t('Character.PactMagic')}</span>{@render pactPips()}</span>
                  {/if}
                </div>
              </th>
            </tr>
          </tbody>
          {#each entries as { spell, path }, row (rowKey(path))}
            {@const form = isEditing(path)}
            {@const details = facts(spell)}
            {@const expandable = !!spell.descrHTML?.trim() || details.length > 0}
            {@const open = expandable && opened.has(path)}
            {@const base = ownEffect(spell)}
            <tbody class:odd={row % 2 === 0}>
              <tr class:open>
                <td class="check">
                  {#if !level}
                    <!-- cantrips are always ready -->
                  {:else if spell.alwaysPrepared}
                    <span class="always" title={t('Character.AlwaysPrepared')}>●</span>
                  {:else}
                    <input type="checkbox" aria-label={t('Character.Prepared')} use:EP.field={{ store: character, path: `${path}.prepared` }}>
                  {/if}
                </td>
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                <td class="name" class:expandable onclick={expandable ? (event) => opened.fromClick(event, path) : undefined}>
                  <div class="name-line">
                    <div>
                      <strong><Reference entry={spell} /></strong>
                      <small>{properties(spell.school ? label('SpellSchool', spell.school) : '', spell.durationType === 'concentration' ? t('SpellDuration.Concentration') : '', spell.ritual ? t('Spell.Ritual') : '', casters.length > 1 ? '' : spell.source)}</small>
                      <!-- with more than one casting class, the class it's cast with: its ability, attack,
                           DC and whether it's prepared; none set is the first class, as it reads -->
                      <!-- uses of its own, to cast it without a slot (Mystic Arcanum) -->
                      {#if spell.limitedUse?.maxUses}
                        <span class="spell-uses">
                          <Pips value={spell.limitedUse.numberUsed} boxes={spell.limitedUse.maxUses} label={t('Character.Uses')}
                            onchange={(count) => set(character, `${path}.limitedUse.numberUsed`, count)} />
                          {#if spell.limitedUse.resetOn}<small>{label('limitedUseResetType', spell.limitedUse.resetOn)}</small>{/if}
                        </span>
                      {/if}
                      {#if casters.length > 1}
                        {@const spellClass = spell.source || casters[0].name}
                        <select class="spell-class" aria-label={tf('Character.SpellClassOf', { name: spell.name ?? '' })} value={spellClass} onchange={(event) => setClass(path, event)}>
                          {#each casters as caster, at (at)}
                            <option value={caster.name}>{caster.name}</option>
                          {/each}
                          {#if !casters.some((caster) => caster.name === spellClass)}
                            <option value={spellClass}>{spellClass}</option>
                          {/if}
                        </select>
                      {/if}
                    </div>
                    {#if expandable}
                      <ExpandToggle {open} name={spell.name} ontoggle={() => opened.toggle(path)} />
                    {/if}
                  </div>
                </td>
                <td class:none={!spell.activation?.unit}>{castingTime(spell)}</td>
                <td class:none={noRange(spell)}>{spellRange(spell)}</td>
                <td class:none={noHit(base)}><SpellHit effect={base} /></td>
                <td class="spell-effect" class:none={noEffect(base)}><SpellRolls effect={base} />{#if noEffect(base)}—{/if}</td>
                <td class="narrow">
                  {#if castable(spell)}
                    <CastButton name={spell.name ?? ''} options={ownOptions(spell, path)}
                      oncast={(option: CastOption) => cast(character, option, ownEffect(spell, option.level))} />
                  {/if}
                </td>
                <td class="narrow">
                  <div class="row-actions">
                    <EditButton name={spell.name} {path} editing={form} />
                    <RemoveButton name={spell.name} onremove={() => character.remove(path)} />
                  </div>
                </td>
              </tr>
              {#if form}
                <tr class="detail"><td colspan="8"><SpellForm {character} {path} /></td></tr>
              {:else if open}
                <tr class="detail">
                  <td></td>
                  <td colspan="7">{@render detail(spell, details)}</td>
                </tr>
              {/if}
            </tbody>
          {/each}
        {/each}
      </table>
    </div>
  {:else if !spells.length}
    <p class="empty">{t('Character.NoSpells')}</p>
  {:else if !grantedBySource.length}
    <p class="empty">{t('Character.NothingFound')}</p>
  {/if}
</section>

<!-- what each granted spell takes: the item's charges, uses of its own, or nothing (at will);
     Cast spends one of them or, for a species trait's or a feat's spell, a slot; its DC and attack
     are the source's, else the character's -->
{#if grantedBySource.length}
  <section class="box">
    <h3>{t('Character.GrantedSpells')}</h3>
    <!-- every source in one table, a heading row each, as the spells above -->
    <div class="table-responsive">
      <table class="spells granted">
        <thead>
          <tr>
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Time')}</th>
            <th>{t('Common.Range')}</th>
            <th>{t('Character.HitDC')}</th>
            <th>{t('Spell.Effect')}</th>
            <th>{t('GrantedSpell.Cost')}</th>
            <th class="narrow"></th>
            <th class="narrow"></th>
          </tr>
        </thead>
        {#each grantedBySource as [key, { source, kind, spells }] (key)}
          <tbody class="heading">
            <tr><th colspan="8">{source}{#if kind}<small class="source-kind">{kind}</small>{/if}</th></tr>
          </tbody>
          {#each spells as spell, row (spell.path)}
            {@const base = grantedEffect(spell)}
            {@const details = facts(spell)}
            {@const expandable = !!spell.path && (!!spell.descrHTML?.trim() || details.length > 0)}
            {@const open = expandable && opened.has(spell.path)}
            <tbody class:odd={row % 2 === 0}>
              <tr class:open>
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
                <td class="name" class:expandable onclick={expandable ? (event) => opened.fromClick(event, spell.path) : undefined}>
                  <div class="name-line">
                    <div>
                      <strong><Reference entry={spell} /></strong>
                      <small>{properties(spell.level ? tf('Character.LevelN', { level: spell.level }) : t('SpellLevel.Cantrip'), spell.school ? label('SpellSchool', spell.school) : '', spell.durationType === 'concentration' ? t('SpellDuration.Concentration') : '')}</small>
                    </div>
                    {#if expandable}
                      <ExpandToggle {open} name={spell.name} ontoggle={() => opened.toggle(spell.path)} />
                    {/if}
                  </div>
                </td>
                <td class:none={!spell.activation?.unit}>{castingTime(spell)}</td>
                <td class:none={noRange(spell)}>{spellRange(spell)}</td>
                <td class:none={noHit(base)}><SpellHit effect={base} /></td>
                <td class="spell-effect" class:none={noEffect(base)}><SpellRolls effect={base} />{#if noEffect(base)}—{/if}</td>
                <td class="cost">
                  {#if spell.charges && spell.sourcePath}
                    {@const left = (spell.sourceCharges ?? 0) - (spell.sourceChargesUsed ?? 0)}
                    <small title={tf('Character.CastCost', { count: spell.charges })}>{tf('Character.ChargesShort', { left, count: spell.sourceCharges ?? 0 })}</small>
                  {:else if spell.castWith === 'slots' && spell.level}
                    <!-- always prepared, cast with a spell slot only -->
                    <small>{t('Character.SpellSlotCost')}</small>
                  {:else if spell.limitedUse?.maxUses}
                    <Pips value={spell.limitedUse.numberUsed} boxes={spell.limitedUse.maxUses} label={t('Character.Uses')}
                      onchange={(count) => set(character, `${spell.path}.limitedUse.numberUsed`, count)} />
                    {#if spell.limitedUse.resetOn}<small>{label('limitedUseResetType', spell.limitedUse.resetOn)}</small>{/if}
                  {:else if spell.consumes && spell.sourcePath}
                    <!-- casting uses the item up (a Spell Scroll): how many are left -->
                    <small title={t('Character.Consumable')}>{tf('Character.QuantityLeft', { count: itemQuantity(spell) })}</small>
                  {:else}
                    {t('Character.AtWill')}
                  {/if}
                </td>
                <td class="narrow">
                  <CastButton name={spell.name ?? ''} options={grantedOptions(spell)}
                    oncast={(option: CastOption) => cast(character, option, grantedEffect(spell, option.level))} />
                </td>
                <!-- a species trait's, a feat's or a class feature's spell can go (Magic Initiate's and Mystic Arcanum's picks); an item's is the item's -->
                <td class="narrow">
                  {#if !spell.sourcePath && spell.path}
                    <RemoveButton name={spell.name} onremove={() => character.remove(spell.path)} />
                  {/if}
                </td>
              </tr>
              {#if open}
                <tr class="detail"><td colspan="8">{@render detail(spell, details)}</td></tr>
              {/if}
            </tbody>
          {/each}
        {/each}
      </table>
    </div>
  </section>
{/if}
