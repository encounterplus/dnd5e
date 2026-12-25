// The app finds an entry of a list with ids by its id only, never by its place. An entry stored
// before its list had ids (lib/character `entryPaths` gives its place) can't be written to until it
// has one, so the write that needs it gives it one.

import type { Character } from './character'

/**
 * An entry reached by its place in one of the lists with ids (schemas/character.json `ids`, `tree`):
 * the lists of entries, and the modifiers of an entry that has its id, of its options (which have
 * none) and of the species.
 */
const entries = String.raw`(?:items|feats|species\.traits|classes\[\d+\]\.features)`
const owner = String.raw`(?:species|${entries}\[(?!\d+\])[^\]]+\](?:\.options\[\d+\])?)`
const byPlace = new RegExp(String.raw`^(data\.(?:${owner}\.modifiers|${entries}|spells|actions))\[(\d+)\]`)

type Entry = { id?: string }

/** An id as the app makes them, starting with a letter so that it never reads as a place. */
function newId() {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'
  const random = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(random, (value, index) => letters[value % (index ? 64 : 52)]).join('')
}

/** The entries, each with an id of its own: one without, or with an id an entry before it has, gets a new one. */
function withIds(entries: Entry[]): Entry[] {
  const taken = new Set<string>()
  return entries.map((entry) => {
    const id = entry.id && !taken.has(entry.id) ? entry.id : newId()
    taken.add(id)
    return entry.id === id ? entry : { ...entry, id }
  })
}

/**
 * A value to be stored, with its uses as text (`limitedUse.maxUses`, a number or a formula). Entries
 * written before 0.9.18 have a number, which the app refuses in a text field: a module's that
 * hasn't been through the migration, copied here, or a list that is written whole for its ids.
 */
function withTextUses(value: any): any {
  if (Array.isArray(value)) return value.map(withTextUses)
  if (!value || typeof value !== 'object') return value
  const copy = Object.fromEntries(Object.entries(value).map(([key, each]) => [key, withTextUses(each)]))
  if (typeof copy.limitedUse?.maxUses === 'number') copy.limitedUse.maxUses = String(copy.limitedUse.maxUses)
  return copy
}

/**
 * Makes the store's writes reach entries without an id: before a batch that names one by its place,
 * its list is given the ids it lacks, unless the list has changed meanwhile, and the batch then names
 * it by its id. The ids go in a batch of their own: the SDK guards a place further down the path (a
 * feature's `actions[0]`) by what is stored when the batch is sent, so the ids have to be stored by
 * then, and it sends a batch once the one before it is answered. Every write goes through `apply`:
 * `set`, `remove`, `update` and EP.field too.
 */
export function addressById(store: Character) {
  const apply = store.apply.bind(store)
  store.apply = (ops) => {
    const lists = new Map<string, Entry[]>()
    const giving: EPOp[] = []
    const addressed = ops.map((given) => {
      const op = given.op === 'set' || given.op === 'insert' ? { ...given, value: withTextUses(given.value) } : given
      const [start, path, place] = byPlace.exec(op.path) ?? []
      if (!start) return op
      if (!lists.has(path)) {
        const stored = store.get(path) as Entry[] | undefined
        if (!Array.isArray(stored)) return op
        const entries = withIds(stored)
        lists.set(path, entries)
        if (entries.some((entry, index) => entry !== stored[index])) {
          giving.push({ op: 'test', path, value: stored }, { op: 'set', path, value: withTextUses(entries) })
        }
      }
      const id = lists.get(path)?.[Number(place)]?.id
      return id ? { ...op, path: `${path}[${id}]${op.path.slice(start.length)}` } : op
    })
    // a refusal shows in the status line (the store's error event), and the change is then refused too
    if (giving.length) apply(giving).catch(() => {})
    return apply(addressed)
  }
}
