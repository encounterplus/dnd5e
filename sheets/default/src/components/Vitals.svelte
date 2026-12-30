<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { t, tf } from '../lib/labels'
  import { dialogs } from '../lib/dialogs.svelte'
  import { layout } from '../lib/layout.svelte'
  import { rollDeathSave } from '../lib/rolls'
  import { averageHitPoints, d20, signed, testDice, testPenalty } from '../lib/rules'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'
  import Conditions from './Conditions.svelte'
  import Defenses from './Defenses.svelte'
  import Pips from '../lib/Pips.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  // the stored maximum hit points, and the average the transform works out from the classes
  const storedMaximum = $derived(data.hp?.maximum)
  const average = $derived(averageHitPoints(snapshot))
  const dying = $derived((data.hp?.maximum ?? 0) > 0 && (data.hp?.current ?? 0) <= 0)

  const damageOrHealing = $derived(`${t('Common.Damage')} / ${t('Spell.Healing')}`)

  // each class's hit die (the transform's sheet.classes)
  const classes = $derived(sheetList(snapshot, 'classes'))

  const dieOf = (index: number) => `d${classes[index]?.hitDie ?? 8}`

  const levelOf = (index: number) => data.classes?.[index]?.level ?? 1
  const diceLeft = (index: number) => Math.max(0, levelOf(index) - (data.classes?.[index]?.hitDiceSpent ?? 0))

  // one class's dice are pips, up to this many; more, and each of several classes', are a line with
  // the number left, so the row stays low
  const manyDice = 10
  const pipsAlone = $derived((data.classes ?? []).length === 1 && levelOf(0) <= manyDice)

  function setDiceLeft(index: number, event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const left = Math.min(levelOf(index), Math.max(0, Math.round(input.valueAsNumber)))
    // shows what's stored: within the class's dice, and as it was when it's emptied or refused
    const stored = String(diceLeft(index))
    input.value = Number.isNaN(left) ? stored : String(left)
    if (input.value === stored) return
    character.set(`data.classes[${index}].hitDiceSpent`, levelOf(index) - left || null).catch(() => { input.value = stored })
  }

  // what every D20 Test loses to Exhaustion (2024)
  const penalty = $derived(testPenalty(snapshot))
  // the dice every save adds (Bless), death saves included
  const dice = $derived(testDice(snapshot, 'save'))
</script>

<!-- the proficiency bonus, the Hit Point Dice, the death saves, then what the damage taken needs, near
     the Armor Class over it: the hit points and the defenses. In one row where there is room; a
     tablet has the defenses in the side column (App). A narrow tablet has the hit points
     second; below 768px the conditions come last, and a phone leaves the Hit Point Dice to the Rest
     panel (sheet.css) -->
<div class="sheet-vitals">
  <div class="stat box">
    <BreakdownLabel class="label" of={{ kind: 'proficiency' }}>{t('Character.ProficiencyBonus')}</BreakdownLabel>
    <span class="value">{signed(snapshot.view.data.proficiencyBonus ?? 2)}</span>
  </div>

  <!-- current / maximum, then temporary; plain numbers written where they stand. The heart beside the
       name opens damage and healing (components/HitPoints) -->
  <div class="stat box hit-points">
    <BreakdownLabel class="label" of={{ kind: 'hp' }}>{t('Common.HitPoints')}</BreakdownLabel>
    <button class="edit" aria-haspopup="dialog" aria-label={damageOrHealing} title={damageOrHealing} onclick={() => { dialogs.open = 'hitPoints' }}>
      <!-- Lucide's heart-pulse (ISC) -->
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5" /><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" /></svg>
    </button>
    <div class="hp-values">
      <label>
        <input type="number" aria-label={t('Character.Current')} use:EP.field={{ store: character, path: 'data.hp.current' }}>
        <span class="label">{t('Character.Current')}</span>
      </label>
      <span class="slash" aria-hidden="true">/</span>
      <label>
        <!-- the stored maximum; the average from the classes as its placeholder, and as a hint
             when the stored one differs (Constitution changed) -->
        <input type="number" min="0" placeholder={average ? String(average) : undefined} aria-label={t('Character.Maximum')} use:EP.field={{ store: character, path: 'data.hp.maximum' }}>
        <span class="label" title={average && storedMaximum !== undefined && storedMaximum !== average ? tf('Character.AverageHint', { average }) : undefined}>{t('Character.Maximum')}{#if average && storedMaximum !== undefined && storedMaximum !== null && storedMaximum !== average}{' '}<small class="average">({average})</small>{/if}</span>
      </label>
      <label class="temporary">
        <input type="number" min="0" placeholder="—" aria-label={t('Character.TemporaryHP')} use:EP.field={{ store: character, path: 'data.hp.temporary' }}>
        <span class="label">{t('Character.TemporaryHP')}</span>
      </label>
    </div>
  </div>

  <!-- a row of its own on a narrow tablet, else in the vitals' grid (sheet.css) -->
  <div class="vitals-row">
    <!-- each class's Hit Point Dice, left of the most (3/5) and the spent ones ticked, or the number left to write in: a Short Rest spends them in the Rest panel
         (components/Rest), and they're set here by hand for what else spends or changes them
         (Lifedrinker) -->
    <section class="box hit-dice">
      <h3>{t('Class.HitDice')}</h3>
      {#if pipsAlone}<span class="dice-left">{dieOf(0)} {diceLeft(0)}/{levelOf(0)}</span>{/if}
      {#each data.classes ?? [] as entry, index}
        {@const level = entry.level ?? 1}
        {@const several = (data.classes?.length ?? 0) > 1}
        {@const name = several ? `${dieOf(index)} ${entry.name ?? ''}` : dieOf(index)}
        {#if several || level > manyDice}
          <label class="dice-count" title={entry.name}>
            <span>{dieOf(index)}</span>
            <span class="class-name">{several ? entry.name : ''}</span>
            <input type="number" min="0" max={level} value={diceLeft(index)} aria-label={tf('Character.HitDiceLeftOf', { name })} onchange={(event) => setDiceLeft(index, event)}>
            <span>/{level}</span>
          </label>
        {:else}
          <Pips value={entry.hitDiceSpent} boxes={level} label={tf('Character.HitDiceSpentOf', { name })}
            onchange={(count) => set(character, `data.classes[${index}].hitDiceSpent`, count || null)} />
        {/if}
      {:else}
        <p class="empty">{t('Character.NoClass')}</p>
      {/each}
    </section>

    <section class="box death-saves" class:dying>
      <!-- the roll writes its result to the pips (lib/rules deathSave); they stay for corrections -->
      <h3><RollLink formula={d20(0, penalty, dice)} label={t('Character.DeathSavingThrow')} type="save" run={() => rollDeathSave(character, penalty, dice)}>{t('Character.DeathSaves')}</RollLink></h3>
      <div class="track">
        <span class="label">{t('Character.Successes')}</span>
        <Pips value={data.deathSaves?.successes} boxes={3} label={t('Character.Successes')} onchange={(count) => set(character, 'data.deathSaves.successes', count || null)} />
      </div>
      <div class="track">
        <span class="label">{t('Character.Failures')}</span>
        <Pips value={data.deathSaves?.failures} boxes={3} label={t('Character.Failures')} onchange={(count) => set(character, 'data.deathSaves.failures', count || null)} />
      </div>
    </section>

    {#if !layout.tablet}<Defenses {snapshot} />{/if}
    <!-- below 768px; else over the saves, in the side column (App) -->
    {#if layout.narrow}<Conditions {character} {snapshot} />{/if}
  </div>
</div>
