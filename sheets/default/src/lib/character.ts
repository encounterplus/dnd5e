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
 * Where each entry of a list is stored, for writes and as its row's key: by its id, else by its
 * place (one stored before its list had ids, until it's next edited: lib/ids gives it one then). An id another entry before
 * it already has is no address, so the place stands in for that too.
 */
export function entryPaths(list: string, entries: readonly { id?: string }[] | undefined): string[] {
  const taken = new Set<string>()
  return (entries ?? []).map(({ id }, index) => {
    if (!id || taken.has(id)) return `${list}[${index}]`
    taken.add(id)
    return `${list}[${id}]`
  })
}

/**
 * What the transform rendered for a stored entry (its texts as HTML), in a list in stored order:
 * by id, since a change the app hasn't answered yet can have moved the entries; one without an id
 * by its place, when the name there is still its own.
 */
export function renderedOf(rendered: any[], entry: { id?: string, name?: string }, place: number): any {
  const there = rendered[place]
  if (entry.id) return there?.id === entry.id ? there : rendered.find((each) => each?.id === entry.id)
  return there && !there.id && there.name === entry.name ? there : undefined
}

/**
 * The character's own spells as the sheet shows them, in stored order: the stored copy (the
 * model, which the sheet writes) over the transform's (sheet.spells: the description as HTML),
 * with the uses its formula gives (`limitedUse.maxUses`, a number or a formula, worked out by the transform) and
 * the path it's stored at.
 */
export function ownSpells(snapshot: CharacterSnapshot): { spell: any, index: number, path: string }[] {
  const resolved = sheetList(snapshot, 'spells')
  const stored: any[] = snapshot.model.data.spells ?? []
  const paths = entryPaths('data.spells', stored)
  return stored.map((entry, index) => {
    const rendered = renderedOf(resolved, entry, index)
    const spell = { ...rendered, ...entry }
    const worked = Number(rendered?.limitedUse?.maxUses) || undefined
    if (entry.limitedUse) spell.limitedUse = { ...entry.limitedUse, maxUses: worked }
    return { spell, index, path: paths[index] }
  })
}
