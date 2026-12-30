// The rolls the sheet reads and the roll card that follows them (lib/outcome.svelte, components/
// Outcome): an attack's total with its natural 20 or 1, then the damage as a roll of its own (the
// 2024 rules roll damage on a hit, and a critical hit rolls its dice twice); a cast's save and
// rolls at the level it was cast at; a self-healing action's hit points, added to the character's;
// an action that spends something (another's uses: Divine Spark, Channel Divinity's; its item's
// charges: Wand of Paralysis; its item: a potion), its save and rolls.

import type { Character } from './character'
import { change } from './change'
import { rollDice } from './dice'
import { label, levelValues, t, tf } from './labels'
import { during, report } from './notice.svelte'
import { show, type OutcomeAction } from './outcome.svelte'
import { criticalFormula, d20, deathSave, heal, healingFormula, itemChargesLeft, itemQuantity, naturalD20, signed, signedDice, usesLeft } from './rules'

/** What an action or a spell does, its formulas filled in: the rolls a card offers. */
export interface Effect {
  name: string
  /** The attack bonus, for an attack. */
  attack?: number | null
  /** The save DC and what the target saves with. */
  dc?: number | string | null
  saveAbility?: string
  damage?: string | null
  damageType?: string
  /** A versatile weapon's damage held in two hands. */
  versatileDamage?: string | null
  /** A second damage part of another type (Ice Storm's cold, a Flame Tongue's fire). */
  extraDamage?: string | null
  extraDamageType?: string
  healing?: string | null
  /** Dice that are neither damage nor healing (Bardic Inspiration's die). */
  roll?: string | null
  /** A spell whose duration is Concentration: casting it starts concentrating on it. */
  concentration?: boolean
  /** What the attack roll loses (Exhaustion: `testPenalty`). */
  penalty?: number
  /** The dice the attack roll adds (`testDice`: Bless's `+1d4`). */
  dice?: string
  /** The lowest natural roll that is a critical hit (Improved Critical: 19); 20 without one. */
  criticalRange?: number
}

/** Rolls through the app with the status line saying so; `null` when the roller was closed or it failed. */
async function roll(formula: string, name: string, type: EPRollType) {
  try {
    return await during(tf('Common.RollingName', { name }), () => rollDice(formula, { label: name, type }))
  } catch (error) {
    report(tf('Character.RollFailed', { reason: (error as Error).message }))
    return null
  }
}

/** `8d6 fire`: a damage roll with its type, for the card's buttons. */
function withType(formula: string, damageType?: string) {
  return damageType ? `${formula} ${label('Damage', damageType).toLowerCase()}` : formula
}

export function rollDamage(effect: Effect, formula = effect.damage) {
  return formula ? roll(formula, tf('Common.NameDamage', { name: effect.name }), 'damage') : null
}

export function rollHealing(effect: Effect) {
  return effect.healing ? roll(effect.healing, tf('Common.NameHealing', { name: effect.name }), 'heal') : null
}

export function rollOther(effect: Effect) {
  return effect.roll ? roll(effect.roll, effect.name, 'check') : null
}

/**
 * The damage parts an effect rolls, each a button of its own: the damage, a versatile weapon's
 * two-handed damage (rolled instead of it), the extra part of another type (rolled besides it).
 */
function damageParts(effect: Effect) {
  return [
    { formula: effect.damage, type: effect.damageType, button: 'Character.DamageButton', critical: 'Character.CriticalButton' },
    { formula: effect.versatileDamage, type: effect.damageType, button: 'Character.TwoHandedButton', critical: 'Character.CriticalTwoHandedButton' },
    { formula: effect.extraDamage, type: effect.extraDamageType, button: 'Character.DamageButton', critical: 'Character.CriticalButton' }
  ].filter((part): part is { formula: string, type: string | undefined, button: string, critical: string } => !!part.formula)
}

