<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { isEditing, rowKey } from '../lib/editing.svelte'
  import { inFeet, label, properties, t, tf } from '../lib/labels'
  import { addBlank } from '../lib/library'
  import { chargeCost, consumesItem, rollAttack, useAction, useSelfHealing, type Effect } from '../lib/rolls'
  import { spellcasting, type ActionSpell } from '../lib/spellcasting'
  import { attackBonus, d20, damageFormula, healingFormula, itemChargesLeft, itemQuantity, otherRoll, poolOf, rollFormula, saveDC, signed, testDice, testPenalty, usesLeft } from '../lib/rules'
  import { openSection } from '../lib/section.svelte'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'
  import EditButton from '../lib/EditButton.svelte'
  import HeaderButton from '../lib/HeaderButton.svelte'
  import Markdown from '../lib/Markdown.svelte'
  import Pips from '../lib/Pips.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import RollLink from '../lib/RollLink.svelte'
  import ActionForm from './ActionForm.svelte'
  import ActionSpellRow from './ActionSpell.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  // the transform's actions: the equipped weapons' attacks, the actions the character's items,
  // class features, species traits and feats grant (each with its source), then the character's
  // own (data.actions). Each carries the path it's stored at, where its uses are written (an
  // item's action also its item's path, charges and quantity, which its Use spends), and the
  // character's data, which formulas can read (`@data.abilities.wis.modifier`)
  const actions = $derived<any[]>((snapshot.view.data.actions ?? []).map((action: any) => ({ ...action, data: snapshot.view.data })))

  // what every D20 Test loses to Exhaustion (2024), and the lowest natural roll that is a critical
  // hit with a weapon or an Unarmed Strike (the transform's, from modifiers: Improved Critical 19)
  const penalty = $derived(testPenalty(snapshot))
  // the dice every attack roll adds (Bless)
  const dice = $derived(testDice(snapshot, 'attack'))
  const criticalRange = $derived(Number(snapshot.view.data.criticalRange) || 20)

  // the pools other actions spend (Channel Divinity, Focus Points, Sorcery Points): Use is on the
  // actions that spend them
  const pools = $derived(new Set(actions.map((action) => poolOf(action, actions)).filter(Boolean)))

  /**
   * Whether Use spends one of an action's own uses: an action with uses (Breath Weapon, Action
   * Surge, Fire's Burn), but not a pool with no activation of its own, which the actions that
   * spend it use, nor a rest's action (Arcane Recovery), which the Rest panel lists.
   */
  function ownUse(action: any, usable: boolean) {
    return usable && !action.restAction && !(pools.has(action) && !action.activation?.unit)
  }

  // the spells used as attacks are (attack spells, damage cantrips, and the ones their form adds):
  // the spells themselves, after each group's actions
  const casting = $derived(spellcasting(snapshot))
  const spells = $derived(casting.actionSpells())
  const hasSpells = $derived(casting.granted.length > 0 || !!snapshot.model.data.spells?.length)

  /** Whether a group lists what takes this much time: Other, whatever isn't an action of some kind. */
  const inGroup = (units: string[] | null, unit: string | undefined) => units ? units.includes(unit ?? '') : !['action', 'bonusAction', 'reaction'].includes(unit ?? '')

  const groups = $derived([
    { title: t('Monster.Actions'), units: ['action'] },
    { title: t('Monster.BonusActions'), units: ['bonusAction'] },
    { title: t('Monster.Reactions'), units: ['reaction'] },
    { title: t('Character.OtherActions'), units: null }
  ].map((group) => ({
    ...group,
    entries: actions
      .map((action) => ({ action, usable: !!(action.limitedUse?.maxUses && action.path && !action.weapon), pool: poolOf(action, actions), charges: chargeCost(action), consumes: consumesItem(action) }))
      .filter(({ action }) => inGroup(group.units, action.activation?.unit)),
    spells: spells.filter(({ spell }) => inGroup(group.units, spell.activation?.unit))
  })).filter((group) => group.entries.length || group.spells.length))

  // more uses than this are a number field rather than pips
  const manyUses = 10

  /** What an item's action shows of its item beside the source: the charges left and a use's cost, how many are left. */
  function itemCost(action: any, charges: number, consumes: boolean) {
    return properties(
      charges ? tf('Character.ChargesShort', { left: itemChargesLeft(action), count: action.sourceCharges ?? 0 }) : '',
      charges > 1 ? tf('Character.PerUse', { count: charges }) : '',
      consumes ? tf('Character.QuantityLeft', { count: itemQuantity(action) }) : ''
    )
  }

  /** What a granted spell's item pays for a cast at its own level. */
  const spellCost = ({ spell, ownPath }: ActionSpell) => ownPath ? '' : itemCost(spell, chargeCost(spell), consumesItem(spell))

  /** The class a spell of the character's is cast with, when there is more than one. */
  const casterName = ({ spell }: ActionSpell) => casting.casters.length > 1 ? spell.source || casting.casters[0].name : ''

  /** Whether an action's name or source already names the pool it spends (Channel Divinity: Divine Spark). */
  function names(action: any, pool: any): boolean {
    const name = String(pool.name ?? '').trim().toLowerCase()
    return !!name && [action.name, action.source].some((text) => String(text ?? '').toLowerCase().includes(name))
  }

  /**
   * What an action does, its formulas filled in: what its attack's card offers after it. A melee or
   * ranged attack (a weapon's, the Unarmed Strike, a feature's) is a critical hit from the
   * critical range; a spell attack only on a 20, as the rule names weapons and Unarmed Strikes.
   */
  function effectOf(action: any): Effect {
    return {
      name: action.name ?? '', attack: attackBonus(action), damage: damageFormula(action), damageType: action.damageType, healing: healingFormula(action), roll: otherRoll(action),
      versatileDamage: rollFormula(action.versatileDamage, action), extraDamage: rollFormula(action.extraDamage, action), extraDamageType: action.extraDamageType,
      dc: action.savingThrow ? saveDC(action) : undefined, saveAbility: action.savingThrow ? action.saveAbility ?? action.ability : undefined,
      penalty, dice, criticalRange: action.attackType === 'melee' || action.attackType === 'ranged' ? criticalRange : 20
    }
  }

  /**
   * The types an action's damage type is picked from (Breath Weapon's): its damageTypes, and the
   * stored type when it's another (set in the form), so the menu always shows what's stored.
   */
  function typeChoices(action: any): string[] {
    const choices: string[] = [...(action.damageTypes ?? [])]
    if (action.damageType && !choices.includes(action.damageType)) choices.push(action.damageType)
    return choices
  }

  /** Stores the picked damage type on the action, or none. */
  function pickType(action: any, event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value
    if (value) set(character, `${action.path}.damageType`, value)
    else character.remove(`${action.path}.damageType`).catch(() => {})
  }
