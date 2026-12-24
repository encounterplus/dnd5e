// How a number on the sheet is worked out, part by part, for the breakdown panel
// (components/Breakdown): the transform's formulas (views/transforms/character.json), with the
// modifiers by name (the view's data.modifiers) in the app's order. The total is always the view's,
// what the sheet shows: what the parts don't explain is listed as Other, so change a formula here
// when the transform's changes.

import type { Ability, Skill } from '../../../../cache/schemas/character'
import type { CharacterSnapshot } from './character'
import { label, t, tf } from './labels'
import { evaluate, fillFormula, signed, signedDice, testDice, testPenalty, walkingSpeed } from './rules'

/** What a breakdown can be opened for. */
export type BreakdownOf =
  | { kind: 'ac' | 'initiative' | 'speed' }
  | { kind: 'ability' | 'save', key: Ability }
  | { kind: 'skill', key: Skill }

export type Part = {
  name: string
  value: string
  note?: string
  /** It doesn't count: a limit already met, or a part a final value replaces. */
  unused?: boolean
}

export type Section = {
  /** Its heading, when a panel has more than one. */
  title?: string
  parts: Part[]
  totals: { name: string, value: string }[]
  /** What the roll adds besides the total: Exhaustion's penalty, Bless's dice. */
  rolls?: Part[]
}

type Modifier = { name?: string, mode?: string, attribute?: string, value?: string | number }

/** The order the app applies an attribute's modifiers in, whatever order they come in. */
const order = ['add', 'multiply', 'downgrade', 'upgrade', 'override']
const step = ({ mode }: Modifier) => {
  const place = order.indexOf(mode ?? 'override')
  return place < 0 ? order.length - 1 : place
}

const multipliers: Record<string, number> = { half: 0.5, proficient: 1, expertise: 2 }

function modifiersOf(snapshot: CharacterSnapshot, path: string): Modifier[] {
  const list = (snapshot.view.data as any).modifiers
  return Array.isArray(list) ? list.filter((modifier) => modifier?.attribute === path) : []
}

const nameOfModifier = (modifier: Modifier) => modifier.name?.trim() || t('Common.Unnamed')

/** A copy of `source` with `value` at `path`, the rest shared. */
function withValue(source: any, path: string[], value: number): any {
  const [key, ...rest] = path
  return { ...source, [key]: rest.length ? withValue(source?.[key], rest, value) : value }
}

/** The parts of one number, and what they come to so far. */
class Sum {
  parts: Part[] = []
  value = 0

  constructor(private snapshot: CharacterSnapshot) {}

  add(name: string, value: number, note?: string) {
    // the first part is what the others add to: no sign
    this.parts.push({ name, value: this.parts.length ? signed(value) : String(value), note })
    this.value += value
  }

  /** A bonus, which always has its sign and is left out when it's 0. */
  bonus(name: string, value: number, note?: string) {
    if (!value) return
    this.parts.push({ name, value: signed(value), note })
    this.value += value
  }

  /** A final value: the parts before it no longer count. */
  replace(name: string, value: number, note?: string, sign = false) {
    for (const part of this.parts) part.unused = true
    this.parts.push({ name, value: sign ? signed(value) : String(value), note })
    this.value = value
  }

