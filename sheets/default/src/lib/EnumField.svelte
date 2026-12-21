<script lang="ts">
  import type { Character } from './character'
  import { enums, type EnumName } from './enums'
  import { label as enumLabel } from './labels'

  // A labelled menu of one of the system's sets (types.json) in an entry's form; none removes the
  // key. A stored value the set lacks (homebrew's) is listed too, so the menu shows what's stored.
  // `none` names having none, as a choice of its own at the end; `blank` is what the empty first
  // choice says (what stands when nothing is stored); `names` is another set of labels for the keys
  // (AbilityAbbr); `write` stores the choice when it's more than
  // the one key.
  let { character, path, label, set, none, blank = '—', names = set, write = store }: {
    character: Character, path: string, label: string, set: EnumName, none?: string, blank?: string, names?: string, write?: (value: string) => Promise<void>
  } = $props()

  const value = $derived.by(() => {
    void $character
    return String(character.get(path) ?? '')
  })
  const choices = $derived(value && !enums[set].includes(value) ? [...enums[set], value] : enums[set])

  function store(value: string) {
    return value ? character.set(path, value) : character.remove(path)
  }

  function onchange(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    // refused: the menu goes back to what's stored
    write(menu.value).catch(() => { menu.value = value })
  }
</script>

<label class="field">
  <span class="label">{label}</span>
  <select {value} {onchange}>
    {#if !none}<option value="">{blank}</option>{/if}
    {#each choices as key (key)}
      <option value={key}>{enumLabel(names, key)}</option>
    {/each}
    {#if none}<option value="">{none}</option>{/if}
  </select>
</label>
