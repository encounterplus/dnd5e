<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, skillsByName, t, tf } from '../lib/labels'
  import { d20, nextProficiency, rollModes, signed, testDice, testPenalty } from '../lib/rules'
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
  // the dice every ability check adds (Guidance)
  const dice = $derived(testDice(snapshot, 'check'))

  // the character's tools, carried anywhere, with the transform's bonus (toolChecks): the tool's
  // ability, and the Proficiency Bonus when proficient (the copy's proficiency, else its name in
  // the tool proficiencies)
  const tools = $derived<any[]>((snapshot.view.toolChecks as any[]) ?? [])

  /**
   * A tool's mark: stores the opposite of what the tool proficiencies give it, and a second click
   * takes that off again (the form sets either too).
   */
  function toggleTool(tool: any) {
    const path = `data.items[${tool.id}].proficiency`
    if (tool.proficiency) character.remove(path).catch(() => {})
    else set(character, path, tool.proficient ? 'notProficient' : 'proficient')
  }
</script>

<!-- the skills with their ability: the mark cycles the proficiency, the bonus rolls, the
     name opens how it's worked out (Breakdown); the pencil opens the form (ChecksForm). A and D
     remind of Advantage and Disadvantage (Stealth's from the equipped armor too), the situational
     ones under the list -->
<section class="box framed skills">
  <BoxHeader title={t('Character.Skills')} form="skills" />
  <ul class="checks">
    {#each skillsByName() as key (key)}
      {@const skill = view.skills?.[key] ?? {}}
      <!-- the proficiency as the transform has it, a species trait's or feat's choice included
           (Keen Senses' Perception); a click stores the next one -->
      {@const proficiency = skill.proficiency ?? data.skills?.[key]?.proficiency}
      {@const name = label('Skill', key)}
      <li class={proficiency}>
        <button class="mark" aria-label={tf('Character.ProficiencyOf', { name, level: proficiency ? label('ProficiencyLevel', proficiency) : t('Common.None') })}
          title={proficiency ? label('ProficiencyLevel', proficiency) : t('Common.None')}
          onclick={() => set(character, `data.skills.${key}.proficiency`, nextProficiency(proficiency))}></button>
        <span class="ability">{label('AbilityAbbr', skill.ability)}</span>
        <span class="name"><BreakdownLabel of={{ kind: 'skill', key }}>{name}</BreakdownLabel><RollModes {...rollModes(skill)} /></span>
        <RollLink formula={d20(skill.bonus, penalty, dice)} label={name} type="check" {dice}>{signed(skill.bonus)}</RollLink>
      </li>
    {/each}
  </ul>
  <Situational advantages={view.skillAdvantages} disadvantages={view.skillDisadvantages} />
</section>

<!-- tool checks: an ability check with the tool's ability, plus the Proficiency Bonus when
     proficient; Advantage when the check's skill is proficient too, from the roll link's menu (the
     GM names the skill). A tool without an ability (a group of tools) has no roll. -->
{#if tools.length}
  <section class="box framed skills tools">
    <h3>{t('Character.Tools')}</h3>
    <ul class="checks">
      {#each tools as tool (tool.id ?? tool.name)}
        {@const name = tool.name ?? ''}
        {@const level = tool.proficient ? 'proficient' : undefined}
        <li class={level}>
          <button class="mark" aria-label={tf('Character.ProficiencyOf', { name, level: level ? label('ProficiencyLevel', level) : t('Common.None') })}
            title={level ? label('ProficiencyLevel', level) : t('Common.None')}
            onclick={() => toggleTool(tool)}></button>
          <span class="ability">{tool.toolAbility ? label('AbilityAbbr', tool.toolAbility) : '—'}</span>
          <span class="name">{#if tool.toolAbility}<BreakdownLabel of={{ kind: 'tool', id: tool.id ?? tool.name, name }}>{name}</BreakdownLabel>{:else}{name}{/if}</span>
          {#if tool.toolAbility}
            <RollLink formula={d20(tool.bonus, penalty, dice)} label={name} type="check" {dice}>{signed(tool.bonus)}</RollLink>
          {:else}
            <span class="value" title={t('Character.ToolNoAbility')}>—</span>
          {/if}
        </li>
      {/each}
    </ul>
  </section>
{/if}
