// The rules the sheet applies itself (SRD 5.2.1, systems/dnd5e/rules): rolls and their formulas
// (higher-level spells, critical hits), healing, death saves, hit point dice and rests.
// Everything the transform derives (ability modifiers, saving throw and skill bonuses, AC,
// passives, uses) it reads from the view.

import type { Ability, CharacterData, ProficiencyLevel, Skill } from '../../../../cache/schemas/character'
import type { CharacterSnapshot } from './character'

export const abilities: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']

export const skills: Skill[] = [
  'acrobatics', 'animalHandling', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation', 'investigation',
  'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleightOfHand', 'stealth', 'survival'
]

export const senses = ['blindsight', 'darkvision', 'tremorsense', 'truesight'] as const

/** The passive scores the sheet shows: their key in `data`, the key of their name and their skill. */
export const passives = [
  { key: 'passivePerception', name: 'Sense.PassivePerception', skill: 'perception' },
  { key: 'passiveInvestigation', name: 'Sense.PassiveInvestigation', skill: 'investigation' },
  { key: 'passiveInsight', name: 'Sense.PassiveInsight', skill: 'insight' }
] as const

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

/**
 * A d20 roll with a bonus, `1d20+3`, less a `penalty` to every D20 Test (Exhaustion's,
 * `testPenalty`): the bonus shown stays as it is, the roll takes the penalty. `dice` are what every
 * roll of its kind adds (`testDice`: Bless's `+1d4`).
 */
export function d20(bonus: number | undefined, penalty = 0, dice = '') {
  const number = (Number(bonus ?? 0) || 0) - (Number(penalty) || 0)
  return `1d20${number ? `${number < 0 ? '-' : '+'}${Math.abs(number)}` : ''}${dice}`
}

/**
 * The dice every save (death saves included), ability check (initiative, skills and tools included)
 * or attack roll adds, `+1d4` or empty: the transform's testDice, from modifiers of
 * data.savingThrowDice, abilityCheckDice and attackDice (Bless, Bane, Guidance). Anything but dice
 * and numbers is left out, so a mistyped one can't stop the roll.
 */
export function testDice(snapshot: CharacterSnapshot, kind: 'save' | 'check' | 'attack') {
  const dice = String((snapshot.view.testDice as Record<string, unknown> | undefined)?.[kind] ?? '')
  return (dice.match(/[+-][^+-]+/g) ?? []).filter((term) => /^[+-](\d*d)?\d+$/i.test(term)).join('')
}

/**
 * Whether a save or a skill of the view is marked with Advantage and with Disadvantage (the
 * transform writes "true" or nothing). Reminders only: the player picks them in the roll link's menu.
 */
export function rollModes(check: unknown) {
  const { advantage, disadvantage } = (check ?? {}) as { advantage?: unknown, disadvantage?: unknown }
  return { advantage: !!advantage, disadvantage: !!disadvantage }
}

/** Dice added to a roll as they're shown after its bonus: `+1d4−1d6`. */
export function signedDice(dice = '') {
  return dice.replaceAll('-', '−')
}

/**
 * Whether the modifiers of the species, class features, feats and items are left out (the app does
 * it, by the entity's attribute). The character's own modifiers still count.
 */
export function ignoresModifiers(snapshot: CharacterSnapshot) {
  return snapshot.model.attributes?.ignoreModifiers === true
}

// EXHAUSTION

/**
 * Whether the character plays by the 2014 rules: its ruleset is `5e` (the view's, which falls
 * back to the system's setting). Anything else, none included, is the 2024 rules (SRD 5.2.1).
 */
export function rules2014(snapshot: CharacterSnapshot) {
  return (snapshot.view.attributes as Record<string, unknown> | undefined)?.ruleset === '5e'
}

/** The Exhaustion level, 0–6. */
export function exhaustionLevel(snapshot: CharacterSnapshot) {
  return Math.max(0, Math.min(6, Number(snapshot.model.data.exhaustion) || 0))
}

/**
 * What every D20 Test the sheet rolls loses (SRD 5.2.1 Exhaustion: 2 × the level): checks, saves,
 * attacks, initiative and death saves. None under the 2014 rules, whose levels give disadvantage.
 */
export function testPenalty(snapshot: CharacterSnapshot) {
  return rules2014(snapshot) ? 0 : exhaustionLevel(snapshot) * 2
}