/** The damage and healing buttons; after a critical hit, the critical damage of each part first. */
function effectRolls(effect: Effect, critical = false): OutcomeAction[] {
  const actions: OutcomeAction[] = []
  const parts = damageParts(effect)
  if (critical) {
    for (const part of parts) {
      const formula = criticalFormula(part.formula)
      actions.push({ label: tf(part.critical, { formula: withType(formula, part.type) }), run: () => rollDamage(effect, formula) })
    }
  }
  for (const part of parts) {
    actions.push({ label: tf(part.button, { formula: withType(part.formula, part.type) }), run: () => rollDamage(effect, part.formula) })
  }
  if (effect.healing) {
    actions.push({ label: tf('Character.HealingButton', { formula: effect.healing }), run: () => rollHealing(effect) })
  }
  if (effect.roll) {
    actions.push({ label: tf('Character.RollButton', { formula: effect.roll }), run: () => rollOther(effect) })
  }
  return actions
}

/**
 * Rolls an attack and shows its card. The sheet doesn't know the target's Armor Class, so only a
 * critical hit (a natural 20, or the critical range's lowest roll and up: Improved Critical's 19)
 * and a natural 1 (a miss) are read; the GM compares any other total.
 */
export async function rollAttack(effect: Effect) {
  const rolled = await roll(d20(effect.attack ?? 0, effect.penalty, effect.dice), effect.name, 'attack')
  if (!rolled) return
  const natural = naturalD20(rolled)
  const critical = natural !== undefined && natural >= Math.min(20, Number(effect.criticalRange) || 20)
  const line = critical
    ? natural === 20 ? t('Character.NaturalTwenty') : tf('Character.CriticalRangeHit', { natural })
    : natural === 1 ? t('Character.NaturalOne') : tf('Character.AttackTotal', { total: rolled.result ?? '' })
  show({
    title: effect.name,
    tone: critical ? 'critical' : natural === 1 ? 'miss' : undefined,
    lines: [line],
    actions: natural === 1 ? [] : effectRolls(effect, critical)
  })
}

/**
 * Rolls a Death Saving Throw (a d20 less the Exhaustion `penalty`, plus the `dice` every save adds; a
 * roll link's menu can give it advantage), writes the result to the saves and shows the card: a natural 20 regains 1 Hit Point,
 * three successes are Stable, three failures death. Three of either already: nothing is rolled.
 */
export async function rollDeathSave(character: Character, penalty = 0, dice = '') {
  const saves = character.model.data.deathSaves
  if ((saves?.successes ?? 0) >= 3 || (saves?.failures ?? 0) >= 3) {
    return report(t((saves?.failures ?? 0) >= 3 ? 'Character.DeathSavesDead' : 'Character.DeathSavesStable'))
  }
  const name = t('Character.DeathSavingThrow')
  const rolled = await roll(d20(0, penalty, dice), name, 'save')
  if (!rolled) return
  const natural = naturalD20(rolled)
  const total = rolled.result ?? 0
  let result: string | undefined
  change(character, (draft) => {
    result = deathSave(draft, natural, total)
  })
  const after = character.model.data.deathSaves
  const lines = [tf(`Character.DeathSave.${result ?? 'failure'}`, { total })]
  if (result !== 'regain' && (after?.successes ?? 0) >= 3) lines.push(t('Character.DeathSavesStable'))
  if (result !== 'regain' && (after?.failures ?? 0) >= 3) lines.push(t('Character.DeathSavesDead'))
  show({ title: name, tone: result === 'regain' ? 'heal' : result === 'success' ? undefined : 'miss', lines })
}

/** The dice in an item's recharge text (`1d6 + 4 daily at dawn` → `1d6 + 4`), or `null` without any. */
export function rechargeDice(recharge: string | undefined) {
  const match = String(recharge ?? '').match(/\d*d\d+(?:\s*[+-]\s*\d+(?!\d|\s*d\d))?/i)
  return match ? match[0].replace(/\s+/g, ' ') : null
}

/**
 * Recharges an item (`item` its stored copy with its charges, at `path`): rolls its recharge's
 * dice and gives back that many spent charges, never more than were spent, then shows the card.
 */
