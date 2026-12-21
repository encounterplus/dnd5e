<script lang="ts">
  import type { Character } from './character'

  // A labelled field of an entry's form: text, a number, a switch, or a long text (Markdown).
  // It writes the path when it's left, and an emptied one removes the key (EP.field). A switch that
  // is on when nothing is stored (`on`) stores only its false.
  let { character, path, label, type = 'text', placeholder, unit, min, max, step, on = false }: {
    character: Character, path: string, label: string, type?: 'text' | 'number' | 'switch' | 'markdown'
    placeholder?: string, unit?: string, min?: number, max?: number, step?: number | 'any', on?: boolean
  } = $props()

  const stored = $derived.by(() => {
    void $character
    return character.get(path)
  })

  function toggle(event: Event) {
    const box = event.currentTarget as HTMLInputElement
    const write = box.checked ? character.remove(path) : character.set(path, false)
    write.catch(() => { box.checked = stored !== false })
  }
</script>

{#if type === 'switch'}
  <label class="field switch">
    {#if on}
      <input type="checkbox" checked={stored !== false} onchange={toggle}>
    {:else}
      <input type="checkbox" use:EP.field={{ store: character, path }}>
    {/if}
    <span>{label}</span>
  </label>
{:else if type === 'markdown'}
  <label class="field wide">
    <span class="label">{label}</span>
    <textarea rows="5" {placeholder} use:EP.field={{ store: character, path }}></textarea>
  </label>
{:else}
  <label class="field">
    <span class="label">{label}{#if unit}{' '}({unit}){/if}</span>
    {#if type === 'number'}
      <input type="number" {min} {max} {step} {placeholder} use:EP.field={{ store: character, path }}>
    {:else}
      <input type="text" {placeholder} use:EP.field={{ store: character, path }}>
    {/if}
  </label>
{/if}
