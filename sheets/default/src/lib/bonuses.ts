// Bonuses, as the sheet names modifiers: the character's own (the entity's modifiers, on the Features
// tab) and those of its items, features, feats and species, listed and edited alike.
// A target is a path of the transform's `modifiers` groups (views/transforms/character.json) with a
// name to pick it by; any other path works too, typed by hand.

import type { CharacterData } from '../../../../cache/schemas/character'
import type { EnumName } from './enums'
import { label, skillsByName, t, tf } from './labels'
import { abilities, passives, senses } from './rules'

export type Mode = NonNullable<EPModifier['mode']>

export interface Target {
  path: string
  /** Its name on its own, as a bonus's row shows it. */
  name: string
  /** Its name in the menu, under its group's, when shorter. */
  short?: string
  /** What a new bonus to it does, when it isn't `add`: the best Unarmored AC, the lowest critical roll. */
  mode?: Mode
  /** It takes dice (`1d4`), one more list of them for every roll, and only adding makes sense. */
  dice?: boolean
  /** It takes keys of this set: a list one more for every bonus (a damage resistance), else a level. */
  set?: EnumName
  /** It's a proficiency level: raised or set, never added to. */
  level?: boolean
  /** It's a list that takes text (a condition's name): only adding makes sense. */
  text?: boolean
  /** The text that says what its value can be, when it isn't its kind's usual one. */
  hint?: string
  /** The values that make it final once one is stored (the transform's overrides): no bonus counts then. */
  final?: { path: string, name: string }[]
}

/** A target that is its own override: a value typed for it is final. */
const overridable = (target: Target): Target => ({ ...target, final: [{ path: target.path, name: target.name }] })

/** A proficiency level, which a value typed for the number it's part of (`final`) leaves out. */
const proficiency = (path: string, name: string, final: Target['final'], short?: string): Target =>
  ({ path, name, short, final, set: 'ProficiencyLevel', level: true, mode: 'upgrade' })

/** The modes the form offers, in the order the app applies them; `override` is final over the others. */
const modes: Mode[] = ['add', 'multiply', 'downgrade', 'upgrade', 'override']

/** The Advantage or Disadvantage a save or a skill is marked with: a stored one, None too, is final. */
const rollMode = (path: string, name: string, short?: string): Target =>
  ({ path, name, short, set: 'D20Mode', final: [{ path, name }] })

/** A list of situational Advantages or Disadvantages, each a line of text. */
const situational = (key: string, name: string): Target => ({ path: `data.${key}`, name: t(name), text: true, hint: 'Character.BonusSituationalHint' })

interface TargetGroup { name: string, targets: Target[] }

