<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { t, tf } from '../lib/labels'
  import { rollDeathSave } from '../lib/rolls'
  import { d20, endConcentration, exhaustionLevel, rules2014, signed, speedPenalty, testDice, testPenalty } from '../lib/rules'
  import Pips from '../lib/Pips.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  // the Constitution saving throw, which keeps concentration after damage
  const conSave = $derived(snapshot.view.data.abilities?.con?.savingThrow?.bonus as number | undefined)
  const dying = $derived((data.hp?.maximum ?? 0) > 0 && (data.hp?.current ?? 0) <= 0)

  // each class's hit die (the transform's sheet.classes)
  const classes = $derived(sheetList(snapshot, 'classes'))

  // more dice than this are a number field rather than pips, as an action's uses
  const manyDice = 10

  // what every D20 Test loses to Exhaustion (2024) and the Speed it costs; under the 2014 rules
  // the level's effects are listed, none applied (they're disadvantage and halved speed)
  const penalty = $derived(testPenalty(snapshot))
  // the dice every save adds (Bless), death saves included
  const dice = $derived(testDice(snapshot, 'save'))
  const exhaustion = $derived(exhaustionLevel(snapshot))
  const old = $derived(rules2014(snapshot))
</script>

<!-- the Hit Point Dice, the death saves, exhaustion and concentration; the hit points are with AC (Stats) -->
<div class="sheet-vitals">
  <!-- each class's Hit Point Dice, left of the most (3/5) and the spent ones ticked: a Short Rest spends them in the Rest panel
       (components/Rest), and they're set here by hand for what else spends or changes them
       (Lifedrinker) -->
  <section class="box hit-dice">
    <h3>{t('Class.HitDice')}</h3>
    {#each data.classes ?? [] as entry, index}
      {@const level = entry.level ?? 1}
      {@const die = `d${classes[index]?.hitDie ?? 8}`}
      {@const name = (data.classes?.length ?? 0) > 1 ? `${die} ${entry.name ?? ''}` : die}
      <div class="track">
        <span><span class="label">{die}</span> <span class="label uses-left">{level - Math.min(entry.hitDiceSpent ?? 0, level)}/{level}</span>{#if (data.classes?.length ?? 0) > 1}{' '}<small>{entry.name ?? ''}</small>{/if}</span>
        {#if level > manyDice}
          <span class="hit-dice-count">
            <input type="number" class="uses-count" min="0" max={level} placeholder="0" aria-label={tf('Character.HitDiceSpentOf', { name })}
              use:EP.field={{ store: character, path: `data.classes[${index}].hitDiceSpent` }}>
            <small>{tf('Character.UsesOf', { count: level })}</small>
          </span>
        {:else}
          <Pips value={entry.hitDiceSpent} boxes={level} label={tf('Character.HitDiceSpentOf', { name })}
            onchange={(count) => set(character, `data.classes[${index}].hitDiceSpent`, count || null)} />
        {/if}
      </div>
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

  <section class="box exhaustion">
    <h3>{t('Character.Exhaustion')}</h3>
    <Pips value={data.exhaustion} boxes={6} shape="square" label={t('Character.Exhaustion')} onchange={(count) => set(character, 'data.exhaustion', count || null)} />
    {#if exhaustion && old}
      <small>{t(`Character.Exhaustion2014.${exhaustion}`)}</small>
    {:else if exhaustion}
      <small>{tf('Character.ExhaustionApplied', { penalty, speed: speedPenalty(snapshot) })}</small>
    {/if}
  </section>

  <!-- what the character concentrates on: Cast sets it for a Concentration spell, End or taking
       the combatant's Concentration status effect off ends it; the Constitution save after damage
       is rolled here, the DC left to the player -->
  <section class="box concentration" class:active={data.concentrating}>
    <h3>{t('ActiveEffect.Concentration')}</h3>
    {#if data.concentrating}
      <div class="track">
        <strong>{data.concentration || t('Character.Concentrating')}</strong>
        <button class="outline small" onclick={() => change(character, endConcentration)}>{t('Character.EndConcentration')}</button>
      </div>
      <div class="track">
        <span class="label">{t('Character.ConcentrationSave')}</span>
        <RollLink formula={d20(conSave, penalty, dice)} label={t('Character.ConcentrationSave')} type="save" {dice}>{signed(conSave)}</RollLink>
      </div>
      <small>{t('Character.ConcentrationSaveHint')}</small>
    {:else}
      <p class="empty">{t('Character.NotConcentrating')}</p>
    {/if}
  </section>
</div>
