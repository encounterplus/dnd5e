<script lang="ts">
  import type { Character } from './lib/character'
  import { t } from './lib/labels'
  import { abilityScores, toggleAbilities } from './lib/abilities.svelte'
  import { ownColor, paint, paintBackground, preview } from './lib/appearance.svelte'
  import { followEdited } from './lib/editing.svelte'
  import { layout } from './lib/layout.svelte'
  import { section, openSection } from './lib/section.svelte'
  import Header from './components/Header.svelte'
  import Stats from './components/Stats.svelte'
  import Vitals from './components/Vitals.svelte'
  import Saves from './components/Saves.svelte'
  import Proficiencies from './components/Proficiencies.svelte'
  import Senses from './components/Senses.svelte'
  import Skills from './components/Skills.svelte'
  import Actions from './components/Actions.svelte'
  import Spells from './components/Spells.svelte'
  import Inventory from './components/Inventory.svelte'
  import Features from './components/Features.svelte'
  import Story from './components/Story.svelte'
  import Footer from './components/Footer.svelte'
  import Conditions from './components/Conditions.svelte'
  import ConditionsForm from './components/ConditionsForm.svelte'
  import Defenses from './components/Defenses.svelte'
  import DefensesForm from './components/DefensesForm.svelte'
  import Status from './components/Status.svelte'
  import Outcome from './components/Outcome.svelte'
  import Rest from './components/Rest.svelte'
  import HitPoints from './components/HitPoints.svelte'
  import ClassFeatures from './components/ClassFeatures.svelte'
  import Breakdown from './components/Breakdown.svelte'
  import StatsForm from './components/StatsForm.svelte'
  import ChecksForm from './components/ChecksForm.svelte'
  import SensesForm from './components/SensesForm.svelte'
  import ProficienciesForm from './components/ProficienciesForm.svelte'

  // the sheet renders from the store's snapshots; inputs write through `EP.field` and the store
  let { character }: { character: Character } = $props()

  // the tabs beside the abilities and skills, as D&D Beyond's; on a phone the saving throws,
  // senses and skills leave their columns and become the first tab, Abilities
  const sections = $derived([
    ...(layout.narrow ? [{ id: 'abilities', title: t('Character.Abilities') }] : []),
    { id: 'actions', title: t('Monster.Actions') },
    { id: 'spells', title: t('Entity.Spell.many') },
    { id: 'inventory', title: t('Character.Inventory') },
    { id: 'features', title: t('Character.Features') },
    { id: 'story', title: t('Character.Story') }
  ])

  /** Whether the viewer can't change the character (a guest, or no connection): the sheet's own buttons go off with the inputs. */
  const locked = $derived(!character.writable || $character.status !== 'connected')

  const foldLabel = $derived(t(abilityScores.folded ? 'Character.ShowAbilities' : 'Character.HideAbilities'))

  /** The open tab; one remembered from an earlier sheet, or Abilities on a wider screen, opens the first. */
  const open = $derived(sections.some(({ id }) => id === section.open) ? section.open : sections[0].id)

  $effect(() => {
    document.title = $character.model.name || t('Entity.Character')
  })

  // the sheet's color is the first class's (sheet.css, Settings), told by its reference
  // (/class/wizard/srd-521), whatever the language; by its name when it was written by hand
  $effect(() => {
    const first = $character.model.data.classes?.[0]
    const slug = first?.reference?.split('/').filter(Boolean)[1] ?? first?.name ?? ''
    document.documentElement.dataset.class = slug.trim().toLowerCase()
  })

  // or the character's own (components/Appearance), while a slider is dragged the one it's at
  $effect(() => {
    paint(preview.color ?? ownColor($character.model.data))
  })

  $effect(() => paintBackground(character, $character))

  // the open entry form stays on its entry, and closes when the entry goes
  $effect(() => {
    void $character
    followEdited()
  })
</script>

