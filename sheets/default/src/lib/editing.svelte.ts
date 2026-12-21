// Which entry's form is open in the sheet (an item's, an action's…): one at a time, by the path it's
// stored at. Fields write as they're left, so closing a form or opening another loses nothing.

import { character } from './character'

/**
 * `key` is the row's key while the form is open, for an entry reached by a place in a list (`[3]`):
 * one stored before its list had ids gets one on its first edit, and so does the feature an action
 * is in, which changes the path under the open form. The row, its form and the field being typed in
 * stay, since the key does.
 */
interface Edited { path: string, key?: string }

const state = $state<{ edited: Edited | null }>({ edited: null })

/**
 * A path with the ids its entries have by now in place of their places in the lists, as lib/character
 * `entryPaths` and the transform write it; null once there's nothing at it.
 */
function currentPath(path: string): string | null {
  let current = ''
  for (const [step] of path.matchAll(/[^.[\]]+|\[[^\]]+\]/g)) {
    if (!step.startsWith('[')) {
      current += current ? `.${step}` : step
      continue
    }
    const list = character?.get(current)
    const entry = character?.get(current + step)
    if (!Array.isArray(list) || !entry) return null
    // an id an entry before it has too is no address: it stays by its place
    const place = /^\[\d+\]$/.test(step)
    current += place && entry.id && list.findIndex((each) => each?.id === entry.id) === Number(step.slice(1, -1)) ? `[${entry.id}]` : step
  }
  return character?.get(current) ? current : null
}

/** Opens the form of the entry stored at `path`, closing any other. */
export function edit(path: string) {
  const current = currentPath(path) ?? path
  state.edited = { path: current, key: /\[\d+\]/.test(current) ? `edited ${current}` : undefined }
}

export function stopEditing() {
  state.edited = null
}

/**
 * Whether the form of the entry stored at `path` is open. Either path can be behind: an action's
 * comes from the transform, so it has its feature's place until the app answers with the new view.
 */
export function isEditing(path: string | undefined) {
  if (!path || !state.edited) return false
  return state.edited.path === path || (currentPath(state.edited.path) ?? state.edited.path) === (currentPath(path) ?? path)
}

/** A row's key in its list: its path, but for an entry whose form is open and whose path can change. */
export function rowKey(path: string) {
  return isEditing(path) ? state.edited?.key ?? path : path
}

/**
 * Keeps the open form on its entry as the character changes: takes the ids that were given, and
 * closes the form once the entry is gone. App.svelte calls it with every snapshot.
 */
export function followEdited() {
  const edited = state.edited
  if (!edited) return
  const path = currentPath(edited.path)
  if (!path) state.edited = null
  else if (path !== edited.path) state.edited = { ...edited, path }
}
