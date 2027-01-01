![D&D 5E Game System Encounter+](images/dnd5e-banner-unofficial.jpg)

# D&D 5E game system for Encounter+

The fifth edition game system for Encounter+. It supports both the 2014 ruleset (5e) and the 2024 ruleset (5.5e). The System Reference Document 5.2.1 content is a separate module, [D&D 5E SRD](https://github.com/encounterplus/dnd5e-srd).

## Features

- **Entity types:** characters, monsters, NPCs, vehicles, spells, items, feats, backgrounds, species (and the older races), classes, subclasses, rules and tables.
- **Two rulesets:** choose the default ruleset in the system settings. Each entry records the ruleset it was written for, and monsters show the stat block of their ruleset: the 2014 parchment one or the 2024 one.
- **SRD 5.2.1 content** in the [dnd5e-srd](https://github.com/encounterplus/dnd5e-srd) module: 334 monsters, 339 spells, 1,303 items, 12 classes with 12 subclasses, 9 species, 4 backgrounds, 17 feats, 94 rules entries, 47 tables and 12 example characters.
- **Combat tracker:** hit point bars, AC, passive scores and challenge rating shown on each combatant, with automatic initiative rolls for hostile and neutral combatants.
- **Languages:** English, French and Swedish.

## Installation

Requires Encounter+ 5.3.2 or later. Install the system from within Encounter+ using the manifest URL:

```
https://github.com/encounterplus/dnd5e/releases/latest/download/manifest.json
```

Alternatively, download `dnd5e.system` from the [latest release](https://github.com/encounterplus/dnd5e/releases/latest) and open it with Encounter+.

## Layout

| Path | Contents |
| --- | --- |
| `system.json` | System metadata shown in Encounter+ (name, author, banner, version) |
| `manifest.json` | Install manifest: id, version, download URL, minimum app version |
| `entities.json`, `types.json`, `collections.json`, `filters.json` | Data model: entity definitions, value labels, enumerations and list filters |
| `config.json` | System configuration: how each entity type appears in lists and in the combat tracker |
| `schemas/` | Model schemas: the data each entity type stores, checked on every save (`partials/common.json` holds the shared types) |
| `forms/` | Editor forms, including the system settings (`settings.json`) |
| `views/` | Entity views in HTML (`<type>.html`), their partials, and value transforms. Characters open as a GM card (`character.html`); the older native character view (`character.json`) is still there |
| `styles/` | Stylesheets of the HTML views: Pico, `default.css` and the character sheet's `sheet.css` |
| `themes/`, `fonts/`, `images/`, `icons/` | Presentation assets: the native theme (forms and the character view), fonts, stat block images, icons |
| `lang/` | Localization strings (`en.json`, `fr.json`, `sv.json`) |
| `migrations/` | Data migrations between versions |
| `scripts/` | Build, release and localization scripts |

For an overview of the data model and the character sheet, see [docs/model-schema.md](docs/model-schema.md) and [docs/character-sheet.md](docs/character-sheet.md).

`rules/` (the SRD converted to Markdown, used as a reference while editing) and `cache/` (written by the app) are local only and not committed.

## Styling the character sheet

The pencil in the sheet's header opens a form whose last section, Appearance, gives the character a color of its own in place of its class's, and a background: its portrait, or a picture by its address. The sheet's color covers part of it, unless Background Tint is off. In a browser it also has the theme, for that browser only; in the app the theme is the one in the system settings.

For more, add a `styles/custom.css` to the module or campaign the character is in. It loads after the sheet's own styles, for every character there. To style one character, use its id, the `id=` in the address of its sheet:

```css
/* every character in this campaign */
:root.character-sheet {
  --class-hue: 200;                 /* 0-359 */
  --class-chroma: 0.8;              /* 0 is grey, 1 the usual strength */
  --page-background-opacity: 0.5;   /* how much of the picture shows, 0.4 unless set */
}

/* a picture behind one character's sheet: images/forest.jpg in the campaign's folder */
:root[data-entity-id="CHARACTER-ID"] #character.sheet::before {
  background-image: url("../images/forest.jpg");
}
```

A color or picture set here wins over the one set on the sheet. These names stay as they are; other parts of the sheet's styles may change with any update.

## Localization

`en.json` is the reference language. To list the localization keys the system uses that are missing from it:

```bash
./scripts/extract-strings.py
```

To add a language, copy `lang/en.json` to a new file named after the language code and translate the values.

## Building

`scripts/build.sh` packs the working tree, uncommitted changes included, into a `.system` archive. It leaves out the paths that `.gitattributes` marks `export-ignore`, as the release workflow does:

```bash
./scripts/build.sh dnd5e.system
```

## Releasing

Version numbers live in both `manifest.json` and `system.json`, and the `download` URL in `manifest.json` must point at the tag being released. `scripts/bump-version.sh` keeps all three in sync:

```bash
./scripts/bump-version.sh 0.9.17            # edit files only
./scripts/bump-version.sh 0.9.17 --commit   # + git commit
./scripts/bump-version.sh 0.9.17 --tag      # + git commit + annotated tag
git push origin main && git push origin 0.9.17
```

Pushing a `major.minor.patch` tag triggers the [Release workflow](.github/workflows/release.yml). It checks that the versions match the tag, packs the repository as `dnd5e.system`, and publishes it with `manifest.json` as a GitHub release. To rebuild an existing tag, run the workflow manually (*workflow_dispatch*).

If the check fails, run `./scripts/bump-version.sh <tag>`, commit the fix, and tag again.

### Beta releases

A `major.minor.patch-beta.number` tag goes through the same workflow, but is published as a GitHub pre-release:

```bash
./scripts/bump-version.sh 1.0.0-beta.1 --tag
git push origin HEAD && git push origin 1.0.0-beta.1
```

Keep the dot before the number: the app wouldn't offer 1.0.0 to testers on `1.0.0-beta1`.

Pre-releases are never the latest release, so the app doesn't offer them as an update and the package repository doesn't list them. Testers install each beta with the manifest URL of its tag:

```
https://github.com/encounterplus/dnd5e/releases/download/1.0.0-beta.1/manifest.json
```

The app offers them the final version once it's released, but not the next beta, so share a new link for each one.

Don't change a migration once a beta with it is out, since characters it already migrated won't run it again. Add one named after the next beta instead, such as `migrations/1.0.0-beta.2.js`.

## Credits and license

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

Fonts in `fonts/`:

- Noto Sans by the Noto Project Authors, licensed under the SIL Open Font License 1.1 (`fonts/NotoSans-OFL.txt`).
- Mr Eaves Small Caps (Remake) by Solbera, Ryrok and Ners, from [solbera-dnd-fonts](https://github.com/jonathonf/solbera-dnd-fonts), licensed under the Creative Commons Attribution-ShareAlike 4.0 International License (`fonts/MrEavesSmallCaps-LICENSE.txt`).
- EB Garamond by the EB Garamond Project Authors, licensed under the SIL Open Font License 1.1 (`fonts/EBGaramond-OFL.txt`).
