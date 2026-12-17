import type { Character } from './character'

/**
 * Lets the user pick entries of an entity from the library and adds a copy of each to a list.
 * `keys` are the entry's data the copy keeps, as forms/character.json's `custom.map` names them.
 */
export async function addFromLibrary(character: Character, path: string, entity: string, keys: string[]) {
  const entries = await EP.pick({ entity, multiple: true })
  for (const entry of entries) {
    // one at a time: a refused copy reports through the store's error event, the others still go
    await character.embed(path, entry, keys).catch(() => {})
  }
}

/** What each copy keeps of its library entry: forms/character.json's maps, by entity. */
export const copyKeys = {
  // the item's definition comes from its reference (views/transforms/character.json)
  Item: ['container'],
  Spell: ['level'],
  Feat: ['descr']
}
