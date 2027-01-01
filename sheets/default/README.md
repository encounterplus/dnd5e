# Character sheet

The D&D 5E character sheet, written in Svelte 5 over the Encounter+ sheet SDK (`/_app/js/ep.js`,
typed by `../../cache/ep.d.ts`, which the app writes when it loads the system). Opened for a
character at `/sheets/default/?id=<character-id>`, in the app and in a browser; the GM card
(`views/character.html`) links to it.

This folder is the sheet's own Node project. The app serves only the build, `dist/` (`sheet.json`),
so `dist/` is committed and the system needs no Node; `node_modules/` is not.

```sh
npm install        # once
npm run build      # dist/
npm run watch      # rebuilds dist/ on every change; reload the sheet to see it
npm run dev        # Vite with live reload, forwarding to the app's web server
npm run check      # svelte-check: types, including the model's from cache/schemas/character.d.ts
```

`npm run dev` serves the sheet at `http://localhost:5173/?id=<character-id>` and forwards the SDK,
system files, content and the API to the app's web server, `EP_SERVER` (default
`http://localhost:8080`); the SDK's web socket goes there directly. To sign in to that server, set
`EP_ACCESS_TOKEN` (`EP_ACCESS_TOKEN=… npm run dev`) or open the sheet with `#accessToken=…`; the
build never includes the token.

## Layout

The header (portrait, name, origin, level, XP, Heroic Inspiration, rests), the six abilities with
AC, initiative and speed, then a row with the proficiency bonus, Hit Point Dice, death saves, hit
points and defenses. Under them a column with conditions (Exhaustion and concentration included),
saving throws, senses, skills, the tool checks (the transform's `toolChecks`), and proficiencies and
training, beside the tabs (Actions, Spells, Inventory, Features, Story). At most 68rem wide, as
Daggerheart's sheet. Below 960 px the defenses are in the side column, under the conditions; below
768 px there is one column, where the side column becomes the first tab, Abilities, and the
conditions and defenses stay above the tabs.

- `src/lib/` — the store (`character.ts`), labels, `Pips`, `RollLink`, and the rules the sheet
  applies (`rules.ts`: rolls, action formulas, higher-level and critical dice, Hit Point Dice,
  rests); giving entries their ids (`ids.ts`); the entry forms' state and fields (`editing.svelte.ts`, `Field.svelte`, `EnumField.svelte`,
  `EnumSet.svelte`); rolls the sheet reads and the roll card after them (`dice.ts`, which also
  loads the app's 3D dice when the sheet has a browser tab of its own, `rolls.ts`, `outcome.svelte.ts`); casting a spell with a slot, a use or charges (`casting.ts`,
  `CastButton.svelte`), and what the spells do and which of them the Actions tab lists
  (`spellcasting.ts`, with the cells both tabs share, `SpellHit.svelte` and `SpellRolls.svelte`); the search field over the spells and the items (`ListFilter.svelte`,
  `search.ts`), shown from 15 entries.
- `src/components/` — the header, stats and vitals, the side columns, the tabs, the roll card
  (`Outcome.svelte`), the entries' forms (`ItemForm.svelte`, `ActionForm.svelte`, `SpellForm.svelte`,
  `FeatureForm.svelte`), and the panels from the right: the rest (`Rest.svelte`) and a class's
  features picker (`ClassFeatures.svelte`), the form the header's pencil opens (`StatsForm.svelte`:
  ability scores, the AC, initiative and proficiency bonus overrides, initiative proficiency, Unarmored Defense, and the sheet's color and background, and in a browser its theme, `Appearance.svelte`), and the forms the side boxes' pencils open
  (`lib/BoxHeader.svelte`): saving throws and skills (`ChecksForm.svelte`), senses
  (`SensesForm.svelte`), proficiencies (`ProficienciesForm.svelte`), conditions
  (`ConditionsForm.svelte`), defenses (`DefensesForm.svelte`), all in `lib/Panel.svelte`;
  and how a number is worked out (`Breakdown.svelte`), opened by its name (`lib/BreakdownLabel.svelte`)
  from the parts `lib/breakdown.ts` lists.

## Data

Inputs write model paths (`data.hp.current`); displays read the view (`view.data.ac`), where
`views/transforms/character.json` derives the values and, in its SHEET block, adds what the sheet
can't render itself: Markdown, the items and spells with their library entries (`sheet.items`,
`sheet.spells`, before the card's sections replace them), the classes' hit dice. The app checks
every write against `schemas/character.json`.

dnd5e has shipped, so the schema describes the shape characters already had. The sheet only adds
optional keys (`inspiration`, `exhaustion`, `deathSaves`, `classes[].hitDiceSpent`,
`conditions`, `otherConditions`, the story fields, `sheetColor`, `sheetBackground`, `rollMode`, the situational Advantage lists); changing an existing key needs a migration in `migrations/`.

The character's own bonuses (the entity's `modifiers`:
`components/BonusForm.svelte`, with the targets its menu offers in `lib/bonuses.ts`), scores, the AC, initiative and proficiency bonus
overrides, Ignore Modifiers (`attributes.ignoreModifiers`), saving throws, skills, senses,
proficiencies, defenses, items, actions, spells, features and feats in either. The sheet applies some rules
itself (`lib/rules.ts`): the 2024 Exhaustion penalty on every d20 it rolls, the
dice a bonus adds to saves, checks and attacks (`testDice`: Bless),
death saves written from their roll, the critical range on weapon attacks, the carrying capacity
and the armor hints, an item's Recharge, how a granted spell may be cast (`castWith`, in
`casting.ts`). The styles are the system's, `styles/default.css`, and the sheet's own `styles/sheet.css`.
