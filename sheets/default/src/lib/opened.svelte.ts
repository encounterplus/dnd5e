import { SvelteSet } from 'svelte/reactivity'

/**
 * Which rows of a table are open to show their details, by key (an item's or spell's path), and
 * the cell click that opens one: anywhere in it but its links, controls and arrow.
 */
export function openedRows() {
  const opened = new SvelteSet<string>()
  const toggle = (key: string) => (opened.has(key) ? opened.delete(key) : opened.add(key))
  return {
    has: (key: string) => opened.has(key),
    toggle,
    fromClick(event: MouseEvent, key: string) {
      if (!(event.target as Element).closest('a, button, input, select, .expand')) toggle(key)
    }
  }
}