const namedGroups = (): TargetGroup[] => {
  const armorClass = overridable({ path: 'data.ac', name: t('Common.ArmorClass') })
  const unarmored = overridable({ path: 'data.unarmoredAC', name: t('Character.UnarmoredAC'), mode: 'upgrade' })
  const initiative = overridable({ path: 'data.initiativeBonus', name: t('Common.Initiative') })
  const speed = (key: string, name: string): Target => ({ path: `data.species.speed.${key}`, name: tf('Character.BonusSpeedOf', { name: t(name) }), mode: 'upgrade' })
  const maximum = [{ path: 'data.hp.maximum', name: t('Character.BonusHitPoints') }]
  return [
    {
      name: t('Common.General'),
      targets: [
        armorClass,
        { ...unarmored, final: [...unarmored.final!, ...armorClass.final!] },
        initiative,
        proficiency('data.initiativeProficiency', t('Character.InitiativeProficiency'), initiative.final),
        { path: 'data.species.speed.walk', name: t('Common.Speed') },
        speed('climb', 'Movement.Climb'),
        speed('swim', 'Movement.Swim'),
        speed('fly', 'Movement.Fly'),
        speed('burrow', 'Movement.Burrow'),
        overridable({ path: 'data.proficiencyBonus', name: t('Monster.ProficiencyBonus') }),
        { path: 'data.hpBonus', name: t('Character.BonusHitPoints'), final: maximum },
        { path: 'data.hpBonusPerLevel', name: t('Character.BonusHitPointsPerLevel'), final: maximum }
      ]
    },
    {
      name: t('Character.BonusRolls'),
      targets: [
        { path: 'data.savingThrowBonus', name: t('Character.BonusAllSaves') },
        { path: 'data.abilityCheckBonus', name: t('Character.BonusAllChecks') },
        { path: 'data.savingThrowDice', name: t('Character.BonusSaveDice'), dice: true },
        { path: 'data.abilityCheckDice', name: t('Character.BonusCheckDice'), dice: true },
        { path: 'data.attackDice', name: t('Character.BonusAttackDice'), dice: true }
      ]
    },
    {
      name: t('Character.BonusAttacks'),
      targets: [
        { path: 'data.meleeAttackBonus', name: t('Character.BonusMeleeAttack') },
        { path: 'data.meleeDamageBonus', name: t('Character.BonusMeleeDamage') },
        { path: 'data.rangedAttackBonus', name: t('Character.BonusRangedAttack') },
        { path: 'data.rangedDamageBonus', name: t('Character.BonusRangedDamage') },
        { path: 'data.criticalRange', name: t('Character.BonusCriticalRange'), mode: 'downgrade' },
        { path: 'data.spellAttackBonus', name: t('Character.SpellAttack') },
        { path: 'data.spellDCBonus', name: t('Character.SpellSaveDC') }
      ]
    },
    {
      name: t('Background.AbilityScores'),
      targets: abilities.map((key) => overridable({ path: `data.abilities.${key}.value`, name: label('Ability', key) }))
    },
    {
      name: t('Character.SavingThrows'),
      targets: abilities.map((key) => overridable({
        path: `data.abilities.${key}.savingThrow.bonus`, name: tf('Character.BonusSaveOf', { name: label('Ability', key) }), short: label('Ability', key)
      }))
    },
    {
      name: t('Character.Skills'),
      targets: [
        ...skillsByName().map((key) => overridable({ path: `data.skills.${key}.bonus`, name: label('Skill', key) })),
        ...passives.map(({ key, name }) => overridable({ path: `data.${key}`, name: t(name) }))
      ]
    },
    {
      name: t('Character.BonusSkillProficiencies'),
      targets: skillsByName().map((key) => proficiency(`data.skills.${key}.proficiency`, tf('Character.BonusProficiencyOf', { name: label('Skill', key) }),
        [{ path: `data.skills.${key}.bonus`, name: label('Skill', key) }], label('Skill', key)))
    },
    {
      name: t('Character.BonusSaveProficiencies'),
      targets: abilities.map((key) => {
        const name = tf('Character.BonusSaveOf', { name: label('Ability', key) })
        const path = `data.abilities.${key}.savingThrow`
        return proficiency(`${path}.proficiency`, tf('Character.BonusProficiencyOf', { name }), [{ path: `${path}.bonus`, name }], label('Ability', key))
      })
    },
    {
      name: t('Character.BonusSaveModes'),
      targets: abilities.map((key) => rollMode(`data.abilities.${key}.savingThrow.rollMode`, tf('Character.BonusSaveOf', { name: label('Ability', key) }), label('Ability', key)))
    },
    {
      name: t('Character.BonusSkillModes'),
      targets: skillsByName().map((key) => rollMode(`data.skills.${key}.rollMode`, label('Skill', key)))
    },
    {
      name: t('Character.BonusSituational'),
      targets: [
        situational('savingThrowAdvantages', 'Character.BonusSaveAdvantage'),
        situational('savingThrowDisadvantages', 'Character.BonusSaveDisadvantage'),
        situational('skillAdvantages', 'Character.BonusSkillAdvantage'),
        situational('skillDisadvantages', 'Character.BonusSkillDisadvantage')
      ]
    },
    {
      name: t('Character.BonusDefenses'),
      targets: [
        { path: 'data.damageResistances', name: t('Character.BonusResistance'), set: 'Damage' },
        { path: 'data.damageImmunities', name: t('Character.BonusImmunity'), set: 'Damage' },
        { path: 'data.damageVulnerabilities', name: t('Character.BonusVulnerability'), set: 'Damage' },
        { path: 'data.conditionImmunities', name: t('Character.BonusConditionImmunity'), text: true },
        { path: 'data.languages', name: t('Common.Language'), set: 'Language' }
      ]
    },
    {
      name: t('Common.Senses'),
      targets: senses.map((key) => ({ path: `data.senses.${key}`, name: label('Sense', key), mode: 'upgrade' as const }))
    }
  ]
}

// named on first use: the texts come with the character, after this module has loaded
let groups: TargetGroup[] | undefined
let byPath: Map<string, Target> | undefined

/** What the form's menu offers, by group. */
export const targetGroups = () => groups ??= namedGroups()

export function targetOf(path: string | undefined) {
  byPath ??= new Map(targetGroups().flatMap((group) => group.targets).map((target) => [target.path, target]))
  return byPath.get(path ?? '')
}

/** The modes that make sense for it: dice and a list's entries are only added, a level is raised or set. */
export function modesOf(target: Target | undefined): Mode[] {
  if (target?.level) return ['upgrade', 'override']
  return target?.dice || target?.set || target?.text ? ['add'] : modes
}

