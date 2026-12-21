<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { dialogs } from '../lib/dialogs.svelte'
  import { t, tf } from '../lib/labels'
  import { levelXP } from '../lib/rules'
  import PencilIcon from '../lib/PencilIcon.svelte'
  import Reference from '../lib/Reference.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const model = $derived(snapshot.model)
  const data = $derived(model.data)
  const view = $derived(snapshot.view.data)
  const portrait = $derived(character.resolvePath(model.image || model.token))
  const species = $derived(data.species?.name ? data.species : data.race)
  const level = $derived(view.level ?? 1)
  const edit = $derived(tf('Common.EditName', { name: t('Character.StatsForm') }))

  /** The XP the next level needs; none at level 20. */
  const nextLevelXP = $derived(levelXP[level + 1] ?? null)
</script>

<!-- portrait, name and origin; level, experience, inspiration, Rest (its panel: components/Rest) and
     the pencil of the scores and overrides (components/StatsForm) at the right -->
<header class="sheet-title box">
  {#if portrait}<img class="portrait" alt={t('Character.Portrait')} src={portrait}>{/if}
  <hgroup>
    <h1 class="title">{model.name ?? ''}</h1>
    <p class="subtitle">
      {#if species?.name}<span><Reference entry={species} /></span>{/if}
      {#each data.classes ?? [] as entry}
        <span><Reference {entry} /> {entry.level ?? 1}{#if entry.subclass}&nbsp;({entry.subclass}){/if}</span>
      {/each}
      {#if data.background?.name}<span><Reference entry={data.background} /></span>{/if}
    </p>
  </hgroup>

  <div class="title-stats">
    <div class="level">
      <span class="value">{level}</span>
      <span class="label">{t('Common.Level')}</span>
    </div>
    <label class="xp">
      <span class="label">{t('Common.XP')}</span>
      <input type="number" min="0" placeholder="0" use:EP.field={{ store: character, path: 'data.xp.current' }}>
      {#if nextLevelXP}<small>/ {nextLevelXP}</small>{/if}
    </label>
    <button class="toggle inspiration" class:on={data.inspiration} aria-pressed={Boolean(data.inspiration)} title={t('Character.HeroicInspiration')}
      onclick={() => set(character, 'data.inspiration', !data.inspiration)}>
      {t('Character.Inspiration')}
    </button>
    <div class="rests">
      <button class="outline" onclick={() => (dialogs.open = 'rest')}>{t('Character.Rest')}</button>
    </div>
    <button class="edit" aria-haspopup="dialog" aria-label={edit} title={edit} onclick={() => (dialogs.open = 'stats')}><PencilIcon /></button>
  </div>
</header>