  /** The modifiers of the number at `path` (the app's `Modifier.Mode`), on top of the parts so far. */
  modifiers(path: string, sign = false) {
    const { snapshot } = this
    for (const modifier of modifiersOf(snapshot, path).sort((a, b) => step(a) - step(b))) {
      const name = nameOfModifier(modifier)
      const text = String(modifier.value ?? '').trim()
      if (!text) continue
      // a formula reads the running total as the app's does ("to a maximum of 30":
      // min(1, max(0, 30 - @data.abilities.str.value)))
      const read = withValue({ ...snapshot.view }, path.split('.'), this.value)
      const value = text.includes('@') ? evaluate(fillFormula(text, read)) : Number(text)
      if (value === null || !Number.isFinite(value)) {
        this.parts.push({ name, value: text, note: t('Character.NotApplied'), unused: true })
        continue
      }
      const shown = sign ? signed(value) : String(value)
      switch (modifier.mode) {
        case 'add':
          this.parts.push({ name, value: signed(value), unused: !value, note: value ? undefined : t('Character.NotApplied') })
          this.value += value
          break
        case 'multiply':
          this.parts.push({ name, value: `×${value}` })
          this.value = Math.floor(this.value * value)
          break
        case 'upgrade':
        case 'downgrade': {
          const limit = tf(modifier.mode === 'upgrade' ? 'Character.AtLeast' : 'Character.AtMost', { value: shown })
          if (modifier.mode === 'upgrade' ? value > this.value : value < this.value) this.replace(name, value, limit, sign)
          else this.parts.push({ name, value: shown, note: `${limit} · ${t('Character.NotApplied')}`, unused: true })
          break
        }
        default:
          this.replace(name, value, undefined, sign)
      }
    }
  }

  /** The modifiers of a total of its own that this one adds (the bonus to every save), its parts among these. */
  shared(path: string) {
    const sum = new Sum(this.snapshot)
    sum.modifiers(path, true)
    this.parts.push(...sum.parts)
    this.value += sum.value
  }

  /** The Proficiency Bonus by the level, with what raised it over the stored one (Keen Senses). */
  proficiency(level: string | undefined, stored: string | undefined, path: string) {
    const bonus = Math.floor(Number(this.snapshot.view.data.proficiencyBonus ?? 2) * (multipliers[level ?? ''] ?? 0))
    if (!level || !bonus) return
    const from = level === stored ? [] : modifiersOf(this.snapshot, path).filter(({ value }) => value === level).map(nameOfModifier)
    this.bonus(t('Monster.ProficiencyBonus'), bonus, [label('ProficiencyLevel', level), ...from].join(' · '))
  }

  /** The player's own final value, when there is one, else what the parts leave of the view's `total`. */
  finish(total: number, override?: unknown, sign = false) {
    if (override !== undefined && override !== null && override !== '') {
      this.replace(t('Character.Override'), total, undefined, sign)
    } else {
      this.bonus(t('Common.Other'), total - this.value)
    }
    return this.parts
  }
}

/** What a roll takes besides its bonus: Exhaustion's penalty and the dice modifiers add. */
function rollParts(snapshot: CharacterSnapshot, kind: 'save' | 'check'): Part[] {
  const penalty = testPenalty(snapshot)
  const parts: Part[] = penalty ? [{ name: t('Character.Exhaustion'), value: signed(-penalty) }] : []
  const sources = modifiersOf(snapshot, kind === 'save' ? 'data.savingThrowDice' : 'data.abilityCheckDice')
  const plain = (value: unknown) => String(value ?? '').replace(/\s+/g, '').replace(/^\+/, '')
  for (const term of testDice(snapshot, kind).match(/[+-][^+-]+/g) ?? []) {
    const source = sources.find(({ value }) => plain(value) === plain(term))
    parts.push({ name: source ? nameOfModifier(source) : t('Common.Other'), value: signedDice(term) })
  }
  return parts
}

