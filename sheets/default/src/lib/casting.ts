// Casting a spell from the Spells tab: what a cast can spend (a slot of the spell's level or
// higher, Pact Magic, a granted spell's free use, its item's charges or the item itself (a Spell
// Scroll), nothing for a cantrip or a ritual), spending it, and the card that follows with the rolls at the level it was cast at.

import type { CharacterData } from '../../../../cache/schemas/character'
import type { Character } from './character'
import { levelValues, ordinal, t, tf } from './labels'
import { atLevel, itemChargesLeft, itemQuantity, rollFormula, startConcentration } from './rules'
import { change } from './change'
import { consumesItem, showCast, useUpItem, type Effect } from './rolls'

export interface CastOption {
  id: string
  label: string
  /** The level it's cast at. */
  level: number
  /** Nothing of it left. */
  disabled?: boolean
  /** Spends what casting takes; nothing for a cantrip, a ritual, an at-will spell. */
  spend?: (character: Character) => Promise<void>
}

/** The spell slots of the spell's level and higher that the character has, and Pact Magic if it's high enough. */
function slotOptions(level: number, data: CharacterData): CastOption[] {
  const options: CastOption[] = []
  for (let slot = Math.max(level, 1); slot <= 9; slot++) {
    const slots = data.spellSlots?.[slot]
    const available = slots?.available ?? 0
    if (!available) continue
    const left = available - (slots?.used ?? 0)
    options.push({
      id: `slot${slot}`, level: slot, disabled: left <= 0,
      label: tf('Character.CastSlot', { ...levelValues(slot), left: Math.max(left, 0) }),
      spend: (character) => character.increment(`data.spellSlots.${slot}.used`, 1)
    })
  }
  const pact = data.pactMagic
  const pactLevel = pact?.level ?? 1
  if (pact?.available && pactLevel >= level) {
    const left = pact.available - (pact.used ?? 0)
    options.push({
      id: 'pact', level: pactLevel, disabled: left <= 0,
      label: tf('Character.CastPact', { ...levelValues(pactLevel), left: Math.max(left, 0) }),
      spend: (character) => character.increment('data.pactMagic.used', 1)
    })
  }
  return options
}

/**
 * How the character can cast one of its own spells (stored at `path`): with a use of its own
 * when it has uses (Mystic Arcanum; a cantrip with uses only so); else a cantrip at will; a
 * leveled spell also with a slot or as a ritual; only as a ritual when it's marked so, or when
 * `ritualOnly` (an unprepared ritual spell of a class that casts rituals unprepared: a Wizard's).
 */
export function ownCastOptions(spell: Record<string, any>, data: CharacterData, path: string, ritualOnly = false): CastOption[] {
  const level = Number(spell.level ?? 0) || 0
  const ritual: CastOption = { id: 'ritual', level, label: t('Character.CastRitual') }
  if (level && (spell.castOnlyAsRitual || ritualOnly)) return [ritual]
  const options: CastOption[] = []
  const maxUses = Number(spell.limitedUse?.maxUses) || 0
  if (maxUses) {
    const left = maxUses - (Number(spell.limitedUse?.numberUsed) || 0)
    options.push({
      id: 'free', level, disabled: left <= 0,
      label: tf('Character.CastFree', { left: Math.max(left, 0) }),
      spend: (character) => character.increment(`${path}.limitedUse.numberUsed`, 1)
    })
  }
  if (!level) return options.length ? options : [{ id: 'atWill', level: 0, label: t('Character.AtWill') }]
  options.push(...slotOptions(level, data))
  if (spell.ritual) options.push(ritual)
  return options
}

/**
 * How the character can cast a granted spell: with its item's charges (each level above the
 * spell's costs `upcastCharges` more, up to `maxLevel`), with its free use, or at will; a species
 * trait's, a feat's or a class feature's leveled spell also with spell slots, as the SRD has it for
 * every one of them. `castWith` narrows that: `uses`, only its own uses, never a slot (Mystic
 * Arcanum); `slots`, only spell slots (an always-prepared spell with no free casts).
 * A spell that `consumes` its item (a Spell Scroll) uses one of it up whichever way it's cast, and
 * can't be cast once none is left.
 */