export async function rechargeItem(character: Character, item: Record<string, any>, path: string) {
  const formula = rechargeDice(item.recharge)
  if (!formula) return
  const name = item.name ?? ''
  const rolled = await roll(formula, tf('Character.RechargeName', { name }), 'check')
  if (!rolled) return
  const used = Math.max(0, Number(item.chargesUsed) || 0)
  const regained = Math.min(used, Math.max(0, rolled.result ?? 0))
  await character.set(`${path}.chargesUsed`, used - regained).catch(() => {})
  show({
    title: tf('Character.RechargeName', { name }),
    tone: 'heal',
    lines: [tf('Character.ChargesRegained', { rolled: rolled.result ?? 0, count: regained }), tf('Character.PoolLeft', { name, left: (Number(item.charges) || 0) - (used - regained), count: item.charges ?? 0 })]
  })
}

/** The card after a cast: its level, the save to make, and the attack, damage and healing rolls. */
export function showCast(effect: Effect, level: number, ended?: string, ritual = false) {
  const lines: string[] = []
  // a ritual spends no slot and takes 10 minutes longer (SRD Rituals)
  if (ritual) lines.push(t('Character.CastAsRitualLine'))
  // what casting a Concentration spell did: it's concentrated on now, and the previous one ended
  if (effect.concentration) {
    if (ended) lines.push(tf('Character.ConcentrationEnds', { name: ended }))
    lines.push(tf('Character.ConcentratingOn', { name: effect.name }))
  }
  if (effect.saveAbility && effect.dc !== undefined && effect.dc !== null && effect.dc !== '') {
    lines.push(tf('Character.SaveLine', { dc: effect.dc, ability: label('Ability', effect.saveAbility) }))
  }
  const actions: OutcomeAction[] = []
  if (effect.attack !== undefined && effect.attack !== null) {
    actions.push({ label: tf('Character.AttackButton', { bonus: signed(effect.attack) + signedDice(effect.dice) }), run: () => rollAttack(effect) })
  }
  actions.push(...effectRolls(effect))
  show({ title: level ? tf('Character.CastAt', { name: effect.name, ...levelValues(level) }) : effect.name, lines, actions })
}

/** The item charges an action's use spends: its `charges`, when it comes from an item. */
export function chargeCost(action: Record<string, any>) {
  return action.sourcePath ? Math.max(0, Number(action.charges) || 0) : 0
}

/** Whether an action's or a granted spell's use uses up one of its item (a potion, a Spell Scroll). */
export function consumesItem(entry: Record<string, any>) {
  return !!(entry.consumes && entry.sourcePath)
}

/** Uses up one of the item an action or a granted spell comes from: its quantity, one when it has none, less one. */
export async function useUpItem(character: Character, entry: Record<string, any>) {
  await character.set(`${entry.sourcePath}.quantity`, Math.max(0, itemQuantity(entry) - 1)).catch(() => {})
}

/**
 * Spends what an action's use costs: `cost` of its pool's uses (usesFrom) when it has one, else
 * one of its own when it has uses; its item's charges (`charges`); one of its item (`consumes`).
 * Nothing is spent, and `false` comes back with a notice, when any of them falls short.
 */
async function spend(character: Character, action: Record<string, any>, pool?: Record<string, any>) {
  const name = action.name ?? ''
  const source = pool ?? (action.limitedUse?.maxUses ? action : undefined)
  const cost = pool ? Math.max(1, Number(action.usesCost) || 1) : 1
  const charges = chargeCost(action)
  const consumes = consumesItem(action)
  if (source?.path && usesLeft(source) < cost) {
    report(tf('Character.NoUsesLeft', { name: pool ? pool.name ?? name : name }))
    return false
  }
  if (charges && itemChargesLeft(action) < charges) {
    report(tf('Character.NoChargesLeft', { name: action.source ?? name }))
    return false
  }
  if (consumes && itemQuantity(action) < 1) {
    report(tf('Character.NoneLeft', { name: action.source ?? name }))
    return false
  }
  if (source?.path) await character.increment(`${source.path}.limitedUse.numberUsed`, cost).catch(() => {})
  if (charges) await character.increment(`${action.sourcePath}.chargesUsed`, charges).catch(() => {})
  if (consumes) await useUpItem(character, action)
  return true
}

