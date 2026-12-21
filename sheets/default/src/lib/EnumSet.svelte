<script lang="ts">
  import type { Character } from './character'
  import { enums, type EnumName } from './enums'
  import { label as enumLabel } from './labels'

  // A list of keys of one of the system's sets (a weapon's properties) in an entry's form, as
  // checkboxes; none ticked removes the key. Stored values the set lacks are listed too.
  let { character, path, label, set }: { character: Character, path: string, label: string, set: EnumName } = $props()

  const values = $derived.by<string[]>(() => {
    void $character
    return character.get(path) ?? []
  })
  const choices = $derived([...enums[set], ...values.filter((value) => !enums[set].includes(value))])

  function toggle(key: string, event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const next = box.checked ? [...values, key] : values.filter((value) => value !== key)
    const write = next.length ? character.set(path, next) : character.remove(path)
    // refused: the box goes back to what's stored
    write.catch(() => { box.checked = values.includes(key) })
  }
</script>

<div class="field wide" role="group" aria-label={label}>
  <span class="label">{label}</span>
  <div class="field-set">
    {#each choices as key (key)}
      <label><input type="checkbox" checked={values.includes(key)} onchange={(event) => toggle(key, event)}> {enumLabel(set, key)}</label>
    {/each}
  </div>
</div>
