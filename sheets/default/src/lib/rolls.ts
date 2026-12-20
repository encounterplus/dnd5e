// The rolls the sheet reads and the roll card that follows them (lib/outcome.svelte, components/
// Outcome): an attack's total with its natural 20 or 1, then the damage as a roll of its own (the
// 2024 rules roll damage on a hit, and a critical hit rolls its dice twice); a cast's save and
// rolls at the level it was cast at; a self-healing action's hit points, added to the character's;
// an action that spends another's uses (Divine Spark, Channel Divinity's), its save and rolls.

import type { Character } from './character'
import { change } from './change'
import { rollDice } from './dice'
import { label, ordinal, t, tf } from './labels'
import { during, report } from './notice.svelte'
import { show, type OutcomeAction } from './outcome.svelte'
import { criticalFormula, d20, heal, healingFormula, naturalD20, signed, usesLeft } from './rules'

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
  healing?: string | null
  /** Dice that are neither damage nor healing (Bardic Inspiration's die). */
  roll?: string | null
  /** A spell whose duration is Concentration: casting it starts concentrating on it. */
  concentration?: boolean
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

/** The damage and healing buttons; after a critical hit, the critical damage first. */
function effectRolls(effect: Effect, critical = false): OutcomeAction[] {
  const actions: OutcomeAction[] = []
  if (effect.damage && critical) {
    const formula = criticalFormula(effect.damage)
    actions.push({ label: tf('Character.CriticalButton', { formula: withType(formula, effect.damageType) }), run: () => rollDamage(effect, formula) })
  }
  if (effect.damage) {
    actions.push({ label: tf('Character.DamageButton', { formula: withType(effect.damage, effect.damageType) }), run: () => rollDamage(effect) })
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
 * natural 20 (a critical hit) and a natural 1 (a miss) are read; the GM compares any other total.
 */
export async function rollAttack(effect: Effect) {
  const rolled = await roll(d20(effect.attack ?? 0), effect.name, 'attack')
  if (!rolled) return
  const natural = naturalD20(rolled)
  const line = natural === 20 ? t('Character.NaturalTwenty') : natural === 1 ? t('Character.NaturalOne') : tf('Character.AttackTotal', { total: rolled.result ?? '' })
  show({
    title: effect.name,
    tone: natural === 20 ? 'critical' : natural === 1 ? 'miss' : undefined,
    lines: [line],
    actions: natural === 1 ? [] : effectRolls(effect, natural === 20)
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
    actions.push({ label: tf('Character.AttackButton', { bonus: signed(effect.attack) }), run: () => rollAttack(effect) })
  }
  actions.push(...effectRolls(effect))
  show({ title: level ? tf('Character.CastAt', { name: effect.name, level: ordinal(level) }) : effect.name, lines, actions })
}

/**
 * Spends an action's uses: `cost` of its pool's (usesFrom) when it has one, else one of its own
 * when it has uses. `false`, with a notice, when too few are left.
 */
async function spend(character: Character, action: Record<string, any>, pool?: Record<string, any>) {
  const name = action.name ?? ''
  const source = pool ?? (action.limitedUse?.maxUses ? action : undefined)
  if (!source?.path) return true
  const cost = pool ? Math.max(1, Number(action.usesCost) || 1) : 1
  if (usesLeft(source) < cost) {
    report(tf('Character.NoUsesLeft', { name: pool ? pool.name ?? name : name }))
    return false
  }
  await character.increment(`${source.path}.limitedUse.numberUsed`, cost).catch(() => {})
  return true
}

/**
 * Uses a self-healing action (Second Wind): spends a use (of its pool, when it spends another
 * action's), rolls its healing and adds it to the character's hit points, and says how many came
 * back.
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
  const rolled = await roll(formula, tf('Common.NameHealing', { name }), 'heal')
  if (!rolled) return
  const amount = Math.max(rolled.result ?? 0, 0)
  await spend(character, action, pool)
  change(character, (draft) => heal(draft, amount))
  show({ title: name, tone: 'heal', lines: [tf('Character.Regained', { amount })] })
}

/**
 * Uses an action that spends another's uses (Divine Spark, Turn Undead: Channel Divinity's):
 * spends them, then shows its card with the save to make, the uses left, and its rolls.
 */
export async function useAction(character: Character, action: Record<string, any>, effect: Effect, pool: Record<string, any>) {
  if (!(await spend(character, action, pool))) return
  const lines: string[] = []
  if (effect.saveAbility && effect.dc !== undefined && effect.dc !== null && effect.dc !== '') {
    lines.push(tf('Character.SaveLine', { dc: effect.dc, ability: label('Ability', effect.saveAbility) }))
  }
  const cost = Math.max(1, Number(action.usesCost) || 1)
  lines.push(tf('Character.PoolLeft', { name: pool.name ?? '', left: Math.max(0, usesLeft(pool) - cost), count: pool.limitedUse?.maxUses ?? 0 }))
  const actions: OutcomeAction[] = []
  if (effect.attack !== undefined && effect.attack !== null) {
    actions.push({ label: tf('Character.AttackButton', { bonus: signed(effect.attack) }), run: () => rollAttack(effect) })
  }
  actions.push(...effectRolls(effect))
  show({ title: effect.name, lines, actions })
}
