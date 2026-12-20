import type { CharacterData } from '../../../../cache/schemas/character'

/** The character's store, typed by the model schema's export (`cache/schemas/character.d.ts`). */
export type Character = EPEntityStore<CharacterData>

/** A snapshot of the character. */
export type CharacterSnapshot = EPSnapshot<CharacterData>

/** The character the sheet's address names (`?id=`), or `null` when it names none. */
export const character = EP.entity as Character | null

/**
 * A list the transform's SHEET block adds to the view (views/transforms/character.json):
 * `items`, `spells`, `classes`, `classFeatures`, `traitOptions`, `featOptions`, `classFeatureOptions`, in stored order. Empty when the character has
 * none (the transform then leaves an object, not a list).
 */
export function sheetList(snapshot: CharacterSnapshot, key: 'items' | 'spells' | 'classes' | 'classFeatures' | 'traitOptions' | 'featOptions' | 'classFeatureOptions'): any[] {
  const list = (snapshot.view.sheet as Record<string, unknown> | undefined)?.[key]
  return Array.isArray(list) ? list : []
}

/**
 * The character's own spells as the sheet shows them, in stored order: the stored copy (the
 * model, which the sheet writes) over the transform's (sheet.spells: the description as HTML),
 * with the uses its formula gives (`limitedUse.maxUsesFormula`, worked out by the transform) and
 * the path it's stored at.
 */
export function ownSpells(snapshot: CharacterSnapshot): { spell: any, index: number, path: string }[] {
  const resolved = sheetList(snapshot, 'spells')
  return (snapshot.model.data.spells ?? []).map((stored: any, index) => {
    const spell = { ...(resolved[index] ?? {}), ...stored }
    const worked = Number(resolved[index]?.limitedUse?.maxUses)
    if (stored.limitedUse && worked) spell.limitedUse = { ...stored.limitedUse, maxUses: worked }
    return { spell, index, path: `data.spells[${index}]` }
  })
}
