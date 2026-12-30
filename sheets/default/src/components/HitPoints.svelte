<script lang="ts">
  import { change } from '../lib/change'
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { t, tf } from '../lib/labels'
  import { averageHitPoints, concentrationDC, d20, damage, heal, signed, testDice, testPenalty } from '../lib/rules'
  import Panel from '../lib/Panel.svelte'
  import RollLink from '../lib/RollLink.svelte'

  // Damage and healing, opened by the heart in the hit points' box (components/Vitals): an amount
  // and what it is (lib/rules damage, heal), and the temporary hit points. It closes when done, but
  // stays open after damage to a character who is concentrating, with the save to make.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const data = $derived(snapshot.model.data)
  const average = $derived(averageHitPoints(snapshot))
  const maximum = $derived(data.hp?.maximum ?? average)

  const conSave = $derived(snapshot.view.data.abilities?.con?.savingThrow?.bonus as number | undefined)
  const dice = $derived(testDice(snapshot, 'save'))

  let panel: Panel
  let amount = $state<number | null>(null)
  let saveDC = $state<number | null>(null)

  /** A new panel each time it opens: the amount empty and focused (showModal follows `autofocus`), no save. */
  function opened(input: HTMLInputElement) {
    amount = null
    saveDC = null
    input.setAttribute('autofocus', '')
  }

  function apply(event: SubmitEvent) {
    event.preventDefault()
    if (!amount) return
    const value = amount
    // Enter is damage, the first button
    const healing = (event.submitter as HTMLButtonElement | null)?.value === 'heal'
    change(character, (draft) => healing ? heal(draft, value, average) : damage(draft, value))
    if (!healing && data.concentrating && (character.get('data.hp.current') ?? 0) > 0) {
      saveDC = concentrationDC(value)
      amount = null
    } else {
      panel.close()
    }
  }
</script>

<Panel bind:this={panel} name="hitPoints" title={t('Common.HitPoints')} centered>
  <fieldset class="hit-points-form" disabled={locked}>
    <p class="now"><strong>{data.hp?.current ?? 0}</strong> / {maximum ?? '—'}{#if data.hp?.temporary}{' '}<span>+{data.hp.temporary} {t('Character.TemporaryShort')}</span>{/if}</p>
    <form onsubmit={apply}>
      <input type="number" min="1" step="1" inputmode="numeric" placeholder="0" autocomplete="off" required
        aria-label="{t('Common.Damage')} / {t('Spell.Healing')}" bind:value={amount} use:opened>
      <button value="damage">{t('Common.Damage')}</button>
      <button value="heal" class="outline">{t('Spell.Healing')}</button>
    </form>
    <div role="status">
      {#if saveDC}
        <p class="save"><strong>{t('ActiveEffect.Concentration')}</strong> {tf('Character.SaveLine', { dc: saveDC, ability: t('Ability.Constitution') })}
          <RollLink formula={d20(conSave, testPenalty(snapshot), dice)} label={t('Character.ConcentrationSave')} type="save" {dice}>{signed(conSave)}</RollLink></p>
      {/if}
    </div>
    <label class="temporary">
      <span>{t('Character.TemporaryHitPoints')}</span>
      <input type="number" min="0" step="1" inputmode="numeric" placeholder="0" autocomplete="off" use:EP.field={{ store: character, path: 'data.hp.temporary' }}>
    </label>
  </fieldset>
</Panel>
