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
  /** How far the XP are from this level's to the next one's, in percent; full at level 20. A
      character leveled without them (milestones) has fewer than its level's: then of the next one's. */
  const progress = $derived.by(() => {
    if (!nextLevelXP) return 100
    const current = data.xp?.current ?? 0
    const from = current < levelXP[level] ? 0 : levelXP[level]
    return Math.min(100, Math.max(0, (current - from) / (nextLevelXP - from) * 100))
  })
</script>

<!-- a band across the page, the abilities over its lower edge: portrait, name and origin;
     inspiration, Rest (its panel: components/Rest) and the pencil of the scores and overrides
     (components/StatsForm) at the right, the level and experience under them -->
<header class="sheet-title">
  {#if portrait}<div class="portrait"><img alt={t('Character.Portrait')} src={portrait}></div>{/if}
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

  <!-- icons alone, their names in the tooltips and for screen readers: Lucide's (ISC) crown,
       filled while the character has Heroic Inspiration, and tent -->
  <div class="title-actions">
    <button class="inspiration" class:on={data.inspiration} aria-pressed={Boolean(data.inspiration)} aria-label={t('Character.HeroicInspiration')} title={t('Character.HeroicInspiration')}
      onclick={() => set(character, 'data.inspiration', !data.inspiration)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path class="crown" d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
        <path d="M5 21h14" />
      </svg>
    </button>
    <button aria-haspopup="dialog" aria-label={t('Character.Rest')} title={t('Character.Rest')} onclick={() => (dialogs.open = 'rest')}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 21 14 3" /><path d="M20.5 21 10 3" /><path d="M15.5 21 12 15l-3.5 6" /><path d="M2 21h20" /></svg>
    </button>
    <button aria-haspopup="dialog" aria-label={edit} title={edit} onclick={() => (dialogs.open = 'stats')}><PencilIcon /></button>
  </div>

  <div class="experience">
    <div class="xp-line">
      <strong>{t('Common.Level')} {level}</strong>
      <label class="xp">
        <input type="number" min="0" placeholder="0" aria-label={t('Common.XP')} use:EP.field={{ store: character, path: 'data.xp.current' }}>
        <span>{nextLevelXP ? `/ ${nextLevelXP} ` : ''}{t('Common.XP')}</span>
      </label>
    </div>
    <div class="xp-bar" aria-hidden="true"><span style:width="{progress}%"></span></div>
  </div>
</header>
