<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { t, tf } from '../lib/labels'
  import { levelXP, longRest, shortRest } from '../lib/rules'
  import Reference from '../lib/Reference.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const model = $derived(snapshot.model)
  const data = $derived(model.data)
  const view = $derived(snapshot.view.data)
  const portrait = $derived(character.resolvePath(model.image || model.token))
  const species = $derived(data.species?.name ? data.species : data.race)
  const level = $derived(view.level ?? 1)

  /** The XP the next level needs; none at level 20. */
  const nextLevelXP = $derived(levelXP[level + 1] ?? null)

  async function rest(kind: 'short' | 'long') {
    const question = t(kind === 'short' ? 'Character.ShortRestConfirm' : 'Character.LongRestConfirm')
    if (await EP.confirm(question, { action: t(kind === 'short' ? 'Character.ShortRest' : 'Character.LongRest') })) {
      change(character, kind === 'short' ? shortRest : longRest)
    }
  }
</script>

<!-- portrait, name and origin; level, experience, inspiration and the rests at the right -->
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
    <div class="rests" role="group" aria-label={t('Character.Rest')}>
      <button class="outline" title={tf('Character.TakeRest', { rest: t('Character.ShortRest') })} onclick={() => rest('short')}>{t('Character.ShortRest')}</button>
      <button class="outline" title={tf('Character.TakeRest', { rest: t('Character.LongRest') })} onclick={() => rest('long')}>{t('Character.LongRest')}</button>
    </div>
  </div>
</header>
