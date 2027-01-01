# D&D 5E model schema

A high-level overview of how the `dnd5e` system models its entities: what each type stores, how the types fit together, and where derived values come from. The schema files are the full reference. This page explains the ideas behind them.

| File | What it holds |
| --- | --- |
| `entities.json` | The entity types, their labels and collections |
| `schemas/<label>.json` | The data each type stores. The app checks every save against it |
| `schemas/partials/common.json` | Shared types: `Action`, `GrantedSpell`, `Trait`, `ClassFeature`, `Modifier` and others |
| `types.json` | Enumerations and their labels (`Ability`, `Skill`, `Damage`, `ItemType`…) and lookup tables (`ProficiencyBonus`, `MulticlassSpellSlots1`–`9`) |
| `collections.json` | Lists that are not `types.json` sets, such as challenge ratings |
| `views/transforms/*.json` | Values derived for display (`character.json`, `monster.json`) |
| `migrations/` | Scripts that reshape stored data between versions |

## The entity envelope

Every entity has the same outer shape. The system's schema only describes what goes in `data`.

```jsonc
{
  "id": "0e0525f4-…",
  "name": "Cloak of Invisibility",
  "descr": "Markdown description…",
  "sources": [{ "name": "SRD-521" }],
  "attributes": { "ruleset": "5.5e" },   // "5e" (2014) or "5.5e" (2024)
  "modifiers": [ /* Modifier */ ],        // optional: bonuses the entity gives
  "data": { /* the type's schema */ }
}
```

`attributes.ruleset` records which rules an entry was written for. Monsters use it to choose their stat block. On characters, the sheet uses it for rules that changed between editions, such as Exhaustion. If an entry has no ruleset, the system's default setting applies.

## Entity types

| Type | Label | Schema | Notes |
| --- | --- | --- | --- |
| Character | `character` | `character.json` | The player character. Has the largest schema and a transform, see below |
| Monster | `monster` | `monster.json` | Stat block data: AC and HP as text, abilities, defenses, features by kind (`traits`, `actions`, `bonusActions`, `reactions`, `legendaryActions`, `mythicActions`) |
| NPC | `npc` | extends Monster | Same data as a monster, neutral role in the tracker |
| Spell | `spell` | `spell.json` | Level 0–9, school, casting time, range, area, components, duration, and its effect: attack or save, damage, healing, higher-level dice |
| Item | `item` | `item.json` | One schema for every item type. Weapons, armor, tools, containers and magic items fill in different keys |
| Feat | `feat` | `feat.json` | Category, prerequisite, and the actions, spells and choices it grants |
| Background | `background` | `background.json` | Ability scores, feat, skills, tools, languages, equipment |
| Species | `species` | `species.json` | Creature type, size, speed, traits |
| Race | `race` | extends Species | The 2014 name. Kept for old data |
| Class | `class` | `class.json` | Hit die, proficiencies, spellcasting table, features by level |
| Subclass | `subclass` | `subclass.json` | Parent class name and features |
| Vehicle | `vehicle` | `vehicle.json` | Ships and other vehicles: stations (hull, controls, movement, weapons) |
| Rule | `rule` | none | Text only: conditions, actions, glossary entries |
| Table | `table` | none | Random tables |

## Library entries and character copies

This is the most important idea in the model. **A character holds copies, not references.**

When a species, background, class, feat, item or spell is added to a character, its values are copied into the character's data. After that, the copy belongs to the character. It can be edited freely, and nothing reads the library entry again: no view, the sheet and the transform all read the copy.

```
Library                       Character
───────                       ─────────
Item "Longsword"   ──copy──▶  data.items[]    { name, ref, dmg1, dmgType, properties, … ,
                                                quantity, equipped, attuned, proficiency }
Spell "Fireball"   ──copy──▶  data.spells[]   { name, ref, level, damage, … , prepared, source }
Class "Wizard"     ──copy──▶  data.classes[]  { name, ref, level, hd, features, spellcastingLevels, … }
```

This has several consequences:

