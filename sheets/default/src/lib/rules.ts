// The rules the sheet applies itself (SRD 5.2.1, systems/dnd5e/rules): rolls, healing,
// death saves, hit point dice and rests. Everything the transform derives (ability modifiers,
// saving throw and skill bonuses, AC, passives) it reads from the view.

import type { Ability, CharacterData, ProficiencyLevel, Skill } from '../../../../cache/schemas/character'

export const abilities: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

export const skills: Skill[] = [
  'acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation',
  'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleightOfHand', 'stealth', 'survival'
]

export const coins = ['cp', 'sp', 'ep', 'gp', 'pp'] as const

/** The XP each level starts at (Character Advancement; types.json LevelToXP). */
export const levelXP: Record<number, number> = {
  1: 0, 2: 300, 3: 900, 4: 2700, 5: 6500, 6: 14000, 7: 23000, 8: 34000, 9: 48000, 10: 64000,
  11: 85000, 12: 100000, 13: 120000, 14: 140000, 15: 165000, 16: 195000, 17: 225000, 18: 265000, 19: 305000, 20: 355000
}

/** `+2`, `−1`, `+0`. */
export function signed(value: number | undefined) {
  const number = Number(value ?? 0) || 0
  return number < 0 ? `−${-number}` : `+${number}`
}

/** A d20 roll with a bonus, `1d20+3`. */
export function d20(bonus: number | undefined) {
  const number = Number(bonus ?? 0) || 0
  return number ? `1d20${number < 0 ? '-' : '+'}${Math.abs(number)}` : '1d20'
}

/** The next proficiency a mark's click gives: none, proficient, expertise, half, none. */
export function nextProficiency(current?: ProficiencyLevel | string): ProficiencyLevel | null {
  switch (current) {
    case 'proficient': return 'expertise'
    case 'expertise': return 'half'
    case 'half': return null
    default: return 'proficient'
  }
}

// ACTIONS

/**
 * An action's formula with its `@` variables (the transform's: @abilityModifier, @proficiency,
 * @cantripDice…) filled in; braces end a name before what follows it, `@{cantripDice}d10`.
 */
export function fillFormula(formula: string | undefined, action: Record<string, any>) {
  return (formula ?? '').replace(/@\{?(\w+)\}?/g, (_, name) => String(Number(action[name] ?? 0) || 0))
}

/** The value of `+ - * /` arithmetic over whole numbers, or `null` for anything else (dice). */
export function evaluate(expression: string): number | null {
  const tokens = expression.replace(/\s+/g, '').match(/\d+|[-+*/()]/g)
  if (!tokens || tokens.join('') !== expression.replace(/\s+/g, '')) return null
  let position = 0
  const peek = () => tokens[position]
  function factor(): number {
    const token = tokens![position++]
    if (token === '-') return -factor()
    if (token === '+') return factor()
    if (token === '(') {
      const value = sum()
      position++
      return value
    }
    const value = Number(token)
    if (Number.isNaN(value)) throw new Error()
    return value
  }
  function product(): number {
    let value = factor()
    while (peek() === '*' || peek() === '/') {
      value = tokens![position++] === '*' ? value * factor() : Math.floor(value / factor())
    }
    return value
  }
  function sum(): number {
    let value = product()
    while (peek() === '+' || peek() === '-') {
      value = tokens![position++] === '+' ? value + product() : value - product()
    }
    return value
  }
  try {
    const value = sum()
    return position === tokens.length && Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

/** An action's attack bonus: its formula worked out, or `null` without one. */
export function attackBonus(action: Record<string, any>) {
  return action.attack ? evaluate(fillFormula(String(action.attack), action)) : null
}

/** An action's save DC: a formula worked out (8 + @abilityModifier + @proficiency), or as written. */
export function saveDC(action: Record<string, any>) {
  const dc = String(action.savingThrow ?? '')
  return dc.includes('@') ? evaluate(fillFormula(dc, action)) : dc
}

/** An action's damage roll, `1d8 + 3`: the formula with its variables filled in and zeros dropped. */
export function damageFormula(action: Record<string, any>) {
  if (!action.damage) return null
  const filled = fillFormula(String(action.damage), action)
  const parts = filled.split(/\s*\+\s*/).filter((part) => part && part !== '0')
  return parts.join(' + ').replace(/\+ -/g, '- ') || null
}

// HIT POINTS

type Draft = CharacterData

/** Healing up to the maximum; any healing at 0 hit points clears the death saves. */
export function heal(data: Draft, amount: number) {
  data.hp ??= {}
  const maximum = data.hp.maximum ?? 0
  data.hp.current = Math.min((data.hp.current ?? 0) + amount, maximum)
  delete data.deathSaves
}

// RESTS

/**
 * Everything with uses the character stores: its own actions, and the actions and spells its
 * items, feats, species traits and class features grant (the transform gathers the same ones).
 */
function storedActions(data: Draft): { limitedUse?: { numberUsed?: number, resetOn?: string } }[] {
  return [
    ...(data.actions ?? []),
    ...(data.items ?? []).flatMap((item) => [...(item.actions ?? []), ...(item.spells ?? [])]),
    ...(data.feats ?? []).flatMap((feat) => [...(feat.actions ?? []), ...(feat.spells ?? [])]),
    ...(data.species?.traits ?? []).flatMap((trait) => [...(trait.actions ?? []), ...(trait.spells ?? [])]),
    ...(data.classes ?? []).flatMap((entry) => (entry.features ?? []).flatMap((feature) => feature.actions ?? []))
  ]
}

/** Uses that a rest of `kind` recharges: a short rest its own, a long rest all of them. */
function resetUses(data: Draft, kind: 'short' | 'long') {
  for (const action of storedActions(data)) {
    const reset = action.limitedUse?.resetOn
    if (action.limitedUse?.numberUsed && (kind === 'long' || reset === 'shortRest')) {
      action.limitedUse.numberUsed = 0
    }
  }
}

/** A Short Rest: Pact Magic slots and short rest uses come back. Hit Point Dice are spent one by one. */
export function shortRest(data: Draft) {
  if (data.pactMagic?.used) data.pactMagic.used = 0
  resetUses(data, 'short')
}

/**
 * A Long Rest: all hit points and Hit Point Dice, every spell slot and use, one level of
 * Exhaustion less, temporary hit points and death saves gone.
 */
export function longRest(data: Draft) {
  data.hp ??= {}
  data.hp.current = data.hp.maximum ?? data.hp.current ?? 0
  delete data.hp.temporary
  delete data.deathSaves
  for (const slots of Object.values(data.spellSlots ?? {})) {
    if (slots?.used) slots.used = 0
  }
  if (data.pactMagic?.used) data.pactMagic.used = 0
  for (const entry of data.classes ?? []) {
    if (entry.hitDiceSpent) entry.hitDiceSpent = 0
  }
  if (data.exhaustion) data.exhaustion -= 1
  resetUses(data, 'long')
}
