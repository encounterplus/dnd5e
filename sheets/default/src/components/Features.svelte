<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { t, tf } from '../lib/labels'
  import { addFromLibrary, copyKeys } from '../lib/library'
  import Markdown from '../lib/Markdown.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  const species = $derived(view.species?.name ? view.species : view.race)

  /**
   * Each class with the features it has reached. The transform renders every class's features in
   * one list, class by class (sheet.classFeatures), so each class takes as many as it stores.
   */
  const classes = $derived.by(() => {
    const rendered = sheetList(snapshot, 'classFeatures')
    let start = 0
    return (data.classes ?? []).map((entry) => {
      const stored = entry.features ?? []
      const features = stored.map((feature, index) => ({ ...feature, textHTML: rendered[start + index]?.name === feature.name ? rendered[start + index].textHTML : undefined }))
      start += stored.length
      return { entry, features: features.filter((feature) => (feature.level ?? 1) <= (entry.level ?? 1)) }
    })
  })
</script>

<!-- a feature: its name, opened for its text -->
{#snippet feature(name: string | undefined, html: string | undefined, detail?: string)}
  <details class="feature">
    <summary><strong>{name ?? ''}</strong>{#if detail}<small>{detail}</small>{/if}</summary>
    <Markdown {html} />
  </details>
{/snippet}

{#each classes as { entry, features }}
  <section class="box">
    <h3><Reference {entry} />{#if entry.subclass}&nbsp;({entry.subclass}){/if}</h3>
    {#each features as item}
      {@render feature(item.name, item.textHTML ?? item.text, tf('Character.LevelN', { level: item.level ?? 1 }))}
    {:else}
      <p class="empty">{t('Character.NoFeatures')}</p>
    {/each}
  </section>
{/each}

{#if species?.name}
  <section class="box">
    <h3><Reference entry={species} /></h3>
    {#each species.traits ?? [] as item}
      {@render feature(item.name, item.textHTML ?? item.text)}
    {:else}
      <p class="empty">{t('Character.NoFeatures')}</p>
    {/each}
  </section>
{/if}

{#if view.background?.name}
  <section class="box">
    <h3><Reference entry={view.background} /></h3>
    {#each view.background.entries ?? [] as item}
      {@render feature(item.name, item.textHTML ?? item.text)}
    {/each}
    {#if !view.background.entries?.length}<Markdown html={view.backgroundHTML} />{/if}
  </section>
{/if}

<section class="box">
  <div class="box-header">
    <h3>{t('Character.Feats')}</h3>
    <button class="outline small" onclick={() => addFromLibrary(character, 'data.feats', 'Feat', copyKeys.Feat)}>{t('Character.AddFeat')}</button>
  </div>
  {#each view.feats ?? [] as feat, index}
    <div class="feat-row">
      <details class="feature">
        <summary><strong><Reference entry={feat} /></strong></summary>
        <Markdown html={feat.descrHTML} />
      </details>
      <RemoveButton name={feat.name} onremove={() => character.remove(`data.feats[${index}]`)} />
    </div>
  {:else}
    <p class="empty">{t('Character.NoFeats')}</p>
  {/each}
</section>
