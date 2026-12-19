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
