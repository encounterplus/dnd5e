<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, t, tf } from '../lib/labels'
  import { d20, nextProficiency, signed, skills } from '../lib/rules'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
</script>

<!-- the skills with their ability: the mark cycles the proficiency, the bonus rolls -->
<section class="box skills">
  <h3>{t('Character.Skills')}</h3>
  <ul class="checks">
    {#each skills as key}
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
        <span class="name">{name}</span>
        <RollLink formula={d20(skill.bonus)} label={name} type="check">{signed(skill.bonus)}</RollLink>
      </li>
    {/each}
  </ul>
</section>
