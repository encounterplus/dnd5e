<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { dialogs } from '../lib/dialogs.svelte'
  import { t, tf } from '../lib/labels'
  import { addClassFeature, featuresFor, removeClassFeature, sameFeature, type LibraryFeature } from '../lib/library'
  import Panel from '../lib/Panel.svelte'

  // A class's features picker (the panel Features opens on a class's heading), as the form's: the
  // features its library entry and its subclass offer, by level, each ticked when the class copy
  // has it; ticking adds a copy (its actions and options with it), unticking takes it off.
  // Features the copy has that the library doesn't offer (homebrew, an earlier subclass's) are
  // listed after them, to take off. Nothing is added or taken off on its own: the player picks,
  // at any level.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const classIndex = $derived(dialogs.classIndex)
  const entry = $derived<any>(snapshot.model.data.classes?.[classIndex] ?? {})

  let library = $state<LibraryFeature[] | null>(null)
  let busy = $state(false)

  // the class and subclass it names, while the panel is open: loaded again only when one of them
  // changes (a key, so a feature added or taken off doesn't load them again)
  const source = $derived(dialogs.open === 'features' ? JSON.stringify([entry.name ?? '', entry.reference ?? '', entry.subclass ?? '']) : '')
  $effect(() => {
    if (!source) return
    const [name, reference, subclass] = JSON.parse(source)
    library = null
    featuresFor({ name, reference, subclass }).then((features) => { library = features })
  })

  const stored = $derived<any[]>(entry.features ?? [])
  const classLevel = $derived(Number(entry.level) || 1)

  /** The library's features by level, the class's before its subclass's at each. */
  const byLevel = $derived.by(() => {
    const levels = new Map<number, LibraryFeature[]>()
    for (const item of library ?? []) {
      const level = Number(item.feature.level) || 1
      levels.set(level, [...(levels.get(level) ?? []), item])
    }
    return [...levels.entries()].sort(([a], [b]) => a - b)
  })

  /** What the copy has that the library doesn't offer. */
  const others = $derived(stored.filter((feature) => !(library ?? []).some((item) => sameFeature(item.feature, feature))))

  const has = (feature: any) => stored.some((each) => sameFeature(each, feature))

  async function toggle(item: LibraryFeature, event: Event) {
    const checked = (event.currentTarget as HTMLInputElement).checked
    busy = true
    try {
      if (checked) await addClassFeature(character, classIndex, item)
      else await removeClassFeature(character, classIndex, item.feature)
    } finally {
      busy = false
    }
  }

  const title = $derived(`${tf('Character.FeaturesOf', { name: entry.name ?? '' })}${entry.subclass ? ` (${entry.subclass})` : ''}`)
</script>

<Panel name="features" {title}>
  <fieldset class="feature-picks" disabled={busy || locked}>
    {#if library === null}
      <p class="empty">{t('Character.LoadingFeatures')}</p>
    {:else if !library.length && !others.length}
      <p class="empty">{t('Character.NoLibraryFeatures')}</p>
    {/if}
    {#each byLevel as [level, items] (level)}
      <div class="feature-level" class:later={level > classLevel}>
        <span class="label">{tf('Character.LevelN', { level })}</span>
        {#each items as { feature, subclass }}
          <label>
            <input type="checkbox" checked={has(feature)} onchange={(event) => toggle({ feature, subclass }, event)}>
            <span>{feature.name}{#if subclass}<small>{subclass}</small>{/if}</span>
          </label>
        {/each}
      </div>
    {/each}
    {#if library !== null && others.length}
      <div class="feature-level">
        <span class="label">{t('Character.OtherFeatures')}</span>
        {#each others as feature}
          <label>
            <input type="checkbox" checked onchange={(event) => toggle({ feature }, event)}>
            <span>{feature.name ?? ''}<small>{tf('Character.LevelN', { level: feature.level ?? 1 })}</small></span>
          </label>
        {/each}
      </div>
    {/if}
  </fieldset>
</Panel>
