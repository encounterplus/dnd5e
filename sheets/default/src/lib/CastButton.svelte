<script lang="ts">
  import { t, tf } from './labels'
  import type { CastOption } from './casting'

  // A spell's Cast: a plain button when there is one way to cast it (a cantrip, an at-will spell),
  // else the button with a native menu laid over it, unseen, as the Inventory's Move menu: a tap
  // opens the system's menu of slot levels, Pact Magic, free uses, charges. With nothing left, a
  // disabled button. The fieldset disables both for a read-only viewer.
  let { name, options, oncast }: { name: string, options: CastOption[], oncast: (option: CastOption) => void } = $props()

  const usable = $derived(options.filter((option) => !option.disabled))
  const title = $derived(usable.length ? tf('Character.CastName', { name }) : tf('Character.NothingToCast', { name }))

  function choose(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    const option = options.find(({ id }) => id === menu.value)
    menu.value = ''
    if (option) oncast(option)
  }
</script>

{#if options.length === 1 || !usable.length}
  <button class="outline small cast" disabled={!usable.length} {title} onclick={() => usable[0] && oncast(usable[0])}>{t('Character.Cast')}</button>
{:else}
  <span class="cast-menu" {title}>
    <button class="outline small cast" tabindex="-1" aria-hidden="true">{t('Character.Cast')}</button>
    <select aria-label={title} onchange={choose}>
      <option value="">{t('Character.Cast')}…</option>
      {#each options as option (option.id)}
        <option value={option.id} disabled={option.disabled}>{option.label}</option>
      {/each}
    </select>
  </span>
{/if}