/** What is left after a use: the pool's uses (or the action's own), the item's charges, how many of the item. */
function leftLines(action: Record<string, any>, pool?: Record<string, any>) {
  const lines: string[] = []
  const uses = pool ?? (action.limitedUse?.maxUses && action.path ? action : undefined)
  if (uses) {
    const cost = pool ? Math.max(1, Number(action.usesCost) || 1) : 1
    lines.push(tf('Character.PoolLeft', { name: uses.name ?? '', left: Math.max(0, usesLeft(uses) - cost), count: uses.limitedUse?.maxUses ?? 0 }))
  }
  const charges = chargeCost(action)
  if (charges) {
    lines.push(tf('Character.PoolLeft', { name: action.source ?? '', left: Math.max(0, itemChargesLeft(action) - charges), count: action.sourceCharges ?? 0 }))
  }
  if (consumesItem(action)) {
    lines.push(tf('Character.ItemLeft', { name: action.source ?? '', count: Math.max(0, itemQuantity(action) - 1) }))
  }
  return lines
}

/**
 * Uses a self-healing action (Second Wind, a Potion of Healing): spends a use (of its pool, when
 * it spends another action's), its item's charges or one of its item, rolls its healing and adds
 * it to the character's hit points, and says how many came back.
 */
export async function useSelfHealing(character: Character, action: Record<string, any>, pool?: Record<string, any>) {
  const name = action.name ?? ''
  const formula = healingFormula(action)
  if (!formula) return
  const source = pool ?? action
  const cost = pool ? Math.max(1, Number(action.usesCost) || 1) : 1
  if (source.limitedUse?.maxUses && usesLeft(source) < cost) {
    return report(tf('Character.NoUsesLeft', { name: source.name ?? name }))
  }
  const charges = chargeCost(action)
  if (charges && itemChargesLeft(action) < charges) return report(tf('Character.NoChargesLeft', { name: action.source ?? name }))
  if (consumesItem(action) && itemQuantity(action) < 1) return report(tf('Character.NoneLeft', { name: action.source ?? name }))
  const rolled = await roll(formula, tf('Common.NameHealing', { name }), 'heal')
  if (!rolled) return
  const amount = Math.max(rolled.result ?? 0, 0)
  const lines = leftLines(action, pool)
  if (!(await spend(character, action, pool))) return
  change(character, (draft) => heal(draft, amount, Number(action.data?.hp?.maximum) || undefined))
  show({ title: name, tone: 'heal', lines: [tf('Character.Regained', { amount }), ...lines] })
}

/**
 * Uses an action that spends something: another's uses (Divine Spark, Turn Undead: Channel
 * Divinity's), its item's charges (Wand of Paralysis), one of its item (Alchemist's Fire) or one
 * of its own uses (Breath Weapon, Javelin of Lightning). Spends them, then shows its card with the save to make, what is left,
 * and its rolls.
 */
export async function useAction(character: Character, action: Record<string, any>, effect: Effect, pool?: Record<string, any>) {
  const left = leftLines(action, pool)
  if (!(await spend(character, action, pool))) return
  const lines: string[] = []
  if (effect.saveAbility && effect.dc !== undefined && effect.dc !== null && effect.dc !== '') {
    lines.push(tf('Character.SaveLine', { dc: effect.dc, ability: label('Ability', effect.saveAbility) }))
  }
  lines.push(...left)
  const actions: OutcomeAction[] = []
  if (effect.attack !== undefined && effect.attack !== null) {
    actions.push({ label: tf('Character.AttackButton', { bonus: signed(effect.attack) + signedDice(effect.dice) }), run: () => rollAttack(effect) })
  }
  actions.push(...effectRolls(effect))
  show({ title: effect.name, lines, actions })
}
