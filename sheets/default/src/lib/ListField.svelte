<script lang="ts">
  import type { Character } from './character'

  // A labelled field of a list of free texts (the tool proficiencies), written with commas between
  // them; none removes the key.
  let { character, path, label, placeholder }: { character: Character, path: string, label: string, placeholder?: string } = $props()

  const text = $derived.by(() => {
    void $character
    return ((character.get(path) ?? []) as string[]).join(', ')
  })

  function onchange(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const values = [...new Set(input.value.split(',').map((value) => value.trim()).filter(Boolean))]
    // shows what's stored: tidied, and as it was when the list hasn't changed or is refused
    const tidy = values.join(', ')
    input.value = tidy
    if (tidy === text) return
    const write = values.length ? character.set(path, values) : character.remove(path)
    write.catch(() => { input.value = text })
  }
</script>

<label class="field wide">
  <span class="label">{label}</span>
  <input type="text" {placeholder} value={text} {onchange}>
</label>