export function grantedCastOptions(spell: Record<string, any>, data: CharacterData): CastOption[] {
  const level = Number(spell.level ?? 0) || 0
  const options: CastOption[] = []
  const slotsOnly = spell.castWith === 'slots' && level > 0 && !spell.sourcePath
  if (slotsOnly) {
    // no free cast of its own: the slots below
  } else if (spell.charges && spell.sourcePath) {
    const left = itemChargesLeft(spell)
    const top = spell.upcastCharges ? Math.max(level, Math.min(9, spell.maxLevel ?? 9)) : level
    for (let at = level; at <= top; at++) {
      const cost = spell.charges + (spell.upcastCharges ?? 0) * (at - level)
      options.push({
        id: `charges${at}`, level: at, disabled: left < cost,
        label: tf(cost === 1 ? 'Character.CastCharge' : 'Character.CastCharges', { level: at ? ordinal(at) : t('SpellLevel.Cantrip'), number: at, count: cost }),
        spend: (character) => character.increment(`${spell.sourcePath}.chargesUsed`, cost)
      })
    }
  } else if (spell.limitedUse?.maxUses) {
    const left = spell.limitedUse.maxUses - (spell.limitedUse.numberUsed ?? 0)
    options.push({
      id: 'free', level, disabled: left <= 0,
      label: tf('Character.CastFree', { left: Math.max(left, 0) }),
      spend: (character) => character.increment(`${spell.path}.limitedUse.numberUsed`, 1)
    })
  } else {
    options.push({ id: 'atWill', level, label: t('Character.AtWill') })
  }
  if (!spell.sourcePath && level > 0 && spell.castWith !== 'uses') options.push(...slotOptions(level, data))
  if (!consumesItem(spell)) return options
  const quantity = itemQuantity(spell)
  return options.map((option) => option.id === 'atWill'
    ? { ...option, id: 'consume', label: tf('Character.CastConsume', { left: quantity }), disabled: quantity < 1, spend: (character: Character) => useUpItem(character, spell) }
    : { ...option, disabled: option.disabled || quantity < 1, spend: async (character: Character) => { await option.spend?.(character); await useUpItem(character, spell) } })
}

/**
 * What a spell does when cast at `castLevel`: its damage (and its extra part of another type) and
 * healing with their variables filled in (@{cantripDice}, @abilityModifier: the spellcasting
 * ability's) and the dice of each level above the spell's added; the attack bonus for a spell
 * attack, the DC for a save; what the attack roll loses (`penalty`, Exhaustion's) and the dice it adds (`dice`, Bless's).
 */
export function spellEffect(spell: Record<string, any>, castLevel: number, values: { attack?: number, dc?: number | string, abilityModifier?: number, cantripDice?: number, penalty?: number, dice?: string }): Effect {
  const steps = Math.max(0, castLevel - (Number(spell.level ?? 0) || 0))
  const variables = { cantripDice: values.cantripDice ?? 1, abilityModifier: values.abilityModifier ?? 0 }
  return {
    name: spell.name ?? '',
    attack: spell.attackType && values.attack !== undefined ? values.attack : null,
    dc: spell.saveAbility ? values.dc : null,
    saveAbility: spell.saveAbility,
    damage: atLevel(rollFormula(spell.damage, variables), spell.higherLevelDamage, steps),
    damageType: spell.damageType,
    extraDamage: atLevel(rollFormula(spell.extraDamage, variables), spell.higherLevelExtraDamage, steps),
    extraDamageType: spell.extraDamageType,
    healing: atLevel(rollFormula(spell.healing, variables), spell.higherLevelHealing, steps),
    concentration: spell.durationType === 'concentration',
    penalty: values.penalty,
    dice: values.dice
  }
}

/**
 * Casts with an option: spends it (a refusal reaches the status line and stops the cast), starts
 * concentrating on a Concentration spell (ending what the character concentrated on before, which
 * the card names), then shows the card.
 */
export async function cast(character: Character, option: CastOption, effect: Effect) {
  if (option.disabled) return
  try {
    await option.spend?.(character)
  } catch {
    return
  }
  let ended: string | undefined
  if (effect.concentration) {
    const data = character.model.data
    if (data.concentrating) ended = data.concentration || t('Character.Concentrating')
    change(character, (draft) => startConcentration(draft, effect.name))
  }
  showCast(effect, option.level, ended, option.id === 'ritual')
}
