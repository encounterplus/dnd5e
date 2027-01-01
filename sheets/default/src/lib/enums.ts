// The keys of the types.json sets the sheet's forms pick from, in the order their menus list them.
// Each is checked against the model schema's export, so `npm run check` fails when types.json gains
// or loses a key. The labels are the system's: `label('ItemType', key)`.

import type {
  Ability, ActivationUnit, AreaEffectShape, Armor, Attack, Condition, D20Mode, Damage, ItemMastery, ItemProperty, ItemRarity, ItemType, Language,
  limitedUseResetType, ProficiencyLevel, SpellComponent, SpellDuration, SpellDurationUnit, SpellLevel, SpellRange, SpellSchool,
  SheetBackground, ShowInActions, Weapon, WeaponProficiency
} from '../../../../cache/schemas/character'

const keys = <Key extends string | number>(set: Record<Key, true>) => Object.keys(set) as string[]

export const enums = {
  Ability: keys<Ability>({ str: true, dex: true, con: true, int: true, wis: true, cha: true }),
  ProficiencyLevel: keys<ProficiencyLevel>({ half: true, proficient: true, expertise: true }),
  // what a bonus can mark a save or a skill with; the form of the box also has None, which takes
  // the mark of a trait or the armor off (labels: D20ModeAbbr's)
  D20Mode: keys<Exclude<D20Mode, 'none'>>({ advantage: true, disadvantage: true }),
  D20ModeChoice: keys<D20Mode>({ advantage: true, disadvantage: true, none: true }),
  Armor: keys<Armor>({ light: true, medium: true, heavy: true, shield: true }),
  Weapon: keys<Weapon>({ simple: true, martial: true, firearm: true }),
  Language: keys<Language>({
    common: true, dwarvish: true, elvish: true, giant: true, gnomish: true, goblin: true, halfling: true, orc: true,
    abyssal: true, celestial: true, deepSpeech: true, draconic: true, infernal: true, primordial: true, sylvan: true,
    undercommon: true, commonSignLanguage: true, druidic: true, thievesCant: true
  }),
  Damage: keys<Damage>({
    acid: true, bludgeoning: true, cold: true, fire: true, force: true, lightning: true, necrotic: true,
    piercing: true, poison: true, psychic: true, radiant: true, slashing: true, thunder: true
  }),
  Condition: keys<Condition>({
    blinded: true, charmed: true, deafened: true, frightened: true, grappled: true, incapacitated: true, invisible: true,
    paralyzed: true, petrified: true, poisoned: true, prone: true, restrained: true, stunned: true, unconscious: true
  }),
  ItemType: keys<ItemType>({
    armor: true, weapon: true, lightArmor: true, mediumArmor: true, heavyArmor: true, shield: true,
    meleeWeapon: true, rangedWeapon: true, ammunition: true, rod: true, staff: true, wand: true, potion: true,
    ring: true, scroll: true, wondrousItem: true, adventuringGear: true, wealth: true, gemstone: true,
    tool: true, poison: true, instrument: true, arcaneFocus: true, holySymbol: true, mount: true,
    equipmentPack: true, tradeGood: true, druidicFocus: true, vehicleLand: true, vehicleWater: true, vehicleSpace: true
  }),
  ItemRarity: keys<ItemRarity>({ common: true, uncommon: true, rare: true, veryrare: true, legendary: true, artifact: true, unknown: true }),
  // types.json lists the masteries as properties too, as some older items have them: a weapon's
  // mastery has a menu of its own, so they are only shown where they're stored
  ItemProperty: keys<Exclude<ItemProperty, ItemMastery>>({
    ammunition: true, finesse: true, heavy: true, light: true, loading: true, range: true, reach: true,
    special: true, thrown: true, twoHanded: true, versatile: true
  }),
  ItemMastery: keys<ItemMastery>({ cleave: true, graze: true, nick: true, push: true, sap: true, slow: true, topple: true, vex: true }),
  WeaponProficiency: keys<WeaponProficiency>({ proficient: true, notProficient: true }),
  SheetBackground: keys<SheetBackground>({ portrait: true, picture: true }),
  Attack: keys<Attack>({ melee: true, ranged: true, spell: true }),
  ActivationUnit: keys<ActivationUnit>({ action: true, bonusAction: true, reaction: true, minute: true, hour: true }),
  limitedUseResetType: keys<limitedUseResetType>({ longRest: true, shortRest: true, dawn: true, other: true }),
  // numbers: a menu writes their text, which the app converts
  SpellLevel: keys<SpellLevel>({ 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true, 7: true, 8: true, 9: true }),
  SpellSchool: keys<SpellSchool>({
    abjuration: true, conjuration: true, divination: true, enchantment: true, evocation: true, illusion: true,
    necromancy: true, transmutation: true
  }),
  SpellRange: keys<SpellRange>({ self: true, touch: true, sight: true, unlimited: true }),
  ShowInActions: keys<ShowInActions>({ always: true, never: true }),
  SpellComponent: keys<SpellComponent>({ V: true, S: true, M: true }),
  SpellDuration: keys<SpellDuration>({ concentration: true, instantaneous: true, special: true, dispel: true, dispelOrTrigger: true }),
  SpellDurationUnit: keys<SpellDurationUnit>({ round: true, minute: true, hour: true, day: true }),
  AreaEffectShape: keys<AreaEffectShape>({ cone: true, cube: true, cylinder: true, line: true, square: true, sphere: true, emanation: true })
}

export type EnumName = keyof typeof enums
