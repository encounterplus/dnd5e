// What the search field over the spells and the items finds (lib/ListFilter).

/** How many entries a list needs before it gets a search field: a shorter one is read at a glance. */
export const searchableFrom = 15

/** A text as it's compared: case and accents don't count (Électricité is found by "elec"). */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether a name has every word of the search, in any order and anywhere in it. */
export function matches(name: string | undefined, search: string) {
  const own = plain(name ?? '')
  return plain(search).split(/\s+/).every((word) => own.includes(word))
}
