// How a number on the sheet is worked out, part by part, for the breakdown panel
// (components/Breakdown): the transform's formulas (views/transforms/character.json), with the
// modifiers by name (the view's data.modifiers) in the app's order. The total is always the view's,
// what the sheet shows: what the parts don't explain is listed as Other, so change a formula here
// when the transform's changes.

import type { Ability, Skill } from '../../../../cache/schemas/character'
import type { CharacterSnapshot } from './character'
import { inFeet, label, t, tf } from './labels'
import { evaluate, fillFormula, passives, signed, signedDice, testDice, testPenalty, walkingSpeed } from './rules'

/** What a breakdown can be opened for. */
export type BreakdownOf =
  | { kind: 'ac' | 'initiative' | 'speed' }
  | { kind: 'ability' | 'save', key: Ability }
  | { kind: 'skill', key: Skill }
  | { kind: 'proficiency' | 'hp' }
  | { kind: 'passive', key: typeof passives[number]['key'] }
  /** A tool's check, one of the transform's toolChecks. */
  | { kind: 'tool', id: string, name: string }
  /** A casting class's spell attack and save DC, by its place in the transform's spellCasters. */
  | { kind: 'caster', index: number, name: string }
  /** What every weapon's attack starts from, melee and ranged. */
  | { kind: 'weapons' }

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
  totals: { name: string, value: string, note?: string }[]
  /** What the roll adds besides the total: Exhaustion's penalty, Bless's dice. */
  rolls?: Part[]
  /** The Advantage and Disadvantage it's marked with, by what gives them: reminders, no roll has them. */
  modes?: Part[]
  /** The rules the parts leave out. */
  hint?: string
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

  /** What a bonus starts from, an ability's modifier: shown with its sign, 0 too. */
  start(name: string, value: number | undefined) {
    this.value = Number(value ?? 0) || 0
    this.parts.push({ name, value: signed(this.value) })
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

const diceKeys = { save: 'data.savingThrowDice', check: 'data.abilityCheckDice', attack: 'data.attackDice' }

/** What a roll takes besides its bonus: Exhaustion's penalty and the dice modifiers add. */
function rollParts(snapshot: CharacterSnapshot, kind: 'save' | 'check' | 'attack'): Part[] {
  const penalty = testPenalty(snapshot)
  const parts: Part[] = penalty ? [{ name: t('Character.Exhaustion'), value: signed(-penalty) }] : []
  const sources = modifiersOf(snapshot, diceKeys[kind])
  const plain = (value: unknown) => String(value ?? '').replace(/\s+/g, '').replace(/^\+/, '')
  for (const term of testDice(snapshot, kind).match(/[+-][^+-]+/g) ?? []) {
    const source = sources.find(({ value }) => plain(value) === plain(term))
    parts.push({ name: source ? nameOfModifier(source) : t('Common.Other'), value: signedDice(term) })
  }
  return parts
}

/**
 * What traits, items and the equipped armor mark a save or a skill with, by its `rollMode` path, each
 * with its name: also while the player's own choice stands over them.
 */
export function givenModes(snapshot: CharacterSnapshot, path: string) {
  const given = modifiersOf(snapshot, path)
    .filter(({ value }) => value === 'advantage' || value === 'disadvantage')
    .map((modifier) => ({ name: nameOfModifier(modifier), mode: String(modifier.value) }))
  const armor = snapshot.view.activeArmor as any
  if (path === 'data.skills.stealth.rollMode' && armor?.stealth) given.push({ name: armor.name ?? t('Class.Armor'), mode: 'disadvantage' })
  return given
}

/** What marks a save or a skill with Advantage or Disadvantage: the player's own choice, else each source. */
function modeParts(snapshot: CharacterSnapshot, path: string, stored: string | undefined): Part[] {
  if (stored) return [{ name: t('Character.EnteredOnSheet'), value: label('D20Mode', stored) }]
  return givenModes(snapshot, path).map(({ name, mode }) => ({ name, value: label('D20Mode', mode) }))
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
  sum.start(label('Ability', 'dex'), view.abilities?.dex?.modifier)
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
  return [{ parts: sum.parts, totals: [{ name: t('Common.Speed'), value: inFeet(speed) }] }]
}

function savingThrow(snapshot: CharacterSnapshot, key: Ability): Section {
  const ability = snapshot.view.data.abilities?.[key]
  const stored = snapshot.model.data.abilities?.[key]?.savingThrow
  const path = `data.abilities.${key}.savingThrow`
  const sum = new Sum(snapshot)
  sum.start(label('Ability', key), ability?.modifier)
  sum.proficiency(ability?.savingThrow?.proficiency, stored?.proficiency, `${path}.proficiency`)
  sum.bonus(t('Character.OtherBonus'), Number(stored?.otherBonus ?? 0))
  sum.shared('data.savingThrowBonus')
  sum.modifiers(`${path}.bonus`, true)
  const total = Number(ability?.savingThrow?.bonus ?? 0)
  return {
    parts: sum.finish(total, stored?.bonus, true),
    totals: [{ name: t('Character.SavingThrow'), value: signed(total) }],
    rolls: rollParts(snapshot, 'save'),
    modes: modeParts(snapshot, `${path}.rollMode`, stored?.rollMode)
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
  check.start(label('Ability', key), view?.modifier)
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
  sum.start(label('Ability', from ?? ''), modifier)
  sum.proficiency(view?.proficiency, stored?.proficiency, `${path}.proficiency`)
  sum.bonus(t('Character.OtherBonus'), Number(stored?.otherBonus ?? 0))
  sum.shared('data.abilityCheckBonus')
  sum.modifiers(`${path}.bonus`, true)
  const total = Number(view?.bonus ?? 0)
  return [{
    parts: sum.finish(total, stored?.bonus, true),
    totals: [{ name: label('Skill', key), value: signed(total) }],
    rolls: rollParts(snapshot, 'check'),
    modes: modeParts(snapshot, `${path}.rollMode`, stored?.rollMode)
  }]
}

function proficiencyBonus(snapshot: CharacterSnapshot): Section[] {
  const level = Number(snapshot.view.data.level ?? 1) || 1
  const sum = new Sum(snapshot)
  sum.start(tf('Character.LevelN', { level }), Math.floor(2 + (level - 1) / 4))
  sum.modifiers('data.proficiencyBonus', true)
  const total = Number(snapshot.view.data.proficiencyBonus ?? 2)
  return [{ parts: sum.finish(total, snapshot.model.data.proficiencyBonus, true), totals: [{ name: t('Monster.ProficiencyBonus'), value: signed(total) }] }]
}

/**
 * The maximum hit points: the average by class, which a stored maximum (rolled, usually) stands
 * beside rather than strikes out.
 */
function hitPoints(snapshot: CharacterSnapshot): Section[] {
  const view = snapshot.view.data
  const level = Number(view.level ?? 1) || 1
  const constitution = Number(view.abilities?.con?.modifier ?? 0)
  const sum = new Sum(snapshot)
  for (const [index, entry] of (snapshot.model.data.classes ?? []).entries()) {
    const die = Number(entry.hd ?? 8)
    const levels = Number(entry.level ?? 1)
    const each = die / 2 + 1
    const name = entry.name?.trim() || t('Common.Unnamed')
    if (index) sum.add(name, levels * each, `${levels} × ${each}`)
    // the first class's first level is its whole die
    else sum.add(name, die + (levels - 1) * each, levels > 1 ? `${die} + ${levels - 1} × ${each}` : undefined)
  }
  sum.bonus(label('Ability', 'con'), constitution * level, `${signed(constitution)} × ${level}`)
  const perLevel = new Sum(snapshot)
  perLevel.modifiers('data.hpBonusPerLevel', true)
  const sources = perLevel.parts.filter(({ unused }) => !unused).map(({ name }) => name)
  sum.bonus(sources.join(', '), perLevel.value * level, `${signed(perLevel.value)} × ${level}`)
  sum.shared('data.hpBonus')
  if (sum.value < 1) sum.replace(t('Character.Minimum'), 1)

  const stored = snapshot.model.data.hp?.maximum
  if (stored === undefined || stored === null) {
    sum.modifiers('data.hp.maximum')
    const total = Number(view.hp?.maximum ?? sum.value)
    return [{ parts: sum.finish(total), totals: [{ name: t('Character.Maximum'), value: String(total) }] }]
  }
  const average = Number(snapshot.view.hpAverage ?? sum.value)
  sum.finish(average)
  // the stored maximum is final: no modifier of the maximum changes it
  for (const modifier of modifiersOf(snapshot, 'data.hp.maximum')) {
    const value = String(modifier.value ?? '')
    const shown = modifier.mode === 'add' && Number.isFinite(Number(value)) ? signed(Number(value)) : value
    sum.parts.push({ name: nameOfModifier(modifier), value: shown, note: t('Character.NotApplied'), unused: true })
  }
  return [{
    parts: sum.parts,
    totals: [{ name: t('Character.Average'), value: String(average) }, { name: t('Character.Maximum'), value: String(stored), note: t('Character.EnteredOnSheet') }]
  }]
}

function passive(snapshot: CharacterSnapshot, key: typeof passives[number]['key']): Section[] {
  const { name, skill } = passives.find((each) => each.key === key)!
  const sum = new Sum(snapshot)
  sum.add(t('Character.BaseScore'), 10)
  sum.add(label('Skill', skill), Number(snapshot.view.data.skills?.[skill]?.bonus ?? 0))
  sum.modifiers(`data.${key}`)
  const total = Number(snapshot.view.data[key] ?? 10)
  return [{ parts: sum.finish(total, snapshot.model.data[key]), totals: [{ name: t(name), value: String(total) }] }]
}

function toolCheck(snapshot: CharacterSnapshot, id: string, name: string): Section[] {
  const tools = snapshot.view.toolChecks as any[] | undefined
  const tool = Array.isArray(tools) ? tools.find((each) => (each.id ?? each.name) === id) : undefined
  // gone while the panel was open
  if (!tool?.toolAbility) return []
  const sum = new Sum(snapshot)
  sum.start(label('Ability', tool.toolAbility), snapshot.view.data.abilities?.[tool.toolAbility as Ability]?.modifier)
  if (tool.proficient) sum.bonus(t('Monster.ProficiencyBonus'), Number(snapshot.view.data.proficiencyBonus ?? 2), label('ProficiencyLevel', 'proficient'))
  sum.shared('data.abilityCheckBonus')
  const total = Number(tool.bonus ?? 0)
  return [{ parts: sum.finish(total), totals: [{ name, value: signed(total) }], rolls: rollParts(snapshot, 'check') }]
}

/** A casting class's spell attack and save DC. */
function spellcasting(snapshot: CharacterSnapshot, index: number): Section[] {
  const casters = snapshot.view.spellCasters as any[] | undefined
  const caster = Array.isArray(casters) ? casters[index] : undefined
  if (!caster) return []
  const key = caster.spellcastingAbility as Ability | undefined
  const modifier = Number((key && snapshot.view.data.abilities?.[key]?.modifier) ?? 0)
  const proficiency = Number(snapshot.view.data.proficiencyBonus ?? 0)

  const attack = new Sum(snapshot)
  if (key) attack.start(label('Ability', key), modifier)
  attack.bonus(t('Monster.ProficiencyBonus'), proficiency)
  attack.shared('data.spellAttackBonus')
  const bonus = Number(caster.spellAttack ?? 0)

  const save = new Sum(snapshot)
  save.add(t('Character.BaseScore'), 8)
  if (key) save.add(label('Ability', key), modifier)
  save.bonus(t('Monster.ProficiencyBonus'), proficiency)
  save.shared('data.spellDCBonus')
  const dc = Number(caster.spellDC ?? 10)

  return [{
    title: t('Character.SpellAttack'),
    parts: attack.finish(bonus),
    totals: [{ name: t('Character.SpellAttack'), value: signed(bonus) }],
    rolls: rollParts(snapshot, 'attack')
  }, {
    title: t('Character.SpellSaveDC'),
    parts: save.finish(dc),
    totals: [{ name: t('Character.SpellSaveDC'), value: String(dc) }]
  }]
}

/**
 * What a weapon's attack and damage start from (the transform's weaponActions): the character's
 * part, melee and ranged. What depends on the weapon is in the hint, not worked out for each.
 */
function weaponAttacks(snapshot: CharacterSnapshot): Section[] {
  const view = snapshot.view.data
  const kinds = [
    { kind: 'melee', ability: 'str', attackBonus: view.meleeAttackBonus, damageBonus: view.meleeDamageBonus },
    { kind: 'ranged', ability: 'dex', attackBonus: view.rangedAttackBonus, damageBonus: view.rangedDamageBonus }
  ] as const
  const sections = kinds.map(({ kind, ability, attackBonus, damageBonus }): Section => {
    const modifier = Number(view.abilities?.[ability]?.modifier ?? 0)
    const proficiency = Number(view.proficiencyBonus ?? 2)
    const attack = new Sum(snapshot)
    attack.start(label('Ability', ability), modifier)
    attack.bonus(t('Monster.ProficiencyBonus'), proficiency)
    attack.shared(`data.${kind}AttackBonus`)
    const toHit = modifier + proficiency + (Number(attackBonus) || 0)

    const damage = new Sum(snapshot)
    damage.start(label('Ability', ability), modifier)
    damage.shared(`data.${kind}DamageBonus`)
    const dealt = modifier + (Number(damageBonus) || 0)
    const from = damage.finish(dealt).filter(({ unused }) => !unused).map(({ name, value }) => `${name} ${value}`)
    return {
      title: label('Attack', kind),
      parts: attack.finish(toHit),
      totals: [
        { name: t('Item.AttackBonus'), value: signed(toHit) },
        { name: t('Item.DamageBonus'), value: signed(dealt), note: from.join(' · ') }
      ],
      rolls: rollParts(snapshot, 'attack')
    }
  })
  sections[sections.length - 1].hint = t('Character.WeaponAttacksHint')
  return sections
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
    case 'proficiency': return proficiencyBonus(snapshot)
    case 'hp': return hitPoints(snapshot)
    case 'passive': return passive(snapshot, of.key)
    case 'tool': return toolCheck(snapshot, of.id, of.name)
    case 'caster': return spellcasting(snapshot, of.index)
    case 'weapons': return weaponAttacks(snapshot)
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
    case 'proficiency': return t('Monster.ProficiencyBonus')
    case 'hp': return t('Common.HitPoints')
    case 'passive': return t(passives.find(({ key }) => key === of.key)!.name)
    case 'tool': return of.name
    case 'weapons': return t('Character.WeaponAttacks')
    case 'caster': return tf('Character.SpellcastingOf', { name: of.name })
  }
}