/** The Speed lost to Exhaustion (2024: 5 ft. × the level); none under the 2014 rules. */
export function speedPenalty(snapshot: CharacterSnapshot) {
  return rules2014(snapshot) ? 0 : exhaustionLevel(snapshot) * 5
}

/**
 * The walking Speed the sheet shows: the species' (`walk`), less Exhaustion's, and 10 ft. less in
 * heavy armor whose Strength requirement is above the score.
 */
export function walkingSpeed(snapshot: CharacterSnapshot) {
  const view = snapshot.view.data
  const armor = snapshot.view.activeArmor as any
  const walk = Number((view.species?.name ? view.species : view.race)?.speed?.walk ?? 30)
  const exhausted = speedPenalty(snapshot)
  const tooHeavy = !!armor && armor.type === 'heavyArmor' && Number(armor.str) > Number(view.abilities?.str?.value ?? 10)
  return { speed: Math.max(0, walk - exhausted - (tooHeavy ? 10 : 0)), walk, exhausted, tooHeavy }
}

/**
 * The maximum hit points while none is stored: the average from the classes, with what modifiers
 * add to the maximum (Aid). Beside a stored one, which nothing changes, the average alone.
 */
export function averageHitPoints(snapshot: CharacterSnapshot) {
  const stored = snapshot.model.data.hp?.maximum
  const worked = stored === undefined || stored === null ? snapshot.view.data.hp?.maximum : undefined
  return Number(worked ?? snapshot.view.hpAverage) || undefined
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
 * @cantripDice…) filled in; braces end a name before what follows it, `@{cantripDice}d10`. A
 * path reads through the values (`@data.abilities.wis.modifier`, when they hold the character's
 * `data`, as the Actions tab gives them).
 */
export function fillFormula(formula: string | undefined, action: Record<string, any>) {
  return (formula ?? '').replace(/@\{([\w.]+)\}|@(\w+(?:\.\w+)*)/g, (_, braced, plain) => {
    let value: any = action
    for (const key of String(braced ?? plain).split('.')) value = value?.[key]
    return String(Number(value ?? 0) || 0)
  })
}

/** The functions a formula may use, as the app's own arithmetic has them (the GM card's). */
const functions: Record<string, (...values: number[]) => number> = {
  floor: (value) => Math.floor(value), ceil: (value) => Math.ceil(value), round: (value) => Math.round(value),
  abs: (value) => Math.abs(value), min: (...values) => Math.min(...values), max: (...values) => Math.max(...values)
}

/**
 * The whole number `+ - * /` arithmetic with `functions` comes to, or `null` for anything else
 * (dice, a name it doesn't know). A division rounds down, as the rules do; inside a function it's
 * exact, so that `ceil(7 / 2)` is 4.
 */
