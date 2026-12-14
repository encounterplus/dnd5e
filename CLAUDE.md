# CLAUDE.md

Design decisions for the D&D 5E system (`dnd5e`). General system guidance is in [../CLAUDE.md](../CLAUDE.md).

dnd5e has shipped: a change to the shape of stored data needs a migration in `migrations/`.

## Views

Every entity type renders as HTML (`config.json`: `Default.view.renderer: "html"`). Character renders as a GM card, `views/character.html`: laid out as the 2024 character sheet: a header band (portrait, species and classes, background, level), the defense row (Armor Class shield, hit points, initiative, speed, size, proficiency bonus, passive Perception), the six ability boxes with their saving throw and skills, then actions, spellcasting, features and equipment. The hit points are bound live through the SDK. Section 10 of `default.css` holds its pieces (`.defenses`, `.shield`, `.box`, `.ability-box`, `.mark`) so the character sheet can reuse them and look the same. Its native view (`views/character.json` and the `character-*.json` partials) stays on disk for now; switching `Character.view.renderer` back to `native` brings it back.

**The look is the native views'.** `styles/default.css` reproduces `themes/default.json` value for value, because those views follow the stat blocks in the books closely. Only the structure follows Daggerheart (`base.html`, `footer.html`, the sections of `default.css`). Native sizes are points on a 14 pt body, so size n is n / 14 rem. The page keeps its light paper look in the dark appearance too, as the native views did.

**Monsters have two stat blocks**, picked in `views/monster.html` by `attributes.ruleset`: `5.5e` gets `partials/monster-stats-2024.html` (the native "clean" stat block: near white, double grey border, the MOD/SAVE ability table), anything else, missing included, gets `partials/monster-stats-2014.html` (the parchment stat block with gold bars and tapered rules). The 2024 ability table is three groups wide and two columns in a narrow panel; one template covers both widths, with `@container` rules in place of the native `-compact` views.

**Text partials** (`views/partials/*.md`) are shared with the forms where both need the same phrasing: `activation.md`, `movement.md`, `senses.md`, `spell-range.md` and `spell-duration.md` also render form summary rows. Check the forms after changing them.

**Template gotchas found here:**
- `localize` evaluates `@name` as a number ("per 0 level"). Fill it in with `split` instead: `{% for part in 'Class.PerClassLevel'|l|split:"@name" %}{{part}}{% if not forloop.last %}{{name}}{% endif %}{% endfor %}`.
- Vehicle stations store a `count`. In a loop, `station.count` is the number of keys, so the station headings are partials (`vehicle-control.md` and the others) included with the station as their context, where `{{count}}` is the stored value.

## Schemas

`schemas/<label>.json` declares what each type stores, with shared types in `schemas/partials/common.json`. NPC and Race use the Monster and Species schemas through `extends`. Rule and Table store no `data` and have no schema; Character's comes with its sheet.

Vehicles have a known mismatch, left for later: the form writes `data.dt` and `data.mt`, the view reads `data.damageThreshold` and `data.mishapThreshold`. The schema declares both pairs until it's fixed.