</script>

<!-- what every weapon's attack starts from (Breakdown), then a button that adds an empty action,
     which costs an action until its form says otherwise -->
{#snippet tools()}
  <BreakdownLabel class="info" of={{ kind: 'weapons' }} title={t('Character.ShowWeaponAttacks')}>
    <!-- Lucide's info (ISC) -->
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
  </BreakdownLabel>
  <HeaderButton icon="new" title={t('Character.NewAction')} onclick={() => addBlank(character, 'data.actions', { activation: { time: 1, unit: 'action' } })} />
{/snippet}

<!-- an action's uses: pips, or the number spent for a big pool (Lay on Hands, Focus Points), and
     when they come back -->
{#snippet uses(source: any)}
  <div class="uses">
    <span class="label">{t('Character.Uses')}</span>
    {#if source.limitedUse.maxUses > manyUses}
      <input type="number" class="uses-count" min="0" max={source.limitedUse.maxUses} placeholder="0" aria-label={t('Character.Used')}
        use:EP.field={{ store: character, path: `${source.path}.limitedUse.numberUsed` }}>
      <small>{tf('Character.UsesOf', { count: source.limitedUse.maxUses })}</small>
    {:else}
      <Pips value={source.limitedUse.numberUsed} boxes={source.limitedUse.maxUses} label={t('Character.Uses')}
        onchange={(count) => set(character, `${source.path}.limitedUse.numberUsed`, count)} />
    {/if}
    {#if source.limitedUse.resetOn}<small>{label('limitedUseResetType', source.limitedUse.resetOn)}</small>{/if}
  </div>
{/snippet}

<!-- the uses of the pool an action spends (Divine Spark: Channel Divinity's), as left of the most:
     the pool's own row has the pips and when they come back. Whose they are only when the
     action's name or source doesn't already say (Channel Divinity: Divine Spark) -->
{#snippet sharedUses(pool: any, spender: any)}
  {@const cost = Number(spender.usesCost) > 1 ? Number(spender.usesCost) : 0}
  <div class="uses">
    <span class="label">{t('Character.Uses')}</span>
    <span class="label uses-left">{usesLeft(pool)}/{pool.limitedUse.maxUses}</span>
    {#if !names(spender, pool)}
      <small>{cost ? tf('Character.SharedWithCost', { name: pool.name ?? '', count: cost }) : tf('Character.SharedWith', { name: pool.name ?? '' })}</small>
    {:else if cost}
      <small>{tf('Character.PerUse', { count: cost })}</small>
    {/if}
  </div>
{/snippet}

<!-- the actions by activation, as the 2024 sheet's Weapons & Damage Cantrips: name, range, the
     attack roll or save DC, the damage roll; the description under them -->
{#each groups as group, at (group.title)}
  <section class="box">
    <div class="box-header">
      <h3>{group.title}</h3>
      {#if at === 0}{@render tools()}{/if}
    </div>
    <div class="table-responsive">
      <table class="actions">
        <thead>
          <tr>
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Range')}</th>
            <th>{t('Character.HitDC')}</th>
            <th>{t('Spell.Effect')}</th>
            <th class="narrow"></th>
          </tr>
        </thead>
        <!-- an action per tbody: its row and its description row, striped together -->
        {#each group.entries as { action, usable, pool, charges, consumes } (rowKey(action.path ?? action.name))}
          {@const editing = isEditing(action.path)}
          {@const effect = effectOf(action)}
          {@const bonus = effect.attack}
          {@const damage = effect.damage}
          {@const healing = effect.healing}
          {@const other = effect.roll}
          {@const versatile = effect.versatileDamage}
          {@const extra = effect.extraDamage}
          {@const choosing = !!action.damageTypes?.length && !!action.path}
          <!-- Use spends what the action costs: another's uses, its item's charges, its item, or one of its
               own uses (ownUse: not a pool others spend, such as Channel Divinity, which keeps only its pips) -->
          {@const spends = !!pool || charges > 0 || consumes || ownUse(action, usable)}
          <tbody>
            <tr>
              <td>
                <strong><Reference entry={action} /></strong>
                <small>{properties(action.attackType ? label('Attack', action.attackType) : '', action.weapon ? t('Character.Weapon') : action.source, itemCost(action, charges, consumes))}</small>
                <!-- the mastery property of a weapon the character has mastered (the item copy's, which
                     the weapon's attack carries), linked to its rule (the SRD module's: /combat/topple) -->
                {#if action.weapon && action.mastered && action.mastery}
                  <small class="mastery">{t('Item.Mastery')} <Reference entry={{ name: label('ItemMastery', action.mastery), reference: `/combat/${action.mastery}` }} /></small>
                {/if}
              </td>
              <!-- a cell with only a dash (none) is left out where a row is two lines (sheet.css) -->
              <td class:none={!action.range}>{action.range ? inFeet(action.range) : '—'}</td>
              <td class:none={bonus === null && !action.savingThrow}>
                {#if bonus !== null}
                  <RollLink formula={d20(bonus, penalty, dice)} label={action.name} type="attack" {dice} run={() => rollAttack(effect)}>{signed(bonus)}</RollLink>
                {:else if action.savingThrow}
                  {@const against = action.saveAbility ?? action.ability}
                  {t('Character.SaveDC')} {saveDC(action)}{against ? ` ${label('AbilityAbbr', against)}` : ''}
                {:else}—{/if}
              </td>
              <!-- the damage (its type picked here when the action offers a choice: Breath Weapon's),
                   the healing, and Use for an action that heals the character (Second Wind) -->
              <td class="effect" class:none={!damage && !healing && !other && !spends}>
                {#if damage}
                  <span class="effect-roll">
                    <RollLink formula={damage} label={tf('Common.NameDamage', { name: action.name ?? '' })} type="damage">{damage}</RollLink>
                    {#if choosing}
                      <select class="damage-type" aria-label={tf('Character.DamageTypeOf', { name: action.name ?? '' })} value={action.damageType ?? ''} onchange={(event) => pickType(action, event)}>
                        <option value="">{t('Character.PickDamageType')}</option>
                        {#each typeChoices(action) as type}
                          <option value={type}>{label('Damage', type)}</option>
                        {/each}
                      </select>
                    {:else if action.damageType}<small>{label('Damage', action.damageType)}</small>{/if}
                  </span>
                {/if}
                <!-- a versatile weapon held in two hands, and damage of another type each hit adds -->
                {#if versatile}
                  <span class="effect-roll">
                    <RollLink formula={versatile} label={tf('Common.NameDamage', { name: action.name ?? '' })} type="damage">{versatile}</RollLink>
                    <small>{t('Character.TwoHanded')}</small>
                  </span>
                {/if}
                {#if extra}
                  <span class="effect-roll">
                    <RollLink formula={extra} label={tf('Common.NameDamage', { name: action.name ?? '' })} type="damage">{extra}</RollLink>
                    {#if action.extraDamageType}<small>{label('Damage', action.extraDamageType)}</small>{/if}
                  </span>
                {/if}
                {#if healing}
                  <span class="effect-roll">
                    <RollLink formula={healing} label={tf('Common.NameHealing', { name: action.name ?? '' })} type="heal">{healing}</RollLink>
                    <small>{t('Spell.Healing')}</small>
                  </span>
                {/if}
                {#if other}
                  <span class="effect-roll">
                    <RollLink formula={other} label={action.name ?? ''} type="check">{other}</RollLink>
                    <small>{t('Action.Roll')}</small>
                  </span>
                {/if}
                {#if !damage && !healing && !other && !spends}—{/if}
                <!-- Use: an action that heals the character (Second Wind, a potion) rolls and adds the hit
                     points; one that spends something (Divine Spark another's uses, a wand its charges,
                     Alchemist's Fire the flask, Breath Weapon a use of its own) spends it and shows its card -->
                {#if action.path && healing && action.selfHealing}
                  <button class="outline small" title={tf('Character.UseName', { name: action.name ?? '' })} onclick={() => useSelfHealing(character, action, pool)}>{t('Character.Use')}</button>
                {:else if spends}
                  <button class="outline small" title={tf('Character.UseName', { name: action.name ?? '' })} onclick={() => useAction(character, action, effect, pool)}>{t('Character.Use')}</button>
                {/if}
              </td>
              <!-- a weapon's attack is its item's, edited in the Inventory; the Unarmed Strike is no
                   one's; what an item or a feature grants is removed there -->
              <td class="narrow">
                <div class="row-actions">
                  {#if action.weapon && action.id}
                    <EditButton name={action.name} path={`data.items[${action.id}]`} onopen={() => openSection('inventory')} />
                  {:else if !action.weapon && action.path}
                    <EditButton name={action.name} path={action.path} {editing} />
                    {#if action.path.startsWith('data.actions[')}
                      <RemoveButton name={action.name} onremove={() => character.remove(action.path)} />
                    {/if}
                  {/if}
                </div>
              </td>
            </tr>
            {#if editing}
              <tr class="detail"><td colspan="5"><ActionForm {character} path={action.path} pool={pools.has(action)} /></td></tr>
            {:else if action.descrHTML || usable || pool}
              <tr class="detail">
                <td colspan="5">
                  <!-- an action that spends another's uses (Divine Spark) shows how many that pool has left -->
                  {#if pool}
                    {@render sharedUses(pool, action)}
                  {:else if usable}
                    {@render uses(action)}
                  {/if}
                  <Markdown html={action.descrHTML} />
                </td>
              </tr>
            {/if}
          </tbody>
        {/each}
        {#each group.spells as entry (entry.key)}
          <ActionSpellRow {character} {entry} cost={spellCost(entry)} caster={casterName(entry)} />
        {/each}
      </table>
    </div>
  </section>
{:else}
  <section class="box">
    <div class="box-header">
      <h3>{t('Monster.Actions')}</h3>
      {@render tools()}
    </div>
    <p class="empty">{t('Character.NoActions')}</p>
  </section>
{/each}
<p class="hint">{t('Character.ActionsHint')}{#if hasSpells}{' '}{t('Character.ActionsSpellsHint')}{/if}</p>
