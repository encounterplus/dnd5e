<script lang="ts">
  import type { Character } from './character'
  import { enums, type EnumName } from './enums'
  import { label as enumLabel, t } from './labels'

  // A list of keys of one of the system's sets (a weapon's properties) in an entry's form, as
  // checkboxes; none ticked removes the key. Stored values the set lacks are listed too. `granted`
  // is the view's list, the stored keys and what modifiers add (a species' languages): those added
  // are ticked and can't be unticked here, since they aren't stored.
  let { character, path, label, set, granted }: { character: Character, path: string, label: string, set: EnumName, granted?: string[] } = $props()

  const values = $derived.by<string[]>(() => {
    void $character
    return character.get(path) ?? []
  })
  const added = $derived((granted ?? []).filter((value) => !values.includes(value)))
  const choices = $derived([...enums[set], ...[...values, ...added].filter((value, index, all) => !enums[set].includes(value) && all.indexOf(value) === index)])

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
      {#if added.includes(key)}
        <label class="granted" title={t('Modifier.Granted')}><input type="checkbox" checked disabled> {enumLabel(set, key)}</label>
      {:else}
        <label><input type="checkbox" checked={values.includes(key)} onchange={(event) => toggle(key, event)}> {enumLabel(set, key)}</label>
      {/if}
    {/each}
  </div>
</div>