function armorClass(snapshot: CharacterSnapshot): Section[] {
  const view = snapshot.view.data
  const armor = snapshot.view.activeArmor as any
  const shield = snapshot.view.activeShield as any
  const dexterity = Number(view.abilities?.dex?.modifier ?? 0)
  const sum = new Sum(snapshot)
  if (Number(armor?.ac) > 0) {
    const bonus = Number(snapshot.view.armorBonus) || 0
    sum.add(armor.name ?? t('Class.Armor'), Number(armor.ac) + bonus, bonus ? `${armor.ac} ${bonus < 0 ? '−' : '+'} ${Math.abs(bonus)}` : undefined)
    if (armor.type === 'mediumArmor' && dexterity > 2) sum.add(label('Ability', 'dex'), 2, tf('Character.AtMost', { value: signed(2) }))
    else if (armor.type !== 'heavyArmor') sum.add(label('Ability', 'dex'), dexterity)
  } else {
    // without armor, the best calculation there is (Unarmored Defense), or the player's own
    sum.add(t('Character.BaseScore'), 10)
    sum.add(label('Ability', 'dex'), dexterity)
    sum.modifiers('data.unarmoredAC')
    const own = snapshot.model.data.unarmoredAC
    if (own !== undefined && own !== null) sum.replace(t('Character.UnarmoredAC'), Number(view.unarmoredAC ?? own))
  }
  if (shield?.type === 'shield') sum.bonus(shield.name ?? label('Armor', 'shield'), (Number(shield.ac) || 0) + (Number(snapshot.view.shieldBonus) || 0))
  sum.modifiers('data.ac')
  const total = Number(view.ac ?? 10)
  return [{ parts: sum.finish(total, snapshot.model.data.ac), totals: [{ name: t('Common.ArmorClass'), value: String(total) }] }]
}

function initiative(snapshot: CharacterSnapshot): Section[] {
  const view = snapshot.view.data
  const sum = new Sum(snapshot)
  sum.parts.push({ name: label('Ability', 'dex'), value: signed(view.abilities?.dex?.modifier) })
  sum.value = Number(view.abilities?.dex?.modifier ?? 0)
  sum.shared('data.abilityCheckBonus')
  sum.proficiency(view.initiativeProficiency, snapshot.model.data.initiativeProficiency, 'data.initiativeProficiency')
  sum.modifiers('data.initiativeBonus', true)
  const total = Number(view.initiativeBonus ?? 0)
  return [{
    parts: sum.finish(total, snapshot.model.data.initiativeBonus, true),
    totals: [{ name: t('Common.Initiative'), value: signed(total) }],
    rolls: rollParts(snapshot, 'check')
  }]
}

function speed(snapshot: CharacterSnapshot): Section[] {
  const { model, view } = snapshot
  const { speed, walk, exhausted, tooHeavy } = walkingSpeed(snapshot)
  const own = view.data.species?.name ? model.data.species : model.data.race
  const sum = new Sum(snapshot)
  // without a Speed of its own, the sheet's 30, or only what modifiers give
  sum.add(own?.name || t('Character.BaseScore'), Number(own?.speed?.walk ?? (view.data.species?.speed?.walk === undefined ? 30 : 0)))
  if (view.data.species?.name) sum.modifiers('data.species.speed.walk')
  sum.finish(walk)
  sum.bonus(t('Character.Exhaustion'), -exhausted)
  if (tooHeavy) {
    const armor = view.activeArmor as any
    sum.bonus(armor?.name ?? t('Class.Armor'), -10, tf('Character.NeedsStrength', { score: armor?.str }))
  }
  return [{ parts: sum.parts, totals: [{ name: t('Common.Speed'), value: `${speed} ft.` }] }]
}

function savingThrow(snapshot: CharacterSnapshot, key: Ability): Section {
  const ability = snapshot.view.data.abilities?.[key]
  const stored = snapshot.model.data.abilities?.[key]?.savingThrow
  const path = `data.abilities.${key}.savingThrow`
  const sum = new Sum(snapshot)
  sum.parts.push({ name: label('Ability', key), value: signed(ability?.modifier) })
  sum.value = Number(ability?.modifier ?? 0)
  sum.proficiency(ability?.savingThrow?.proficiency, stored?.proficiency, `${path}.proficiency`)
  sum.bonus(t('Character.OtherBonus'), Number(stored?.otherBonus ?? 0))
  sum.shared('data.savingThrowBonus')
  sum.modifiers(`${path}.bonus`, true)
  const total = Number(ability?.savingThrow?.bonus ?? 0)
  return {
    parts: sum.finish(total, stored?.bonus, true),
    totals: [{ name: t('Character.SavingThrow'), value: signed(total) }],
    rolls: rollParts(snapshot, 'save')
  }
}