- **Homebrew works the same way as the SRD.** A copy only needs the right keys. No code tests content names.
- **Changes to the library don't reach existing characters.** That is deliberate: a character sheet should not change because a module was updated.
- **Three places must agree on the copied keys:** the copy's `properties` in `schemas/character.json`, the form's `custom.map` (`forms/character.json` and its item and spell partials), and the sheet's `copyKeys` (`sheets/default/src/lib/library.ts`). A key added later needs a migration that fills it in on existing copies.
- **Each copy also has keys of its own** that the library entry never has, such as an item's `quantity`, `equipped`, `attuned`, `proficiency` and `mastered`, a spell's `prepared` and `source`, or a class's `level`, `subclass` and `hitDiceSpent`.

## Shared building blocks

Most game mechanics are expressed through a few shared types from `schemas/partials/common.json`. The same types are used on library entries and on the character's copies.

### Action

`Action` is anything a character can do that has a cost, a roll or limited uses. Examples are a weapon attack, Second Wind, a Dragonborn's Breath Weapon, Channel Divinity, or a potion's effect.

| Group | Keys |
| --- | --- |
| Identity | `name`, `descr`, `reference`, `activation` (time, unit, reaction trigger), `range` |
| Attack | `attackType` (melee or ranged), `attack` (a formula), `ability`, `proficiency` |
| Save | `savingThrow` (DC as a number or formula), `saveAbility` |
| Effect | `damage`, `damageType`, `damageTypes` (a player choice), `extraDamage`, `extraDamageType`, `healing`, `selfHealing`, `roll` (other dice) |
| Uses | `limitedUse`, `usesFrom` and `usesCost` (spends another action's pool), `scaleByLevel` (`@scale`), `minLevel` |
| Item cost | `charges` (item charges per use), `consumes` (uses up one of the item) |
| Rests | `restAction` (used from the Rest panel: Arcane Recovery) |

Formulas use variables that the transform and the sheet fill in: `@abilityModifier`, `@proficiency`, `@classLevel`, `@scale`, `@{cantripDice}`, and paths into the character's data such as `@data.abilities.wis.modifier`.

They may do arithmetic and use `floor`, `ceil`, `round`, `min`, `max` and `abs`, on the numbers and on how many dice are rolled: `1d6 + floor(@classLevel / 2)`, `max(1, @abilityModifier)d8`. The result is rounded down. Write the dice first and the numbers after them. A function can't take dice (`max(1d6, 3)`), and a formula that can't be worked out is shown as written.

```jsonc
// Fighter's Second Wind, as the SRD module stores it on the class feature
{
  "name": "Second Wind",
  "healing": "1d10 + @classLevel",
  "selfHealing": true,
  "activation": { "time": 1, "unit": "bonusAction" },
  "limitedUse": {
    "maxUses": "2",
    "maxUsesByLevel": [{ "level": 1, "uses": 2 }, { "level": 4, "uses": 3 }, { "level": 10, "uses": 4 }],
    "resetOn": "longRest",
    "shortRestRegain": 1
  }
}
```

### LimitedUse

`LimitedUse` describes a pool of uses and how rests restore it.

- `maxUses` is a number or a formula, stored as text like `attack` and `savingThrow`: `"3"`, `"@data.proficiencyBonus"`, `"@classLevel"`. `maxUsesByLevel` (steps by class or character level) replaces it.
- `numberUsed` is how many uses are spent.
- `resetOn` is `longRest`, `shortRest`, `dawn` or `other`.
- `shortRestRegain` is how many uses of a Long Rest pool a Short Rest restores (Channel Divinity: 1).
- `shortRestFromLevel` is the level from which a Short Rest restores all uses (Bardic Inspiration: 5).

### GrantedSpell

`GrantedSpell` is a spell that an item, species trait, feat or class feature lets the character cast. On a character it is a copy of the spell's values plus what casting it costs. In a library entry it can be a link: `name`, `reference`, and only what differs from the spell. The lists declare `copyFrom: "Spell"`, so the app fills in the rest when the entry is copied to a character. A `descr` of its own stays; an empty one becomes the spell's. What casting costs:

- `charges`, `upcastCharges` and `maxLevel` are the item's charges (Wand of Fireballs).
- `limitedUse` gives the spell uses of its own (1 per Long Rest).
- `castWith` restricts casting to `uses` only (Mystic Arcanum) or `slots` only (always-prepared spells).
- `showInActions` says whether the sheet's Actions tab lists the spell: `always`, `never`, or unset for the default (see [Spells in the Actions tab](character-sheet.md#spells-in-the-actions-tab)).
- `consumes` means casting uses up the item (Spell Scroll).
- `minLevel` is the level the spell needs.
- `saveDC`, `attackBonus` or `ability` are used when the source fixes them. Otherwise the character's spellcasting applies.

### Trait, TraitOption and ClassFeature

- **`Trait`** is a species trait. It has text, and can give `modifiers` and grant `actions`, `spells` and `options`. Put a bonus on the trait it comes from (Dwarven Toughness): the species' own `modifiers` count too, but no trait shows them.
- **`ClassFeature`** is a class or subclass feature. It has a `level`, `modifiers`, `actions`, `spells`, `options`, and optionally a `spellChoice`, which is the level of a spell the player picks (Mystic Arcanum). On a character's copy, `subclass` names the subclass the feature comes from; the class's own features have none.
- **`TraitOption`** is one option of a choice. Examples are an Elf's lineage, a Cleric's Divine Order, or Metamagic. Only options marked `chosen` count: their actions, spells and modifiers join the parent's. With `multipleChoice` on the parent, several options can be chosen.

Feats have the same `actions`, `spells`, `options` and `multipleChoice` keys as traits.

### Modifier

`Modifier` is a rule that changes another value on the character. Examples are a Ring of Protection's +1 AC, a Belt of Giant Strength setting Strength to 21, or the Archery fighting style's +2 to ranged attacks.

```jsonc
{ "name": "Ring of Protection", "mode": "add", "attribute": "data.ac", "value": "1", "scope": "global" }
```

| Key | Meaning |
| --- | --- |
| `mode` | `add` (a bonus), `multiply` (rounded down), `downgrade` (at most), `upgrade` (at least), `override` (exactly; also text and booleans). `upgrade` and `downgrade` compare proficiency levels too |
| `attribute` | The path it changes. Prefix with `r/` for a pattern, and anchor short paths: `r/^data\\.ac$` |
| `value` | A number, text, or a formula of the character's data: `max(1, @data.abilities.cha.modifier)`. On a class feature or its option, `@classLevel` is the class's level |
| `scope` | Modifiers in the character's data (an item's, a feature's) count only when `global`. The character's own count unless they are `global` |
| `enabled` | Whether the modifier is on |

Whatever they come from, the modifiers of one value apply in this order:

1. The base value (an ability score, 10 + Dexterity, a species' Speed)
2. `add`
3. `multiply`
4. `downgrade`, then `upgrade`
5. `override`
6. The value typed on the sheet, which always wins

So a Belt of Giant Strength (`upgrade` 21) and a boon's +1 (`add`) give a Strength of 21 to a character with 18, in any order. Which mode to use:

- "You gain a +1 bonus", "your Speed increases by 10 feet": `add`.
- "Your Strength is 19 unless it is already higher", "you gain proficiency": `upgrade`.
- "Your base Armor Class is 13 plus your Dexterity modifier": `upgrade` on `data.unarmoredAC` with the whole formula. The best one counts.
- "Your Speed is 0 and can't increase": `override`.
- "+1 to all saving throws": `add` on `data.savingThrowBonus`. "+1 to ability checks": `add` on `data.abilityCheckBonus`, which skills, initiative, tools and the plain checks add.
- "Add 1d4 to saving throws" (Bless), "subtract 1d4" (Bane), "add 1d4 to ability checks" (Guidance): `add` with the dice as text, `1d4` or `-1d4`, on `data.savingThrowDice` (death saves too), `data.abilityCheckDice` (skills, initiative and tools too) or `data.attackDice` (weapon and spell attacks). Every roll of that kind adds them. The number keys (`data.savingThrowBonus`, `data.ac` and the others) take numbers only: dice on them are ignored. The same dice from two sources count once.
- "To a maximum of 20" isn't `downgrade`, which would lower a score already above 20. Write the cap into the value, which reads the score as it stands with the bonuses before it: "+1, to a maximum of 30" is `add` with `min(1, max(0, 30 - @data.abilities.str.value))`.
- "You have resistance to poison damage", "you know Draconic": `add` with the key as text, `poison` on `data.damageResistances`, `draconic` on `data.languages`. It joins the list once, beside the entries typed in the form, and the form can't remove it.
- "While you aren't wearing armor": modifiers have no conditions yet. Use a plain modifier for the usual case and keep the condition in the text; the player corrects the exception with an override or a bonus of their own.

## The character

`schemas/character.json` declares only what a player or GM writes. Everything the rules can work out is derived by the transform (next section). The data is grouped like this:

| Group | Keys |
| --- | --- |
| Progress | `xp.current`. The level is the sum of class levels |
| Hit points | `hp.current`, `hp.maximum`, `hp.temporary` |
| Overrides | `ac`, `initiativeBonus`, `proficiencyBonus`, `passivePerception`, `passiveInvestigation`, `passiveInsight`, `unarmoredAC` (the base Armor Class without armor), plus `initiativeProficiency`, `hideUnarmedStrike` |
| Origin (copies) | `species` (or the older `race`), `background`, `classes[]`, `feats[]` |
| Abilities and skills | `abilities.<str…cha>`: `base`, `otherBonus`, `value` (override), `savingThrow`. `skills.<skill>`: `proficiency`, `bonus`, `otherBonus`, `ability`. `senses` |
| Proficiencies | `armorProficiencies`, `weaponProficiencies`, `toolProficiencies` (free text), `languages`, plus free-text `languagesOther` and `weaponProficienciesOther` |
| Defenses | `damageResistances`, `damageImmunities`, `damageVulnerabilities`, `conditionImmunities`, `defensesOther` |
| Actions | `actions[]`: the character's own actions. The transform adds granted ones |
| Inventory | `currency` (cp, sp, ep, gp, pp) and `items[]`: a flat list. Container contents point at their container through `parentId` |
| Spells | `spellSlots.<1–9>` (`available`, `used`), `pactMagic` (`available`, `used`, `level`), `spells[]` (copies with `prepared`, `alwaysPrepared`, `source`, `castOnlyAsRitual`, `showInActions`, `limitedUse`) |
| Play state | `inspiration`, `exhaustion` (0–6), `deathSaves` (successes, failures), `concentrating`, `concentration` |
| Story | `player`, `alignment`, `appearance`, `personality` (traits, ideals, bonds, flaws), `backstory`, `allies` |
| Sheet's look | `sheetColor` (`hue`, `strength` in percent): the character's own color, in place of the class's; `sheetBackground` (`kind`: `portrait` or `picture`, `image`: the picture's address; `tint`: `false` shows it without the sheet's color over it) |

### Proficiency levels

- Skills, saving throws and initiative use `ProficiencyLevel`: `half`, `proficient` or `expertise`. No value means not proficient.
- Weapons and tools use `WeaponProficiency` on the item copy: `proficient` or `notProficient`. No value means the character's proficiency lists decide.

### The character's own modifiers

Blessings, curses and lasting spell effects are the character's own `modifiers`, beside `data`. The Bonuses box on the sheet's Features tab adds, edits and removes them and turns them on and off. The modifiers of items, features, feats, traits and species are edited with them on the sheet, each at its source. The app's form has them under Modifiers, where a new one gets the scope Self.

With `attributes.ignoreModifiers` set to `true`, the modifiers of the species and its traits, class features, feats and items don't count. The character's own still do. Use it for a plain sheet: when content has wrong modifiers, when a player does their own math, or when an integration writes final values. The switch is Ignore Modifiers, in the app's form and in the sheet's Abilities & Overrides.

It doesn't change values that aren't modifiers: base Armor Class, weapon damage, an item's own `attackBonus`, `damageBonus` and `acBonus`, and granted actions and spells.

### Items: own bonuses and character bonuses

An item can carry two kinds of bonus:

- **A bonus to the item itself is data on the item.** A +1 weapon has `attackBonus: 1` and `damageBonus: 1`. A +1 armor has `acBonus: 1`, while `ac` stays the armor table's value.
- **A bonus to the character is a modifier on the item.** A Ring of Protection has modifiers to `data.ac` and `data.savingThrowBonus`.

Both count only while the item is in use: not inside a container, equipped (no `equipped` value counts as equipped), and attuned if it needs attunement. The exception is an item's actions and spells that consume it, such as a potion. Those count wherever the item is carried.

### Classes and spellcasting

A class entry's `spellcasting` holds:

- `ability`
- `prepareSpells`
- `ritualCaster`
- `multiclass`: how its levels count toward the multiclass spell slot table (`full`, `half`, `halfUp`, `third`, `pact`)
- `levels`: one row per class level with cantrips, prepared spells and slots by level

The copy on the character keeps these as `spellcastingAbility`, `prepareSpells`, `ritualCaster`, `spellcastingMulticlass` and `spellcastingLevels`. The transform works out the spell slots from them:

- With one casting class, its own table applies. A half or third caster without a table counts its levels rounded up, which gives the same slots.
- With several, the Multiclass Spellcaster table applies.
- Pact Magic is tracked separately.

A number stored in `spellSlots.N.available` replaces the worked-out value. Clearing it brings the worked-out value back.

## Derived values: the character transform

`views/transforms/character.json` runs every time a character is shown. It builds a **view** of the character with the rules applied. The stored **model** is not changed. The view is what the GM card, the combat tracker and the sheet display.

The transform:

1. **Gathers modifiers** from class features the class has reached, the species and its traits, items in use, feats and chosen options, unless `attributes.ignoreModifiers` is on. The app adds the character's own.
2. **Works out the numbers:**
   - level and proficiency bonus
   - ability scores and modifiers
   - saving throw and skill bonuses, and passive scores
   - average hit points (`hpAverage`)
   - senses and Armor Class (the armor's or `unarmoredAC`, then the shield and bonuses)
   - initiative and carrying weight
3. **Works out spellcasting:** the attack and save DC of each class, spell slots, the spells granted by items, traits, feats and features, and `cantripDice`.
4. **Builds the action list:** attacks for equipped weapons (proficiency, finesse and range rules, magic bonuses, mastery), the Unarmed Strike, and the actions granted by items, traits, feats and class features once their level is reached. Formulas like `@{scale}d8` and uses like `maxUsesByLevel` are resolved here.
5. **Adds a `sheet` block** with what the character sheet can't render itself: Markdown as HTML, the spell and item lists before the card's sections replace them, and class hit dice.

A stored override is the final value: it replaces the derived one, and no modifier changes it, one whose `mode` is `override` included (see [Modifier](#modifier) for the order). Examples are `ac`, `proficiencyBonus`, `hp.maximum`, an ability's `value`, and slot counts.

## Monsters

Monsters keep much of their data as text, because they mirror the printed stat block:

- `ac` and `hp` are strings with the number first (`"17 (natural armor)"`). The transform reads the number into `data.armor` for the combat tracker.
- Features are `MonsterFeature` entries (`name`, `usage` such as `"Recharge 5–6"`, `text`), grouped by kind.
- `passivePerception` is stored only when it differs from 10 + the Wisdom modifier.

`views/transforms/monster.json` fills in defaults, and `views/monster.html` picks the 2014 or 2024 stat block from `attributes.ruleset`.

## Changing the schema

dnd5e has shipped, so stored data must keep loading.

- **Adding an optional key** needs no migration.
- **Renaming or reshaping an existing key** needs a migration in `migrations/<version>.js`. For example, `0.9.13.js` moved `race` to `species`.
- **Adding a key that copies should hold** needs a migration that fills it in on existing copies, like `0.9.18.js`. It also needs an update to the schema, the form's `custom.map` and the sheet's `copyKeys`.
- The sheet's types come from the schema (`cache/schemas/character.d.ts`), so run `npm run check` in `sheets/default` after a change.