<!-- `sheet` tells it from the GM card (views/character.html), which shares `#character` (sheet.css) -->
<main id="character" class="container-fluid sheet" class:narrow={layout.narrow}>
  <fieldset class="contents" disabled={locked}>
    <Header {character} snapshot={$character} />
  </fieldset>
  <!-- one grid for both below 768px, else each its own (sheet.css, Abilities, Defenses & Vitals) -->
  <div class="sheet-top" class:folded={abilityScores.folded}>
    <!-- folds the abilities, on a phone only, at the foot of their panel; outside the fieldset, so a
         viewer who can't write folds them too -->
    <button class="abilities-toggle" aria-expanded={!abilityScores.folded} aria-label={foldLabel} title={foldLabel} onclick={toggleAbilities}>
      <!-- Lucide's chevron-down (ISC) -->
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <fieldset class="contents" disabled={locked}>
      <Stats snapshot={$character} />
      <Vitals {character} snapshot={$character} />
    </fieldset>
  </div>

  <!-- saves, senses and skills in a column beside the tabs; on a phone one column, where they are
       the Abilities tab (sheet.css) -->
  <div class="sheet-body">
    {#if !layout.narrow}
      <fieldset class="contents" disabled={locked}>
        <div class="sheet-side">
          <!-- on a phone among the vitals (Vitals), as the defenses are where they have room -->
          <Conditions {character} snapshot={$character} />
          {#if layout.tablet}<Defenses snapshot={$character} />{/if}
          <Saves {character} snapshot={$character} />
          <Senses snapshot={$character} />
        </div>
        <div class="sheet-skills">
          <Skills {character} snapshot={$character} />
          <Proficiencies snapshot={$character} />
        </div>
      </fieldset>
    {/if}

    <div class="sheet-main">
      <!-- the tabs; below 600px a menu that the round button in the corner opens (sheet.css) -->
      <button class="sections-button" popovertarget="sections" aria-label={t('Character.Sections')} title={t('Character.Sections')}>
        <!-- the icon: Lucide's layout-grid (ISC) -->
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect width="7" height="7" x="3" y="3" rx="1" />
          <rect width="7" height="7" x="14" y="3" rx="1" />
          <rect width="7" height="7" x="14" y="14" rx="1" />
          <rect width="7" height="7" x="3" y="14" rx="1" />
        </svg>
      </button>
      <div class="tab-bar" role="tablist" id="sections" popover="auto">
        {#each sections as { id, title }}
          <button role="tab" id="tab-{id}" aria-controls={id} aria-selected={open === id} popovertarget="sections" popovertargetaction="hide" onclick={() => openSection(id)}>{title}</button>
        {/each}
      </div>

      <fieldset class="contents" disabled={locked}>
        {#if open === 'abilities'}
          <div id="abilities" role="tabpanel" aria-labelledby="tab-abilities" class="abilities-tab">
            <Saves {character} snapshot={$character} />
            <Skills {character} snapshot={$character} />
            <Senses snapshot={$character} />
            <Proficiencies snapshot={$character} />
          </div>
        {:else if open === 'actions'}
          <div id="actions" role="tabpanel" aria-labelledby="tab-actions"><Actions {character} snapshot={$character} /></div>
        {:else if open === 'spells'}
          <div id="spells" role="tabpanel" aria-labelledby="tab-spells"><Spells {character} snapshot={$character} /></div>
        {:else if open === 'inventory'}
          <div id="inventory" role="tabpanel" aria-labelledby="tab-inventory"><Inventory {character} snapshot={$character} /></div>
        {:else if open === 'features'}
          <div id="features" role="tabpanel" aria-labelledby="tab-features"><Features {character} snapshot={$character} /></div>
        {:else if open === 'story'}
          <div id="story" role="tabpanel" aria-labelledby="tab-story"><Story {character} snapshot={$character} /></div>
        {/if}
      </fieldset>
    </div>
  </div>

  <hr>
  <Footer {character} snapshot={$character} />
</main>
<Status {character} snapshot={$character} />
<!-- the panels from the right (lib/Panel): outside the fieldsets, so they always close -->
<Rest {character} snapshot={$character} {locked} />
<!-- damage and healing, in the middle -->
<HitPoints {character} snapshot={$character} {locked} />
<ClassFeatures {character} snapshot={$character} {locked} />
<Breakdown snapshot={$character} {locked} />
<StatsForm {character} snapshot={$character} {locked} />
<ChecksForm kind="saves" {character} snapshot={$character} {locked} />
<ChecksForm kind="skills" {character} snapshot={$character} {locked} />
<ConditionsForm {character} snapshot={$character} {locked} />
<DefensesForm {character} snapshot={$character} {locked} />
<SensesForm {character} snapshot={$character} {locked} />
<ProficienciesForm {character} snapshot={$character} {locked} />
<!-- the roll card: a cast's or an attack's rolls that follow (lib/rolls) -->
<Outcome {locked} />
