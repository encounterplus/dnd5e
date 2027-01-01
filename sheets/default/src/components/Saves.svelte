<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, t, tf } from '../lib/labels'
  import { abilities, d20, nextProficiency, rollModes, signed, testDice, testPenalty } from '../lib/rules'
  import BoxHeader from '../lib/BoxHeader.svelte'
  import BreakdownLabel from '../lib/BreakdownLabel.svelte'
  import RollLink from '../lib/RollLink.svelte'
  import RollModes from '../lib/RollModes.svelte'
  import Situational from '../lib/Situational.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  // what every D20 Test loses to Exhaustion (2024)
  const penalty = $derived(testPenalty(snapshot))
  // the dice every save adds (Bless)
  const dice = $derived(testDice(snapshot, 'save'))

  const modes = (key: typeof abilities[number]) => rollModes(view.abilities?.[key]?.savingThrow)
</script>

<!-- the saving throws: the mark cycles the proficiency, the bonus rolls, the name opens
     how it's worked out (Breakdown); the pencil opens the form (ChecksForm). A and D remind of
     Advantage and Disadvantage, the situational ones under the list -->
<section class="box framed saves">
  <BoxHeader title={t('Character.SavingThrows')} form="saves" />
  <ul class="checks">
    {#each abilities as key}
      <!-- the proficiency as the transform has it, a feature's included (Slippery Mind), as a
           skill's; a click stores the next one -->
      {@const proficiency = view.abilities?.[key]?.savingThrow?.proficiency ?? data.abilities?.[key]?.savingThrow?.proficiency}
      {@const name = label('Ability', key)}
      <li class={proficiency}>
        <button class="mark" aria-label={tf('Character.ProficiencyOf', { name, level: proficiency ? label('ProficiencyLevel', proficiency) : t('Common.None') })}
          title={proficiency ? label('ProficiencyLevel', proficiency) : t('Common.None')}
          onclick={() => set(character, `data.abilities.${key}.savingThrow.proficiency`, nextProficiency(proficiency))}></button>
        <span class="name"><BreakdownLabel of={{ kind: 'save', key }}>{name}</BreakdownLabel><RollModes {...modes(key)} /></span>
        <RollLink formula={d20(view.abilities?.[key]?.savingThrow?.bonus, penalty, dice)} label={tf('Character.NameSave', { name })} type="save" {dice}>{signed(view.abilities?.[key]?.savingThrow?.bonus)}</RollLink>
      </li>
    {/each}
  </ul>
  <Situational advantages={view.savingThrowAdvantages} disadvantages={view.savingThrowDisadvantages} />
</section>
