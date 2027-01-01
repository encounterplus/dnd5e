# D&D 5E character sheet: internals

An overview of how the `dnd5e` character sheet is built: the main design decisions, where each mechanism lives, and the rules to follow when changing it. It is meant for system developers and AI agents working on the code. It is not a user guide and doesn't describe the layout, which will change.

Related docs:

- [model-schema.md](model-schema.md): how the data is modeled
- [../sheets/default/README.md](../sheets/default/README.md): build and development commands

## Architecture

The sheet is a Svelte 5 app in `sheets/default/`, built with Vite. It runs on the Encounter+ sheet SDK (`/_app/js/ep.js`, typed in `cache/ep.d.ts`). The app serves only the build output (`sheet.json` → `dist/`), so `dist/` is committed and the system needs no Node to run.

```
character entity ──▶ views/transforms/character.json ──▶ view (derived, read-only)
      ▲                                                       │
      │ writes (EP store: set, update, increment, embed…)     ▼
      └──────────────────────── sheets/default (Svelte) ◀─────┘
```

- `main.ts` connects the store for `?id=<character-id>` (`EP.entity.connect()`) and mounts `App.svelte`.
- Each component receives the `character` store and a `snapshot`, which holds both `model` and `view`.
- The character's TypeScript types come from the schema (`cache/schemas/character.d.ts`, which the app writes). `npm run check` catches code that falls out of step with `schemas/character.json`.

## Model vs view

This is the most important rule in the sheet: **read numbers from the view, write to the model.**

| | Source | Used for |
| --- | --- | --- |
| **Model** (`snapshot.model.data`) | The stored entity, checked against `schemas/character.json` | Anything the sheet writes, and counters such as `used` and `numberUsed` |
| **View** (`snapshot.view`) | The output of `views/transforms/character.json` | Derived numbers: AC, bonuses, modifiers, spell slots available, gathered actions, granted spells |

The transform is the single place where rules turn stored data into numbers. The GM card, the combat tracker and the sheet all read the same view, so they always agree. If the sheet needs a value, add it to the transform rather than computing it again in TypeScript.

**The SHEET block.** Two things the sheet needs aren't available in the view:

- The card's sections replace `data.items` and `data.spells` there.
- The view can't render Markdown.

So the transform's last group, `SHEET`, adds `sheet.items`, `sheet.spells`, `sheet.classes`, `sheet.classFeatures` and the `*Options` lists, with rendered HTML (`descrHTML`, `textHTML`). The `html` option makes it (`"html": ["descr"]`) and leaves out the Markdown it comes from: the sheet has that in the model, and long texts sent twice make a big character's messages much larger. A map inside a map doesn't apply in the transform, so nested lists are flattened, for example every class's features in one list. The sheet splits them again by count (`sheetList()` in `lib/character.ts`).

**Writing.** Components write through the store:

- `use:EP.field` for inputs
- `set()` and `increment()` for single values
- `change()` (`lib/change.ts`) for a multi-value rule applied in one batch through `character.update(draft => …)`

The app rejects writes that don't fit the schema. Its errors reach the status line (`components/Status.svelte`) through the store's `error` event.

