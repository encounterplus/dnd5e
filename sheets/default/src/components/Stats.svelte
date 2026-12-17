<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'
  import { abilities, d20, signed } from '../lib/rules'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const view = $derived(snapshot.view.data)
  const species = $derived(view.species?.name ? view.species : view.race)
  const speed = $derived(species?.speed?.walk ?? 30)
</script>

<!-- the six abilities, then the numbers rolled or asked for most: proficiency, initiative, speed,
     AC and hit points. Scores and overrides are edited in the character's form -->
<div class="sheet-stats">
  <div class="abilities">
    {#each abilities as key}
      {@const ability = view.abilities?.[key] ?? {}}
      <div class="ability box">
        <span class="label" title={label('Ability', key)}>{label('AbilityAbbr', key)}</span>
        <span class="modifier"><RollLink formula={d20(ability.modifier)} label={label('Ability', key)} type="check">{signed(ability.modifier)}</RollLink></span>
        <span class="score">{ability.value ?? 8}</span>
      </div>
    {/each}
  </div>

  <div class="defenses">
    <div class="stat box">
      <span class="label">{t('Character.ProficiencyBonus')}</span>
      <span class="value">{signed(view.proficiencyBonus ?? 2)}</span>
    </div>
    <div class="stat box">
      <span class="label">{t('Common.Initiative')}</span>
      <span class="value"><RollLink formula={d20(view.initiativeBonus)} label={t('Common.Initiative')} type="check">{signed(view.initiativeBonus)}</RollLink></span>
    </div>
    <div class="stat box">
      <span class="label">{t('Common.Speed')}</span>
      <span class="value">{speed} <small>ft.</small></span>
    </div>
    <div class="stat box armor-class">
      <span class="label">{t('Common.ArmorClass')}</span>
      <span class="value">{view.ac ?? 10}</span>
    </div>
    <!-- current / maximum, then temporary; plain numbers written where they stand -->
    <div class="stat box hit-points">
      <span class="label">{t('Common.HitPoints')}</span>
      <div class="hp-values">
        <label>
          <input type="number" aria-label={t('Character.Current')} use:EP.field={{ store: character, path: 'data.hp.current' }}>
          <span class="label">{t('Character.Current')}</span>
        </label>
        <span class="slash" aria-hidden="true">/</span>
        <label>
          <input type="number" min="0" aria-label={t('Character.Maximum')} use:EP.field={{ store: character, path: 'data.hp.maximum' }}>
          <span class="label">{t('Character.Maximum')}</span>
        </label>
        <label class="temporary">
          <input type="number" min="0" placeholder="—" aria-label={t('Character.TemporaryHP')} use:EP.field={{ store: character, path: 'data.hp.temporary' }}>
          <span class="label">{t('Character.TemporaryHP')}</span>
        </label>
      </div>
    </div>
  </div>
</div>