/** A mode's name: Add, At Least… */
export const modeName = (mode: string) => t(`Character.BonusMode.${mode}`)

/** The text that says what the value of a bonus can be, `ofClass` a class feature's; none for one picked from a menu. */
export function bonusHint(modifier: EPModifier | undefined, ofClass = false) {
  const target = targetOf(modifier?.attribute)
  if (target?.hint) return target.hint
  if (target?.set) return undefined
  if (target?.text) return 'Character.BonusTextHint'
  if (target?.dice) return 'Character.BonusDiceHint'
  return ofClass ? 'Character.BonusClassHint' : 'Character.BonusFormHint'
}

/** A formula with names in place of the paths it reads: `10 + Dexterity modifier`. */
function readable(value: string) {
  return value
    .replace(/@data\.abilities\.(\w+)\.modifier\b/g, (_, key) => tf('Character.BonusModifierOf', { name: label('Ability', key) }))
    .replace(/@(data(?:\.\w+)+)/g, (written, path) => targetOf(path)?.name ?? written)
    .replace(/@classLevel\b/g, t('Character.BonusClassLevel'))
}

/** What a bonus does: `Armor Class +2`, `Strength: At least 19`, `Damage Resistance: Fire`. A path the menu lacks is shown as it is. */
export function bonusText(modifier: EPModifier) {
  const target = targetOf(modifier.attribute)
  const name = target?.name ?? modifier.attribute ?? ''
  const value = String(modifier.value ?? '').trim()
  if (!value) return name
  if (target?.set || target?.text) return `${name}: ${target.set ? label(target.set, value) : value}`
  const shown = readable(value)
  switch (modifier.mode) {
    case 'add': return `${name} ${/^[-+]/.test(value) ? shown : `+${shown}`}`.trim()
    case 'multiply': return `${name} ×${shown}`.trim()
    case 'upgrade': return `${name}: ${tf('Character.AtLeast', { value: shown })}`
    case 'downgrade': return `${name}: ${tf('Character.AtMost', { value: shown })}`
    default: return `${name} = ${shown}`
  }
}

/** The scope a bonus counts with: the character's own any but Global, one inside its data (an item's, a feature's) only Global. */
export const scopeOf = (own: boolean) => own ? 'self' : 'global'

/**
 * Why a bonus changes nothing, turned on or not; nothing when it counts. `data` is the stored one;
 * `own` tells the character's own from one inside its data.
 */
export function bonusProblem(modifier: EPModifier, data: CharacterData, own = true): { kind: 'scope' | 'incomplete' | 'other', text: string } | undefined {
  if (own === (modifier.scope === 'global')) return { kind: 'scope', text: t(own ? 'Character.BonusGlobal' : 'Character.BonusNotGlobal') }
  if (!modifier.attribute || !String(modifier.value ?? '').trim()) return { kind: 'incomplete', text: t('Character.BonusIncomplete') }
  const target = targetOf(modifier.attribute)
  if (!target) return undefined
  // the app adds dice to the dice keys only: a number that gets them stays as it is
  if (!target.dice && !target.set && !target.text && /\dd\d/i.test(String(modifier.value))) return { kind: 'other', text: t('Character.BonusNeedsNumber') }
  const typed = target.final?.find(({ path }) => stored(data, path) != null)
  if (typed) return { kind: 'other', text: tf('Character.BonusOverridden', { name: typed.name }) }
  // the Speed is the species': without one the sheet shows 30, whatever is added
  if (target.path.startsWith('data.species.') && !data.species?.name) return { kind: 'other', text: t('Character.BonusNeedsSpecies') }
  return undefined
}

/** The stored value at a path such as `data.hp.maximum`. */
function stored(data: CharacterData, path: string): unknown {
  return path.split('.').slice(1).reduce<any>((value, key) => value?.[key], data)
}

/**
 * The bonuses inside the character's data that count, an item's or a feature's with its chosen
 * options', as its row lists them; one kept from counting by a typed value is still what it gives.
 */
export function givenBonuses(owner: any, data: CharacterData): EPModifier[] {
  const own: EPModifier[] = (owner?.modifiers ?? []).filter((bonus: EPModifier) =>
    bonus.enabled !== false && !['scope', 'incomplete'].includes(bonusProblem(bonus, data, false)?.kind ?? ''))
  const chosen = (owner?.options ?? []).filter((option: any) => option?.chosen)
  return [...own, ...chosen.flatMap((option: any) => givenBonuses(option, data))]
}