**Addressing entries.** Actions, items, spells, feats, class features and species traits have ids in the schema (`ids`, or the items' `tree`). `entryPaths()` in `lib/character.ts` gives each entry its path: `data.spells[<id>]`, or its place in the list while it has no id. The app finds entries of these lists by id only and refuses a write by place. The 0.9.18 migration gives the entries of existing characters their ids. For an entry that still has none, or shares its id with one before it, `addressById()` in `lib/ids.ts` gives its list the missing ids just before the write and sends the write by id. It wraps the store's `apply`, so every write passes through it. A new list with ids has to be added to its pattern and to the migration. `renderedOf()` finds an entry's rendered HTML the same way. Use both rather than building paths from an index.

**Read-only viewers.** `App.svelte` wraps the content in `<fieldset disabled={locked}>`. Controls that must stay clickable while locked, such as expand toggles, are `role="button"` spans and not buttons. Panels sit outside the fieldsets and take `locked` as a prop.

## Design decisions

1. **Copies, not references.** Items, spells, classes and the like are copied into the character from the library and never read back. `lib/library.ts` holds `copyKeys`, which must match the form's `custom.map` and the copy's `properties` in the schema. `addFromLibrary` uses `character.embed()`. Spells that an entry grants can be links in the library: the app fills them in from the spell when it copies the entry, because their lists declare `copyFrom` in the schemas. `addGrantedSpell` inserts such a link too.
2. **No content names in code.** Behavior hangs on keys (`selfHealing`, `usesFrom`, `consumes`, `castWith`, `restAction`…), never on names like "Elf" or "Second Wind". Homebrew with the same keys must behave like the SRD. To support a new mechanic, add a key to the schema and the form, then handle the key.
3. **Nothing locked.** Limits such as prepared spell counts, attunement slots, armor training or carrying capacity are shown and marked, never enforced. The quick controls write only what the form can write. Choices are stored as data (`TraitOption.chosen`) so they can be reviewed later.
4. **Light automation.** Only effects that are clear and easy to model are automated: spending uses, slots and charges, rests, death saves, Exhaustion, concentration. Situational bonuses stay as text. When in doubt, show the information and let the player apply it.
5. **Stored overrides win.** A stored value (AC, maximum hit points, slots per level…) replaces the derived one. The sheet shows the derived value as a placeholder or hint and never overwrites the stored one.
6. **Shipped data shape.** dnd5e has shipped. The sheet may add optional keys (`inspiration`, `exhaustion`, `deathSaves`, `hitDiceSpent`, `concentrating`, `conditions`, `otherConditions`, the story fields, `sheetColor`, `sheetBackground`, `rollMode` and the situational Advantage lists), but changing an existing key needs a migration in `migrations/`.

## Where things live

| Concern | Files |
| --- | --- |
| Store, types, transform lists | `lib/character.ts` |
| Rules applied in TypeScript | `lib/rules.ts`: formulas (`fillFormula`, `evaluate`), d20 and the Exhaustion penalty, critical and higher-level dice, `heal`, `shortRest` and `longRest`, `deathSave`, `carryingCapacity`, concentration |
| Rolling | `lib/dice.ts` (`EP.roll` plus a roll link's menu choice), `lib/RollLink.svelte` |
| Follow-up rolls | `lib/rolls.ts` (attack, damage, healing, Use, recharge, use up an item), `lib/outcome.svelte.ts` and `components/Outcome.svelte` (the roll card) |
| Casting | `lib/casting.ts` (cast options and spending), `lib/CastButton.svelte` |
| Library copies, new blank entries | `lib/library.ts` |
| Entry forms | `lib/editing.svelte.ts` (which form is open), `lib/EditButton.svelte`, `lib/EntryForm.svelte` (the frame), the fields `lib/Field.svelte`, `lib/EnumField.svelte` and `lib/EnumSet.svelte`, the menus' keys in `lib/enums.ts`, `components/ItemForm.svelte`, `ActionForm.svelte`, `SpellForm.svelte`, `FeatureForm.svelte` (class features, species traits, feats) |
| Panels | `lib/Panel.svelte`, `lib/dialogs.svelte.ts`, used by `components/Rest.svelte`, `components/ClassFeatures.svelte`, the header pencil's form `components/StatsForm.svelte` (ability scores and overrides) and the side boxes' forms: `components/ChecksForm.svelte` (saving throws, skills), `SensesForm.svelte`, `ProficienciesForm.svelte`, `ConditionsForm.svelte`, opened by `lib/BoxHeader.svelte` |
| Conditions and defenses | `components/Conditions.svelte` (conditions, Exhaustion, concentration), `components/Defenses.svelte`, their forms `ConditionsForm.svelte` and `DefensesForm.svelte`, `lib/conditions.svelte.ts` |
| Labels | `lib/labels.ts`: the SDK's `t` and `label` (the system's `lang/*.json`, delivered with the first state), and `tf` for placeholders |
| The sheet's color and background | `components/Appearance.svelte` (in the header pencil's form), `lib/appearance.svelte.ts`; what `custom.css` can change is in the [README](../README.md#styling-the-character-sheet) |
| Styles | `styles/sheet.css`, on top of `styles/default.css`, whose pieces it shares with the GM card. Colors, text sizes and widths are variables in its first section, Settings; pieces used in more than one place (frames, icon buttons, fields, pips) are in Shared Pieces and Boxes |

## Key mechanisms

### Rolls and the roll card

- **Roll links** (`RollLink`) roll through `lib/dice.ts`. A long press or right-click opens the app's dice menu (Advantage, Disadvantage, Critical, from `config.json` `dice.options`). `withChoice` applies that choice to the first roll of the action.
- **Follow-up rolls.** When a roll needs one, such as an attack's damage or a cast's effect, the sheet calls `show()` to put an `Outcome` on the roll card. The outcome carries lines and buttons, and a new card replaces the previous one.
- **Attacks.** The sheet works out a critical hit from the natural d20 (`naturalD20`) and the view's `criticalRange`, and doubles the dice for it with `criticalFormula`. It doesn't know the target's AC.

### Entry forms

Items, actions, spells, class features, species traits and feats have a pencil that opens the entry's form under its row. New Item, New Action and the others add an empty entry (`addBlank`, `addBlankFeature`) and open its form.

- **Same keys as the app's form.** Each form edits what its partial in `forms/partials/` does, under the same conditions. It leaves out what the row already edits, and the nested lists (granted actions and spells, options, steps by level), which stay in the app's form.
- **Forms read the stored entry**, never the view's, which has the transform's numbers over it (an action's `limitedUse.maxUses`, for example).
- **An action's Time picks its panel.** Other, the last choice, stores no `activation.unit`, which is what the transform and the sheet list under Other Actions; minutes and hours are listed there too.
- **Uses takes a number or a formula**, stored as text in `limitedUse.maxUses`. The action form leaves it out when the action has Uses by Level, which replace it.
- **Granted actions** are edited where they're stored, by the `path` the transform gives them. A weapon's attack belongs to its item, so its pencil opens the item in the Inventory. The Unarmed Strike has none.
- **An entry stays in sight while its form is open:** a spell moves to its new level's heading, and a class feature given a level above the class's is listed until the form closes.
- **Names that act as links.** A pool's name is what `usesFrom` finds it by, so its form says so. The features picker matches by name and level, so a renamed feature is listed there as not in the library.
- **Fields save as they're left**, so there is no cancel: Done only closes the form. One form is open at a time.
- **An entry without an id** gets one from its first edit, which changes its path under the open form, and the path of the actions in it. `rowKey()` keeps the row's key until the form closes, so the field being typed in isn't lost, and `followEdited()` moves the form to the new path.
- **Menus** list `lib/enums.ts`, checked against the generated types. A stored value that isn't in the set is listed too.

### Advantage and Disadvantage

An **A** or **D** after a saving throw's or a skill's name, and the situational lines at the bottom of the same box, remind the player how to roll. No roll reads them: the player picks Advantage in the roll link's menu.

- **Stored keys.** `rollMode` on a saving throw and a skill (`advantage`, `disadvantage` or `none`), and four lists of text: `savingThrowAdvantages`, `savingThrowDisadvantages`, `skillAdvantages` and `skillDisadvantages`. The pencil of each box edits them (`components/ChecksForm.svelte`), one situational line per row of text.
- **Bonuses** add to the same paths with the mode `add`: `advantage` or `disadvantage` to a `rollMode` (Gnomish Cunning), or a line to a list (Dwarven Resilience: "Against Poisoned").
- **The stored `rollMode` wins** over every bonus and over the equipped armor's Stealth Disadvantage. `none` hides their mark, so the sheet's form offers it only where there is one (`givenModes` in `lib/breakdown.ts`).
- **The transform** turns them into `advantage` and `disadvantage` on the view's saving throw or skill. Both can be set, and then both letters show, since they cancel out.
- A name's breakdown lists where its marks come from.

### Bonuses

The Bonuses box on the Features tab holds the character's own modifiers (the entity's `modifiers`, not a key in `data`). Each has a switch, and a form with a name, what it applies to, a type (the modifier's `mode`) and a value.

- **Applies To** is a menu of named targets, listed in `lib/bonuses.ts`. Other takes any path. When a target in the menu gets a new path or a new `modifiers` group in the transform, update the list too.
- **New bonuses have the scope `self`.** A `global` one doesn't count on the character itself, so its row says so and has a button to change it.
- **Items, class features, traits and feats** have a Bonuses section in their form (`EntryBonuses.svelte`), with the same fields (`BonusFields.svelte`) but no name: a bonus goes by its item's or feature's. These are the copy's `modifiers`, which count only with the scope `global`, so that's the scope the form gives them.
- **Options:** a feature, feat or trait with a chosen option has a section for that option's bonuses too. Options that aren't chosen don't count, so theirs aren't shown.
- **The species' own bonuses** are listed at the end of its box when it has any, to change or remove. New ones go on the trait that gives them.
- **An opened row lists what it gives** (`BonusLine.svelte`), the chosen options' included. A formula is shown with names in place of its paths.
- **An item's own +1 isn't one of these.** It's `attackBonus`, `damageBonus` or `acBonus`.
- **Lists have a menu for the value:** damage resistances, immunities and vulnerabilities, and languages (`set` in `lib/bonuses.ts`). So do proficiency levels, which are raised or set, never added to (`level`).
- **A row says why a bonus doesn't count:** its scope is the wrong one, it has no target or value yet, it has dice on a value that takes a number, its target has an override (`final` in `lib/bonuses.ts`), or it changes the Speed of a character without a species.

### Header and side box forms

The pencil in the header opens the ability scores (`base`, `otherBonus` and the `value` override) and the overrides of Armor Class, initiative and the proficiency bonus, then `initiativeProficiency` and `unarmoredAC`, which are part of the calculation: a modifier can raise the stored proficiency level, and `unarmoredAC` overrides only the base Armor Class without armor, so a shield and bonuses still add to it. Last is Ignore Modifiers (`attributes.ignoreModifiers`), which leaves out the modifiers of the species, class features, feats and items. While it's on, the Features tab and the breakdown panels say so. They share one form because the boxes at the top have no headings to hold a pencil each.

The pencil on Saving Throws, Skills, Senses, Proficiencies & Training, Conditions and Defenses opens the box's form in a panel, since the boxes are too narrow for one. The forms write the keys the app's form does: a proficiency level, Other Bonus (`otherBonus`), Override (`bonus`) and a skill's `ability`, the passive scores, the senses, the training lists and the defenses. The conditions are the sheet's own.

- **Empty fields show what stands without them**, from the view, as placeholders. Clearing a field removes the key, so the calculated value is back.
- **An override is the final value**, 0 and negative numbers included. No item, feature or other modifier changes it.
- **Overrides in the transform.** The first group keeps the stored values in `overrides`. Each is laid back over the calculated value right after the last `modifiers` group that reaches it. Every value that can be overridden needs such a group, even when no content modifies it: the app applies modifiers that no group takes after all groups, on top of the override. Test an override with `!= nil`: `{% if value %}` is false for 0 and below.

### Actions and Use

The transform gathers every action into `view.data.actions`: weapon attacks, the Unarmed Strike, actions granted by items, traits, feats and class features, and the character's own. It uses `parents: true`, so each action carries its stored `path`, and the sheet writes uses back to that path. Item actions also carry `sourcePath`, `sourceCharges`, `sourceChargesUsed` and `sourceQuantity`.

`useAction` and `useSelfHealing` in `lib/rolls.ts` first check that every cost can be paid, then pay them all:

- its own uses (`limitedUse.numberUsed`)
- a pool's uses (`usesFrom`, found by name with `poolOf`, in the same class first)
- the item's charges
- one of the item (`consumes`)

Only actions marked `selfHealing` apply their healing to hit points, through `heal()`.

### Casting

- `ownCastOptions` and `grantedCastOptions` list what a cast can spend: a slot of the spell's level or higher, Pact Magic, the spell's own use, its item's charges (plus `upcastCharges` per level), or nothing (a cantrip, a ritual, an at-will spell).
- `castWith` narrows the options to `uses` or `slots`.
- `cast()` spends the chosen option. A concentration spell then calls `startConcentration`, and `spellEffect` and `atLevel` build the card at the level cast.
- The view supplies the number of slots available (derived in the SPELL SLOTS group, possibly overridden). The model supplies the number used.

### Spells in the Actions tab

The Actions tab lists some spells after each group's actions, grouped by their casting time. They are the spells themselves, not copies: `actionSpells()` in `lib/spellcasting.ts` picks them, and their rolls and Cast are the Spells tab's.

- By default these are spells with an `attackType` and cantrips that deal damage (`showsInActions`).
- `showInActions` on the character's spell or on a granted spell overrides that: `always` or `never`. It is the player's choice, so it is never copied from the library entry.
- The character's own spells are listed only while they can be cast, `always` included. A granted spell is listed while it is granted.

### Rests

`shortRest` and `longRest` in `lib/rules.ts` are draft functions applied with `change()`. `storedActions()` walks every stored place that can hold uses: the character's actions and spells, items, feats, species traits, and class features with their options. It resets those uses according to `resetOn`, `shortRestRegain` and `shortRestFromLevel`.

The Rest panel lists what will come back. It works that out with its own copy of the same rules (`components/Rest.svelte`), so the two must change together. Hit Point Dice are spent one at a time through `heal()`.

If you add a new place that stores uses, add it to `storedActions()`.

### Ruleset-dependent rules

`rules2014()` reads the view's `attributes.ruleset`. A missing value counts as 2024. Today only Exhaustion depends on it:

- 2024: a −2 × level penalty passed to every `d20()`, and −5 ft. Speed per level
- 2014: the level's effects are listed but not applied

### Integration with the app

- **Concentration.** `data.concentrating` is a linked status effect (`config.json` `Character.statusEffects`). The sheet sets it, and the token shows it. Removing the status in the tracker clears the value.
- **Conditions.** Each condition in `types.json` `Condition` is a flag in `data.conditions`, linked to its rule (`/condition/poisoned`) in the same `statusEffects` list, so the sheet and the token stay in step both ways. `data.exhaustion` is linked too: adding the effect in the tracker sets level 1, and removing it clears every level. A new flag needs its key in `types.json`, `config.json`, `lib/enums.ts` and `lang/en.json`.
- **Other conditions.** Any other condition rule in the library, or a name the player types, goes in the list `data.otherConditions` (`name`, and `reference` when it has a rule). A link can only point at a flag, so these don't show on the token, and custom effects added in the tracker don't reach the sheet.
- **Hit points.** `data.hp` is the combatant's HP bar. The tracker and the form also change it, so the sheet never assumes it knows about damage. The concentration save and death save failures from damage stay manual for that reason.

## Changing the sheet

- **A new derived number:** add it to `views/transforms/character.json` in the group where its inputs are final, and read it from the view. If it uses modifiers, the target needs a `modifiers` group in the transform, and if it can be overridden, a group after that one which lays the override back.
- **A new stored key:** add it to `schemas/character.json`, and to the entry's form in the sheet if it has one. If it is copied from the library, also add it to the form's `custom.map`, to `copyKeys`, and to the copy's form partial, and write a migration for existing copies. Then run `npm run check`.
- **A new kind of cost or use:** extend `useAction` and the cast options, and include it in `storedActions()` so rests reset it.
- **Labels:** add them to `lang/en.json` (and the other languages), never as literals in components.
- **Build:** run `npm run build`, and commit `dist/` with the source.
