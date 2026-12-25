// Bonuses, as the sheet names modifiers: the character's own (the entity's modifiers, on the Features
// tab) and an item's (in the item's form), listed and edited alike.
// A target is a path of the transform's `modifiers` groups (views/transforms/character.json) with a
// name to pick it by; any other path works too, typed by hand.

import type { CharacterData } from '../../../../cache/schemas/character'
import type { EnumName } from './enums'
import { label, t, tf } from './labels'
import { abilities, passives, senses, skills } from './rules'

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
  /** It's a list that takes keys of this set, one more for every bonus (a damage resistance): only adding makes sense. */
  set?: EnumName
  /** It's a list that takes text (a condition's name): only adding makes sense. */
  text?: boolean
  /** The values that make it final once one is stored (the transform's overrides): no bonus counts then. */
  final?: { path: string, name: string }[]
}

/** A target that is its own override: a value typed for it is final. */
const overridable = (target: Target): Target => ({ ...target, final: [{ path: target.path, name: target.name }] })

/** The modes the form offers, in the order the app applies them; `override` is final over the others. */
export const modes: Mode[] = ['add', 'multiply', 'downgrade', 'upgrade', 'override']

interface TargetGroup { name: string, targets: Target[] }

const namedGroups = (): TargetGroup[] => {
  const armorClass = overridable({ path: 'data.ac', name: t('Common.ArmorClass') })
  const unarmored = overridable({ path: 'data.unarmoredAC', name: t('Character.UnarmoredAC'), mode: 'upgrade' })
  const maximum = [{ path: 'data.hp.maximum', name: t('Character.BonusHitPoints') }]
  return [
    {
      name: t('Common.General'),
      targets: [
        armorClass,
        { ...unarmored, final: [...unarmored.final!, ...armorClass.final!] },
        overridable({ path: 'data.initiativeBonus', name: t('Common.Initiative') }),
        { path: 'data.species.speed.walk', name: t('Common.Speed') },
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
        ...skills.map((key) => overridable({ path: `data.skills.${key}.bonus`, name: label('Skill', key) })),
        ...passives.map(({ key, name }) => overridable({ path: `data.${key}`, name: t(name) }))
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

/** Whether bonuses to it only add: dice, or an entry of a list. */
export const onlyAdds = (target: Target | undefined) => !!(target?.dice || target?.set || target?.text)

/** A mode's name: Add, At Least… */
export const modeName = (mode: string) => t(`Character.BonusMode.${mode}`)

/** The text that says what the value of a bonus can be; none for one picked from a menu. */
export function bonusHint(modifier: EPModifier | undefined) {
  const target = targetOf(modifier?.attribute)
  if (target?.set) return undefined
  if (target?.text) return 'Character.BonusTextHint'
  return target?.dice ? 'Character.BonusDiceHint' : 'Character.BonusFormHint'
}

/** What a bonus does: `Armor Class +2`, `Strength: At least 19`, `Damage Resistance: Fire`. A path the menu lacks is shown as it is. */
export function bonusText(modifier: EPModifier) {
  const target = targetOf(modifier.attribute)
  const name = target?.name ?? modifier.attribute ?? ''
  const value = String(modifier.value ?? '').trim()
  if (!value) return name
  if (target?.set || target?.text) return `${name}: ${target.set ? label(target.set, value) : value}`
  switch (modifier.mode) {
    case 'add': return `${name} ${/^[-+]/.test(value) ? value : `+${value}`}`.trim()
    case 'multiply': return `${name} ×${value}`.trim()
    case 'upgrade': return `${name}: ${tf('Character.AtLeast', { value })}`
    case 'downgrade': return `${name}: ${tf('Character.AtMost', { value })}`
    default: return `${name} = ${value}`
  }
}

/** The scope a bonus counts with: the character's own any but Global, one inside its data (an item's) only Global. */
export const scopeOf = (own: boolean) => own ? 'self' : 'global'

/**
 * Why a bonus changes nothing, turned on or not; nothing when it counts. `data` is the stored one;
 * `own` tells the character's own from an item's.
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
