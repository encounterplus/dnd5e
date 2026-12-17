<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { label, t } from '../lib/labels'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const alignments = ['LG', 'NG', 'CG', 'LN', 'NN', 'CN', 'LE', 'NE', 'CE', 'UU']

  // the printed sheets' details and personality, then the backstory; all new with the sheet
  const details = ['gender', 'age', 'height', 'weight', 'eyes', 'skin', 'hair'] as const
  const personality = ['traits', 'ideals', 'bonds', 'flaws'] as const
</script>

<div class="story-columns">
  <section class="box details">
    <h3>{t('Character.Details')}</h3>
    <div class="fields">
      <label>
        <span class="label">{t('Entity.Player')}</span>
        <input type="text" use:EP.field={{ store: character, path: 'data.player' }}>
      </label>
      <label>
        <span class="label">{t('Common.Alignment')}</span>
        <select use:EP.field={{ store: character, path: 'data.alignment' }}>
          <option value="">—</option>
          {#each alignments as key}<option value={key}>{label('Alignment', key)}</option>{/each}
        </select>
      </label>
      {#each details as key}
        <label>
          <span class="label">{t(`Character.${key[0].toUpperCase()}${key.slice(1)}`)}</span>
          <input type="text" use:EP.field={{ store: character, path: `data.appearance.${key}` }}>
        </label>
      {/each}
    </div>
  </section>

  <section class="box personality">
    <h3>{t('Character.Personality')}</h3>
    {#each personality as key}
      <label>
        <span class="label">{t(`Character.${key[0].toUpperCase()}${key.slice(1)}`)}</span>
        <textarea rows="2" use:EP.field={{ store: character, path: `data.personality.${key}` }}></textarea>
      </label>
    {/each}
  </section>

  <section class="box">
    <h3>{t('Character.Appearance')}</h3>
    <textarea rows="4" aria-label={t('Character.Appearance')} use:EP.field={{ store: character, path: 'data.appearance.text' }}></textarea>
  </section>

  <section class="box">
    <h3>{t('Character.Backstory')}</h3>
    <textarea rows="6" aria-label={t('Character.Backstory')} use:EP.field={{ store: character, path: 'data.backstory' }}></textarea>
  </section>

  <section class="box">
    <h3>{t('Character.Allies')}</h3>
    <textarea rows="4" aria-label={t('Character.Allies')} use:EP.field={{ store: character, path: 'data.allies' }}></textarea>
  </section>

  <section class="box">
    <h3>{t('Common.Notes')}</h3>
    <!-- the entity's own notes, which the app shows beside every entity -->
    <textarea rows="6" aria-label={t('Common.Notes')} use:EP.field={{ store: character, path: 'notes' }}></textarea>
  </section>
</div>
