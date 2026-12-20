<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, properties, t, tf } from '../lib/labels'
  import { rollAttack, useAction, useSelfHealing, type Effect } from '../lib/rolls'
  import { attackBonus, d20, damageFormula, healingFormula, otherRoll, poolOf, saveDC, signed, usesLeft } from '../lib/rules'
  import Markdown from '../lib/Markdown.svelte'
  import Pips from '../lib/Pips.svelte'
  import Reference from '../lib/Reference.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  // the transform's actions: the equipped weapons' attacks, the actions the character's items,
  // class features, species traits and feats grant (each with its source), then the character's
  // own (data.actions). Each carries the path it's stored at, where its uses are written, and
  // the character's data, which formulas can read (`@data.abilities.wis.modifier`)
  const actions = $derived<any[]>((snapshot.view.data.actions ?? []).map((action: any) => ({ ...action, data: snapshot.view.data })))

  const groups = $derived([
    { title: t('Monster.Actions'), units: ['action'] },
    { title: t('Monster.BonusActions'), units: ['bonusAction'] },
    { title: t('Monster.Reactions'), units: ['reaction'] },
    { title: t('Character.OtherActions'), units: null }
  ].map((group) => ({
    ...group,
    entries: actions
      .map((action) => ({ action, usable: !!(action.limitedUse?.maxUses && action.path && !action.weapon), pool: poolOf(action, actions) }))
      .filter(({ action }) => {
        const unit = action.activation?.unit
        return group.units ? group.units.includes(unit) : !['action', 'bonusAction', 'reaction'].includes(unit)
      })
  })).filter((group) => group.entries.length))

  // more uses than this are a number field rather than pips
  const manyUses = 10

  /** Whether an action's name or source already names the pool it spends (Channel Divinity: Divine Spark). */
  function names(action: any, pool: any): boolean {
    const name = String(pool.name ?? '').trim().toLowerCase()
    return !!name && [action.name, action.source].some((text) => String(text ?? '').toLowerCase().includes(name))
  }

  /** What an action does, its formulas filled in: what its attack's card offers after it. */
  function effectOf(action: any): Effect {
    return {
      name: action.name ?? '', attack: attackBonus(action), damage: damageFormula(action), damageType: action.damageType, healing: healingFormula(action), roll: otherRoll(action),
      dc: action.savingThrow ? saveDC(action) : undefined, saveAbility: action.savingThrow ? action.saveAbility ?? action.ability : undefined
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
{#each groups as group}
  <section class="box">
    <h3>{group.title}</h3>
    <div class="table-responsive">
      <table class="actions">
        <thead>
          <tr>
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Range')}</th>
            <th>{t('Character.HitDC')}</th>
            <th>{t('Spell.Effect')}</th>
          </tr>
        </thead>
        <!-- an action per tbody: its row and its description row, striped together -->
        {#each group.entries as { action, usable, pool }}
          {@const effect = effectOf(action)}
          {@const bonus = effect.attack}
          {@const damage = effect.damage}
          {@const healing = effect.healing}
          {@const other = effect.roll}
          {@const choosing = !!action.damageTypes?.length && !!action.path}
          <tbody>
            <tr>
              <td>
                <strong><Reference entry={action} /></strong>
                <small>{properties(action.attackType ? label('Attack', action.attackType) : '', action.weapon ? t('Character.Weapon') : action.source)}</small>
              </td>
              <td>{action.range ? `${action.range} ft.` : '—'}</td>
              <td>
                {#if bonus !== null}
                  <RollLink formula={d20(bonus)} label={action.name} type="attack" run={() => rollAttack(effect)}>{signed(bonus)}</RollLink>
                {:else if action.savingThrow}
                  {@const against = action.saveAbility ?? action.ability}
                  {t('Character.SaveDC')} {saveDC(action)}{against ? ` ${label('AbilityAbbr', against)}` : ''}
                {:else}—{/if}
              </td>
              <!-- the damage (its type picked here when the action offers a choice: Breath Weapon's),
                   the healing, and Use for an action that heals the character (Second Wind) -->
              <td>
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
                {#if !damage && !healing && !other && !pool}—{/if}
                <!-- Use: an action that heals the character (Second Wind) rolls and adds the hit points;
                     one that spends another's uses (Divine Spark) spends them and shows its card -->
                {#if action.path && healing && action.selfHealing}
                  <button class="outline small" title={tf('Character.UseName', { name: action.name ?? '' })} onclick={() => useSelfHealing(character, action, pool)}>{t('Character.Use')}</button>
                {:else if pool}
                  <button class="outline small" title={tf('Character.UseName', { name: action.name ?? '' })} onclick={() => useAction(character, action, effect, pool)}>{t('Character.Use')}</button>
                {/if}
              </td>
            </tr>
            {#if action.descrHTML || usable || pool}
              <tr class="detail">
                <td colspan="4">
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
      </table>
    </div>
  </section>
{:else}
  <section class="box">
    <p class="empty">{t('Character.NoActions')}</p>
  </section>
{/each}
<p class="hint">{t('Character.ActionsHint')}</p>
