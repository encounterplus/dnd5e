<script lang="ts">
  import { ownSpells, sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { dialogs } from '../lib/dialogs.svelte'
  import { label, t, tf } from '../lib/labels'
  import { during, report } from '../lib/notice.svelte'
  import { show } from '../lib/outcome.svelte'
  import { heal, longRest, shortRest } from '../lib/rules'
  import Markdown from '../lib/Markdown.svelte'
  import Panel from '../lib/Panel.svelte'
  import Pips from '../lib/Pips.svelte'

  // A rest (SRD 5.2.1 Resting), the Rest button's panel: a Short Rest, where Hit Point Dice are
  // spent one by one, or a Long Rest. The actions used in that rest (restAction: Arcane Recovery)
  // are listed with their uses and text, for the player to apply; what the rest gives back is
  // worked out from the uses spent, before it's taken. Taking it applies lib/rules (shortRest,
  // longRest) and the roll card sums it up.
  let { character, snapshot, locked }: { character: Character, snapshot: CharacterSnapshot, locked: boolean } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  let long = $state(false)
  let busy = $state(false)
  let panel: Panel

  // each class's hit die and level (the transform's sheet.classes)
  const classes = $derived(sheetList(snapshot, 'classes'))

  /** The actions used in this rest: restAction names it (Arcane Recovery: a Short Rest). */
  const restActions = $derived(((view.actions ?? []) as any[]).filter((action) => action.restAction === (long ? 'longRest' : 'shortRest')))

  /**
   * What this rest gives back, as lines, from what's spent (as lib/rules shortRest and longRest
   * reset it): a Short Rest, the uses that come back on one (all of them, or shortRestRegain of
   * them; all from shortRestFromLevel) and Pact Magic slots; a Long Rest, hit points, Hit Point
   * Dice, spell slots, every use and a level of Exhaustion.
   */
  const returns = $derived.by(() => {
    const lines: string[] = []
    if (long) {
      if (data.hp?.maximum && (data.hp.current ?? 0) < data.hp.maximum) lines.push(t('Character.ReturnsHitPoints'))
      if ((data.classes ?? []).some((entry) => entry.hitDiceSpent)) lines.push(t('Character.ReturnsHitDice'))
      if (Object.values(data.spellSlots ?? {}).some((slots: any) => slots?.used)) lines.push(t('Character.ReturnsSpellSlots'))
    }
    if (data.pactMagic?.used) lines.push(t('Character.ReturnsPactMagic'))
    const level = Number(view.level) || 1
    const spells = ownSpells(snapshot).map(({ spell, path }) => ({ ...spell, path }))
    const spent = [...((view.actions ?? []) as any[]), ...(((snapshot.view as any).grantedSpells ?? []) as any[]), ...spells]
      .filter((each) => each.path && each.limitedUse?.maxUses && each.limitedUse?.numberUsed)
    for (const each of spent) {
      const limited = each.limitedUse
      const name = each.name ?? ''
      const atLevel = Number(each.classLevel) || level
      if (long || limited.resetOn === 'shortRest' || (limited.shortRestFromLevel && atLevel >= limited.shortRestFromLevel)) {
        lines.push(tf('Character.ReturnsAll', { name }))
      } else if (limited.shortRestRegain) {
        lines.push(tf('Character.ReturnsSome', { name, count: Math.min(limited.shortRestRegain, limited.numberUsed) }))
      }
    }
    if (long && data.exhaustion) lines.push(t('Character.ReturnsExhaustion'))
    return lines
  })

  /** Spends one of the class's Hit Point Dice: rolls it plus the Constitution modifier, at least 1 back. */
  async function spendHitDie(index: number) {
    const die = classes[index]?.hitDie ?? 8
    const constitution = view.abilities?.con?.modifier ?? 0
    const formula = `1d${die}${constitution ? (constitution < 0 ? '-' : '+') + Math.abs(constitution) : ''}`
    try {
      const roll = await during(tf('Common.RollingName', { name: t('Class.HitPointDie') }), () => EP.roll(formula, { label: t('Class.HitPointDie'), type: 'heal' }))
      if (!roll) return
      const regained = Math.max(roll.result ?? 0, 1)
      change(character, (draft) => {
        heal(draft, regained, average)
        const stored = draft.classes?.[index]
        if (stored) stored.hitDiceSpent = (stored.hitDiceSpent ?? 0) + 1
      })
    } catch (error) {
      report((error as Error).message)
    }
  }

  // the maximum hit points when none is stored: the average the transform works out from the classes
  const average = $derived(Number((snapshot.view as any).hpAverage) || undefined)

  async function finish() {
    if (busy) return
    busy = true
    try {
      const lines = returns.length ? returns : [t('Character.NothingComesBack')]
      change(character, long ? (draft) => longRest(draft, average) : shortRest)
      show({ title: t(long ? 'Character.LongRest' : 'Character.ShortRest'), tone: 'heal', lines })
      await panel.close()
    } finally {
      busy = false
    }
  }
</script>

<Panel bind:this={panel} name="rest" title={t('Character.Rest')}>
  <fieldset class="rest" disabled={locked || busy}>
    <fieldset class="choices">
      <label><input type="radio" name="rest-length" checked={!long} onchange={() => (long = false)}> <strong>{t('Character.ShortRest')}</strong> <small>{t('Character.ShortRestHint')}</small></label>
      <label><input type="radio" name="rest-length" checked={long} onchange={() => (long = true)}> <strong>{t('Character.LongRest')}</strong> <small>{t('Character.LongRestHint')}</small></label>
    </fieldset>

    <p class="rest-hp"><span class="label">{t('Common.HP')}</span> <strong>{data.hp?.current ?? 0}</strong>{#if view.hp?.maximum}{' / '}{view.hp.maximum}{/if}</p>

    {#if !long}
      <!-- the Hit Point Dice, spent one by one during a Short Rest -->
      <h3>{t('Class.HitDice')}</h3>
      {#each data.classes ?? [] as entry, index}
        {@const level = entry.level ?? 1}
        {@const spent = Math.min(entry.hitDiceSpent ?? 0, level)}
        <div class="hit-die">
          <span><strong>{level - spent}</strong>/{level} d{classes[index]?.hitDie ?? 8}{#if (data.classes?.length ?? 0) > 1}<small>{entry.name}</small>{/if}</span>
          <button class="outline small" disabled={spent >= level} onclick={() => spendHitDie(index)}>{t('Character.Spend')}</button>
        </div>
      {:else}
        <p class="empty">{t('Character.NoClass')}</p>
      {/each}
    {/if}

    {#if restActions.length}
      <h3>{t('Character.RestActions')}</h3>
      {#each restActions as action}
        <div class="rest-action">
          <div class="rest-action-head">
            <strong>{action.name ?? ''}</strong>
            {#if action.limitedUse?.maxUses && action.path}
              <Pips value={action.limitedUse.numberUsed} boxes={action.limitedUse.maxUses} label={t('Character.Uses')}
                onchange={(count) => set(character, `${action.path}.limitedUse.numberUsed`, count)} />
              {#if action.limitedUse.resetOn}<small>{label('limitedUseResetType', action.limitedUse.resetOn)}</small>{/if}
            {/if}
          </div>
          <Markdown html={action.descrHTML ?? action.descr} />
        </div>
      {/each}
    {/if}

    <h3>{t('Character.ComesBack')}</h3>
    {#if returns.length}
      <ul class="rest-summary">
        {#each returns as line}<li>{line}</li>{/each}
      </ul>
    {:else}
      <p class="empty">{t('Character.NothingComesBack')}</p>
    {/if}

    <button class="primary" onclick={finish}>{tf('Character.TakeRest', { rest: t(long ? 'Character.LongRest' : 'Character.ShortRest') })}</button>
  </fieldset>
</Panel>
