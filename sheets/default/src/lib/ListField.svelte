<script lang="ts">
  import type { Character } from './character'

  // A labelled field of a list of free texts (the tool proficiencies), written with commas between
  // them, or with `lines` one on each line (the situational Advantages, which can have commas);
  // none removes the key.
  let { character, path, label, placeholder, lines = false }: {
    character: Character, path: string, label: string, placeholder?: string, lines?: boolean
  } = $props()

  const separator = $derived(lines ? '\n' : ', ')

  const text = $derived.by(() => {
    void $character
    return ((character.get(path) ?? []) as string[]).join(separator)
  })

  function onchange(event: Event) {
    const input = event.currentTarget as HTMLInputElement | HTMLTextAreaElement
    const values = [...new Set(input.value.split(lines ? '\n' : ',').map((value) => value.trim()).filter(Boolean))]
    // shows what's stored: tidied, and as it was when the list hasn't changed or is refused
    const tidy = values.join(separator)
    input.value = tidy
    if (tidy === text) return
    const write = values.length ? character.set(path, values) : character.remove(path)
    write.catch(() => { input.value = text })
  }
</script>

<label class="field wide">
  <span class="label">{label}</span>
  {#if lines}
    <textarea rows={Math.max(2, text.split('\n').length)} {placeholder} value={text} {onchange}></textarea>
  {:else}
    <input type="text" {placeholder} value={text} {onchange}>
  {/if}
</label>
