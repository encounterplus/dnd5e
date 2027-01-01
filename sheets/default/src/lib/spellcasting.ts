// What the character's spells do and how they can be cast, for the tabs that list them: Spells
// (every one) and Actions (the ones used as attacks are, `actionSpells`).

import { cast, grantedCastOptions, ownCastOptions, spellEffect, type CastOption } from './casting'
import { ownSpells, type Character, type CharacterSnapshot } from './character'
import { byName, inFeet, label, t } from './labels'
import type { Effect } from './rolls'
import { testDice, testPenalty } from './rules'

export const slotLevels = [1, 2, 3, 4, 5, 6, 7, 8, 9]

/** A spell's level, 0 for a cantrip. */
export const levelOf = (spell: any) => Number(spell.level ?? 0) || 0

/** A spell listed in the Actions tab: its rolls at its own level, and how it can be cast. */
export interface ActionSpell {
  spell: any
  /** Where the character's own spell is stored; a granted one is edited with what grants it. */
  ownPath?: string
  /** The row's key. */
  key: string
  effect: Effect
  options: CastOption[]
  cast: (character: Character, option: CastOption) => Promise<void>
}

/**
 * Whether the Actions tab lists a spell: as its showInActions says, else a spell with an attack
 * roll and a cantrip that deals damage (the 2024 sheet's Weapons & Damage Cantrips).
 */
export function showsInActions(spell: any): boolean {
  if (spell.showInActions === 'always') return true
  if (spell.showInActions === 'never') return false
  return !!spell.attackType || (!levelOf(spell) && !!(spell.damage || spell.extraDamage))
}

/** A snapshot's casting classes, slots and dice, and what its spells do with them. */
export function spellcasting(snapshot: CharacterSnapshot) {
  const view = snapshot.view.data as any
  const data = snapshot.model.data

  // each casting class's attack and DC (the transform's spellCasters)
  const casters: any[] = (snapshot.view.spellCasters as any[]) ?? []
  // the spells the character's items, species traits, feats and class features grant
  const granted: any[] = (snapshot.view.grantedSpells as any[]) ?? []
  // dice by character level, as cantrips scale (the transform's data.cantripDice)
  const cantripDice = Number(view.cantripDice ?? 1) || 1
  // what every D20 Test loses to Exhaustion (2024): spell attack rolls included
  const penalty = testPenalty(snapshot)
  // the dice every attack roll adds (Bless)
  const dice = testDice(snapshot, 'attack')

  // the slots: how many from the view (the transform works them out from the classes, a number
  // the form stores replaces one), how many are spent from the model, which the pips write
  const spellSlots: Record<string, { available: number, used: number }> = {}
  for (const level of slotLevels) {
    spellSlots[level] = { available: Number(view.spellSlots?.[level]?.available ?? 0) || 0, used: data.spellSlots?.[level]?.used ?? 0 }
  }
  const pactMagic = {
    available: Number(view.pactMagic?.available ?? 0) || 0,
    level: Number(view.pactMagic?.level ?? 0) || undefined,
    used: data.pactMagic?.used ?? 0
  }
  const slotData = { ...data, spellSlots, pactMagic }

  /** The casting class a spell of the character's is cast with: its source, else the first. */
  const casterOf = (spell: any) => casters.find((caster) => caster.name === spell.source) ?? casters[0]

  /**
   * What a spell does at a level: its attack or DC, damage and healing with @{cantripDice} and
   * @abilityModifier filled in (Fire Bolt at level 5: 2d10; Cure Wounds: 2d8 + Wis). The
   * character's spells take their class's values, granted spells their own (the transform's).
   */
  function ownEffect(spell: any, level = levelOf(spell)): Effect {
    const caster = casterOf(spell)
    return spellEffect(spell, level, { attack: caster?.spellAttack, dc: caster?.spellDC, abilityModifier: caster?.abilityModifier, cantripDice, penalty, dice })
  }

  function grantedEffect(spell: any, level = levelOf(spell)): Effect {
    return spellEffect(spell, level, { attack: spell.attackBonus, dc: spell.saveDC, abilityModifier: spell.abilityModifier, cantripDice, penalty, dice })
  }

  /**
   * Whether one of the character's spells is ready to cast: a cantrip, a prepared or always
   * prepared spell, or any spell of a class that doesn't prepare them (none set counts as not
   * preparing).
   */
  const ready = (spell: any) => !levelOf(spell) || spell.prepared || spell.alwaysPrepared || !casterOf(spell)?.prepareSpells

  /** An unprepared ritual spell of a class that casts rituals unprepared (a Wizard's Ritual Adept): only as a ritual. */
  const ritualOnly = (spell: any) => !ready(spell) && !!spell.ritual && !!casterOf(spell)?.ritualCaster

  /** Whether the character can cast one of its spells: ready, or as a ritual only. */
  const castable = (spell: any) => ready(spell) || ritualOnly(spell)

  const ownOptions = (spell: any, path: string) => ownCastOptions(spell, slotData, path, ritualOnly(spell))
  const grantedOptions = (spell: any) => grantedCastOptions(spell, slotData)

  /**
   * The spells the Actions tab lists (showsInActions), cantrips first, then by name: the
   * character's own while they can be cast, and the granted ones.
   */
  function actionSpells(): ActionSpell[] {
    const own = ownSpells(snapshot)
      .filter(({ spell }) => showsInActions(spell) && castable(spell))
      .map(({ spell, path }): ActionSpell => ({
        spell, ownPath: path, key: path, effect: ownEffect(spell), options: ownOptions(spell, path),
        cast: (character, option) => cast(character, option, ownEffect(spell, option.level))
      }))
    const given = granted
      .filter(showsInActions)
      .map((spell, index): ActionSpell => ({
        spell, key: spell.path ?? `granted ${index}`, effect: grantedEffect(spell), options: grantedOptions(spell),
        cast: (character, option) => cast(character, option, grantedEffect(spell, option.level))
      }))
    return [...own, ...given].sort((a, b) => levelOf(a.spell) - levelOf(b.spell) || byName(a.spell.name, b.spell.name))
  }

  return { casters, granted, penalty, dice, slotData, ownEffect, grantedEffect, ritualOnly, castable, ownOptions, grantedOptions, actionSpells }
}

/** A spell's range as the tables show it: Self, Touch, 120 ft.; a dash without one. */
export function spellRange(spell: any) {
  if (spell.rangeType) return label('SpellRange', spell.rangeType)
  if (!spell.range) return '—'
  return spell.rangeUnits === 'miles' ? `${spell.range} ${t('Common.Miles')}` : inFeet(spell.range)
}

// the cells with only a dash, left out where a row is two lines (sheet.css)
export const noRange = (spell: any) => !spell.rangeType && !spell.range
export const noHit = ({ attack, saveAbility, dc }: Effect) => (attack === null || attack === undefined) && (!saveAbility || dc === undefined || dc === null)
export const noEffect = ({ damage, extraDamage, healing }: Effect) => !damage && !extraDamage && !healing