/** The score with its modifier, the check when more than the modifier goes into it, and the saving throw. */
function ability(snapshot: CharacterSnapshot, key: Ability): Section[] {
  const view = snapshot.view.data.abilities?.[key]
  const stored = snapshot.model.data.abilities?.[key]
  const sum = new Sum(snapshot)
  sum.add(t('Character.BaseScore'), Number(stored?.base ?? 8))
  sum.bonus(t('Character.OtherBonus'), Number(stored?.otherBonus ?? 0))
  sum.modifiers(`data.abilities.${key}.value`)
  const score = Number(view?.value ?? 8)
  const sections: Section[] = [{
    title: t('Character.Score'),
    parts: sum.finish(score, stored?.value),
    totals: [{ name: t('Character.Score'), value: String(score) }, { name: t('Character.Modifier'), value: signed(view?.modifier) }]
  }]

  const check = new Sum(snapshot)
  check.parts.push({ name: label('Ability', key), value: signed(view?.modifier) })
  check.value = Number(view?.modifier ?? 0)
  check.shared('data.abilityCheckBonus')
  const total = Number(view?.checkBonus ?? view?.modifier ?? 0)
  const parts = check.finish(total)
  const rolls = rollParts(snapshot, 'check')
  if (parts.length > 1 || rolls.length) {
    sections.push({ title: t('Character.AbilityCheck'), parts, totals: [{ name: t('Character.AbilityCheck'), value: signed(total) }], rolls })
  }

  return [...sections, { title: t('Character.SavingThrow'), ...savingThrow(snapshot, key) }]
}

function skill(snapshot: CharacterSnapshot, key: Skill): Section[] {
  const view = snapshot.view.data.skills?.[key]
  const stored = snapshot.model.data.skills?.[key]
  const from = view?.ability as Ability | undefined
  const modifier = Number((from && snapshot.view.data.abilities?.[from]?.modifier) ?? 0)
  const path = `data.skills.${key}`
  const sum = new Sum(snapshot)
  sum.parts.push({ name: label('Ability', from ?? ''), value: signed(modifier) })
  sum.value = modifier
  sum.proficiency(view?.proficiency, stored?.proficiency, `${path}.proficiency`)
  sum.bonus(t('Character.OtherBonus'), Number(stored?.otherBonus ?? 0))
  sum.shared('data.abilityCheckBonus')
  sum.modifiers(`${path}.bonus`, true)
  const total = Number(view?.bonus ?? 0)
  return [{
    parts: sum.finish(total, stored?.bonus, true),
    totals: [{ name: label('Skill', key), value: signed(total) }],
    rolls: rollParts(snapshot, 'check')
  }]
}

/** The panel's sections for what it's open for. */
export function breakdown(snapshot: CharacterSnapshot, of: BreakdownOf): Section[] {
  switch (of.kind) {
    case 'ac': return armorClass(snapshot)
    case 'initiative': return initiative(snapshot)
    case 'speed': return speed(snapshot)
    case 'ability': return ability(snapshot, of.key)
    case 'save': return [savingThrow(snapshot, of.key)]
    case 'skill': return skill(snapshot, of.key)
  }
}

/** The name of what it's open for. */
export function breakdownTitle(of: BreakdownOf) {
  switch (of.kind) {
    case 'ac': return t('Common.ArmorClass')
    case 'initiative': return t('Common.Initiative')
    case 'speed': return t('Common.Speed')
    case 'ability': return label('Ability', of.key)
    case 'save': return tf('Character.NameSave', { name: label('Ability', of.key) })
    case 'skill': return label('Skill', of.key)
  }
}