export function evaluate(expression: string): number | null {
  const text = expression.replace(/\s+/g, '').toLowerCase()
  const tokens = text.match(/\d+(?:\.\d+)?|[a-z]+|[-+*/(),]/g)
  if (!tokens || tokens.join('') !== text) return null
  let position = 0
  let depth = 0
  const peek = () => tokens[position]
  function expect(token: string) {
    if (tokens![position++] !== token) throw new Error()
  }
  function factor(): number {
    const token = tokens![position++]
    if (token === '-') return -factor()
    if (token === '+') return factor()
    if (token === '(') {
      const value = sum()
      expect(')')
      return value
    }
    if (token && Object.hasOwn(functions, token)) {
      expect('(')
      depth++
      const values = [sum()]
      while (peek() === ',') {
        position++
        values.push(sum())
      }
      depth--
      expect(')')
      return functions[token](...values)
    }
    const value = Number(token)
    if (Number.isNaN(value)) throw new Error()
    return value
  }
  function product(): number {
    let value = factor()
    while (peek() === '*' || peek() === '/') {
      if (tokens![position++] === '*') value *= factor()
      else {
        value /= factor()
        if (!depth) value = Math.floor(value)
      }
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
    const value = Math.floor(sum())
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
  return evaluate(fillFormula(dc, action)) ?? dc
}

/**
 * A roll's formula, `1d8 + 3`: its variables filled in from `values`, the numbers added up into
 * one at the end (`1d8 + 1 + 1` → `1d8 + 2`), a zero dropped.
 */
export function rollFormula(formula: string | undefined, values: Record<string, any>) {
  if (!formula) return null
  const filled = fillFormula(String(formula), values)
  // arithmetic alone is worked out (Preserve Life's 5 * @classLevel → 15)
  const whole = evaluate(filled)
  if (whole !== null) return whole ? String(whole) : null
  // no dice of a kind (Sear Undead's @{abilityModifier}d8 at +0) are left out
  const list = terms(filled).filter((term) => !(term.faces && !term.count))
  const total = list.reduce((sum, term) => sum + (term.value !== undefined ? term.sign * term.value : 0), 0)
  const rest = list.filter((term) => term.value === undefined)
  if (total) rest.push({ sign: total < 0 ? -1 : 1, value: Math.abs(total), text: '' })
  return joinTerms(rest) || null
}

/** An action's damage roll, `1d8 + 3`. */
export function damageFormula(action: Record<string, any>) {
  return rollFormula(action.damage, action)
}

/** An action's healing roll, `1d10 + 3` (Second Wind's `1d10 + @classLevel`). */
export function healingFormula(action: Record<string, any>) {
  return rollFormula(action.healing, action)
}

/** An action's other roll, neither damage nor healing: Bardic Inspiration's `1d@{scale}` → `1d8`. */
export function otherRoll(action: Record<string, any>) {
  return rollFormula(action.roll, action)
}

/**
 * The action whose uses an action spends (its usesFrom: Divine Spark's Channel Divinity), among
 * the transform's actions: one of the same class first, since each class has its own, else any
 * with uses. `undefined` when it names none or none is found.
 */
export function poolOf(action: Record<string, any>, actions: Record<string, any>[]) {
  const name = String(action.usesFrom ?? '').trim().toLowerCase()
  if (!name) return undefined
  const pools = actions.filter((each) => each !== action && each.path && each.limitedUse?.maxUses && String(each.name ?? '').trim().toLowerCase() === name)
  return pools.find((each) => action.className && each.className === action.className) ?? pools[0]
}

/** The uses a pool has left. */
export function usesLeft(pool: Record<string, any>) {
  return Math.max(0, (Number(pool.limitedUse?.maxUses) || 0) - (Number(pool.limitedUse?.numberUsed) || 0))
}

/** The charges left in the item an action or a granted spell comes from (the transform's sourceCharges). */
export function itemChargesLeft(entry: Record<string, any>) {
  return Math.max(0, (Number(entry.sourceCharges) || 0) - (Number(entry.sourceChargesUsed) || 0))
}

/** How many of the item an action or a granted spell comes from are left: a copy without a quantity is one. */
export function itemQuantity(entry: Record<string, any>) {
  const quantity = entry.sourceQuantity
  return quantity === undefined || quantity === null || quantity === '' ? 1 : Math.max(0, Number(quantity) || 0)
}

// DICE TERMS

interface Term { sign: 1 | -1, count?: number, faces?: number, value?: number, text: string }

/**
 * A formula's terms: `2d8 + 3 - 1d4` → dice and numbers with their signs; others kept as text. A
 * term is split off outside brackets only, and one without dice is worked out, as is the number of
 * dice: `1d6 + floor(7 / 2)` → 1d6 and 3, `max(1, 2)d8` → 2d8. The app's roller knows no functions.
 */
function terms(formula: string): Term[] {
  const result: Term[] = []
  for (const { sign, text } of splitTerms(formula.replace(/\s+/g, ''))) {
    const value = evaluate(text)
    const dice = text.match(/^(.*)d(\d+)$/i)
    const count = dice && (dice[1] === '' ? 1 : evaluate(dice[1]))
    if (value !== null) result.push({ sign: value < 0 ? (sign < 0 ? 1 : -1) : sign, value: Math.abs(value), text })
    else if (dice && count !== null) result.push({ sign, count: Math.max(0, count), faces: Number(dice[2]), text })
    else result.push({ sign, text })
  }
  return result
}

/** The parts of a formula between its `+` and `-` outside brackets; a sign after `*` or `/` is its number's. */
function splitTerms(formula: string) {
  const result: { sign: 1 | -1, text: string }[] = []
  let sign: 1 | -1 = 1
  let text = ''
  let depth = 0
  for (const char of formula) {
    if (depth === 0 && (char === '+' || char === '-') && !/[*/]$/.test(text)) {
      if (text) {
        result.push({ sign, text })
        sign = 1
        text = ''
      }
      if (char === '-') sign = sign < 0 ? 1 : -1
      continue
    }
    if (char === '(') depth++
    if (char === ')') depth--
    text += char
  }
  if (text) result.push({ sign, text })
  return result
}

function joinTerms(list: Term[]) {
  return list.map((term, index) => {
    const text = term.faces ? `${term.count}d${term.faces}` : term.value !== undefined ? String(term.value) : term.text
    return index === 0 ? (term.sign < 0 ? `-${text}` : text) : `${term.sign < 0 ? '-' : '+'} ${text}`
  }).join(' ')
}

/**
 * A spell's roll at a higher slot level: `perLevel` added `steps` times, like dice merged into the
 * formula's (Fireball at 5th: `8d6` and 2 × `1d6` → `10d6`; Cure Wounds at 2nd: `2d8 + 3` and
 * `2d8` → `4d8 + 3`). Without a step or what each adds, the formula as it is.
 */
export function atLevel(formula: string | null, perLevel: string | null | undefined, steps: number) {
  if (!formula || !perLevel || steps <= 0) return formula
  const list = terms(formula)
  for (const extra of terms(perLevel)) {
    const same = extra.faces ? list.find((term) => term.faces === extra.faces && term.sign === extra.sign) : undefined
    if (same && extra.count) same.count = (same.count ?? 0) + extra.count * steps
    else if (extra.count) list.push({ ...extra, count: extra.count * steps })
    else if (extra.value !== undefined) {
      const number = list.find((term) => term.value !== undefined && term.sign === extra.sign)
      if (number) number.value = (number.value ?? 0) + extra.value * steps
      else list.push({ ...extra, value: extra.value * steps })
    } else {
      for (let step = 0; step < steps; step++) list.push(extra)
    }
  }
  return joinTerms(list)
}

/** The damage of a critical hit: every die rolled twice, what's added once (`1d8 + 3` → `2d8 + 3`). */
export function criticalFormula(formula: string) {
  return joinTerms(terms(formula).map((term) => (term.faces ? { ...term, count: (term.count ?? 1) * 2 } : term)))
}

/** The face of the d20 that counted (the higher or lower one with advantage or disadvantage). */
export function naturalD20(roll: EPRoll | null | undefined) {
  const group = roll?.dice?.find((dice) => dice.faces === 20)
  return group?.rolls.find((die) => !die.dropped)?.value
}

// HIT POINTS

type Draft = CharacterData

/** Damage: the temporary hit points go first, and the others stop at 0. */
export function damage(data: Draft, amount: number) {
  data.hp ??= {}
  const temporary = data.hp.temporary ?? 0
  const absorbed = Math.min(temporary, amount)
  if (temporary > absorbed) data.hp.temporary = temporary - absorbed
  else delete data.hp.temporary
  data.hp.current = Math.max(0, (data.hp.current ?? 0) - (amount - absorbed))
}

/** The DC of the Constitution save that keeps concentration after `amount` of damage: half of it, 10 to 30. */
export function concentrationDC(amount: number) {
  return Math.min(30, Math.max(10, Math.floor(amount / 2)))
}

/**
 * Healing up to the maximum: the stored one, else `average` (the transform's, worked out from the
 * classes), else no limit rather than none at all; any healing at 0 hit points clears the death saves.
 * It starts from 0 when they are below it (damage can take the stored number there).
 */
export function heal(data: Draft, amount: number, average?: number) {
  data.hp ??= {}
  const current = Math.max(0, data.hp.current ?? 0)
  const maximum = data.hp.maximum ?? average ?? 0
  // hit points over the maximum, written by hand, stay as they are
  data.hp.current = maximum > 0 ? Math.max(current, Math.min(current + amount, maximum)) : current + amount
  delete data.deathSaves
}

// RESTS

type Uses = { limitedUse?: { numberUsed?: number, resetOn?: string, shortRestRegain?: number, shortRestFromLevel?: number } }
type Granting = { actions?: Uses[], spells?: Uses[] }

/** A trait's, feat's or class feature's actions and spells, and those of each of its options (chosen or not). */
function granted(source: Granting & { options?: Granting[] }) {
  return [source, ...(source.options ?? [])].flatMap((entry) => [...(entry.actions ?? []), ...(entry.spells ?? [])])
}

/**
 * Everything with uses the character stores, with the level its uses go by (a class feature's
 * the class level, the others the character level): its own actions and spells (Mystic Arcanum),
 * and the actions and spells its items, feats, species traits (and their options) and class
 * features grant (the transform gathers the same ones).
 */
function storedActions(data: Draft): { uses: Uses, level: number }[] {
  const level = (data.classes ?? []).reduce((sum, entry) => sum + (Number(entry.level) || 0), 0) || 1
  const atLevel = (list: Uses[], at = level) => list.map((uses) => ({ uses, level: at }))
  return [
    ...atLevel(data.actions ?? []),
    ...atLevel((data.spells ?? []) as Uses[]),
    ...atLevel((data.items ?? []).flatMap((item) => [...(item.actions ?? []), ...(item.spells ?? [])])),
    ...atLevel((data.feats ?? []).flatMap(granted)),
    ...atLevel((data.species?.traits ?? []).flatMap(granted)),
    ...(data.classes ?? []).flatMap((entry) => atLevel((entry.features ?? []).flatMap((feature) => granted(feature as Granting & { options?: Granting[] })), Number(entry.level) || 1))
  ]
}

/**
 * Uses that a rest of `kind` recharges: a long rest all of them, a short rest its own (and all of
 * those that recharge on one from a level reached: Bardic Inspiration from Bard 5) and, of the
 * others, as many as it gives back (shortRestRegain: Channel Divinity's one).
 */
function resetUses(data: Draft, kind: 'short' | 'long') {
  for (const { uses, level } of storedActions(data)) {
    const limited = uses.limitedUse
    if (!limited?.numberUsed) continue
    const shortRest = limited.resetOn === 'shortRest' || (!!limited.shortRestFromLevel && level >= limited.shortRestFromLevel)
    if (kind === 'long' || shortRest) limited.numberUsed = 0
    else if (limited.shortRestRegain) limited.numberUsed = Math.max(0, limited.numberUsed - limited.shortRestRegain)
  }
}

/**
 * A Short Rest: Pact Magic slots and short rest uses come back, and some of the others
 * (shortRestRegain). Hit Point Dice are spent one by one.
 */
export function shortRest(data: Draft) {
  if (data.pactMagic?.used) data.pactMagic.used = 0
  resetUses(data, 'short')
}

/**
 * A Long Rest: all hit points (the stored maximum, else `average`, the transform's) and Hit Point
 * Dice, every spell slot and use, one level of Exhaustion less, temporary hit points and death
 * saves gone.
 */
export function longRest(data: Draft, average?: number) {
  data.hp ??= {}
  data.hp.current = data.hp.maximum ?? average ?? data.hp.current ?? 0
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

// DEATH SAVES

export type DeathSave = 'success' | 'failure' | 'twoFailures' | 'regain'

/**
 * A Death Saving Throw's result on the saves (SRD 5.2.1): a natural 20 regains 1 Hit Point (which
 * clears them), a natural 1 is two failures, 10 or more a success, less a failure; at most 3 of each.
 */
export function deathSave(data: Draft, natural: number | undefined, total: number): DeathSave {
  if (natural === 20) {
    data.hp ??= {}
    data.hp.current = Math.max(data.hp.current ?? 0, 0)
    heal(data, 1)
    return 'regain'
  }
  data.deathSaves ??= {}
  const saves = data.deathSaves
  if (natural === 1) {
    saves.failures = Math.min(3, (saves.failures ?? 0) + 2)
    return 'twoFailures'
  }
  if (total >= 10) {
    saves.successes = Math.min(3, (saves.successes ?? 0) + 1)
    return 'success'
  }
  saves.failures = Math.min(3, (saves.failures ?? 0) + 1)
  return 'failure'
}

// CARRYING

/** Carrying Capacity's factor by size (SRD 5.2.1 Rules Glossary): Strength × 15 lb. for Small and Medium. */
const carryFactor: Record<string, number> = { T: 7.5, S: 15, M: 15, L: 30, H: 60, G: 120, C: 120 }

/** The weight in pounds the character can carry, by its Strength score and size (Medium when it has none). */
export function carryingCapacity(strength: number, size?: string) {
  return strength * (carryFactor[size ?? 'M'] ?? 15)
}

// CONCENTRATION

/**
 * Starts concentrating on `name` (a spell whose duration is Concentration, as Cast does): what the
 * character was concentrating on before ends, as the rules have it. The flag is what the
 * combatant's Concentration status effect mirrors (config.json).
 */
export function startConcentration(data: Draft, name: string) {
  data.concentrating = true
  data.concentration = name
}

/** Ends concentration: the flag off (the status effect comes off with it) and the name gone. */
export function endConcentration(data: Draft) {
  data.concentrating = false
  delete data.concentration
}

