<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { change, set } from '../lib/change'
  import { t, tf } from '../lib/labels'
  import { during, report } from '../lib/notice.svelte'
  import { heal } from '../lib/rules'
  import Pips from '../lib/Pips.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  const dying = $derived((data.hp?.maximum ?? 0) > 0 && (data.hp?.current ?? 0) <= 0)
  // each class's hit die and level (the transform's sheet.classes)
  const classes = $derived(sheetList(snapshot, 'classes'))

  /** Spends one of the class's Hit Point Dice: rolls it plus the Constitution modifier, at least 1 back. */
  async function spendHitDie(index: number) {
    const entry = classes[index]
    const die = entry?.hitDie ?? 8
    const constitution = view.abilities?.con?.modifier ?? 0
    const formula = `1d${die}${constitution ? (constitution < 0 ? '-' : '+') + Math.abs(constitution) : ''}`
    try {
      const roll = await during(tf('Common.RollingName', { name: t('Class.HitPointDie') }), () => EP.roll(formula, { label: t('Class.HitPointDie'), type: 'heal' }))
      if (!roll) return
      const regained = Math.max(roll.result ?? 0, 1)
      change(character, (draft) => {
        heal(draft, regained)
        const stored = draft.classes?.[index]
        if (stored) stored.hitDiceSpent = (stored.hitDiceSpent ?? 0) + 1
      })
    } catch (error) {
      report((error as Error).message)
    }
  }
</script>

<!-- the Hit Point Dice, death saves and exhaustion; the hit points are with AC (Stats) -->
<div class="sheet-vitals">
  <section class="box hit-dice">
    <h3>{t('Class.HitDice')}</h3>
    {#each data.classes ?? [] as entry, index}
      {@const level = entry.level ?? 1}
      {@const spent = Math.min(entry.hitDiceSpent ?? 0, level)}
      <div class="hit-die">
        <span><strong>{level - spent}</strong>/{level} d{classes[index]?.hitDie ?? 8}</span>
        {#if (data.classes?.length ?? 0) > 1}<small>{entry.name}</small>{/if}
        <button class="outline small" disabled={spent >= level} onclick={() => spendHitDie(index)}>{t('Character.Spend')}</button>
      </div>
    {:else}
      <p class="empty">{t('Character.NoClass')}</p>
    {/each}
  </section>

  <section class="box death-saves" class:dying>
    <h3><RollLink formula="1d20" label={t('Character.DeathSavingThrow')} type="save">{t('Character.DeathSaves')}</RollLink></h3>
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
    {#if data.exhaustion}
      <small>{tf('Character.ExhaustionEffect', { penalty: data.exhaustion * 2, speed: data.exhaustion * 5 })}</small>
    {/if}
  </section>
</div>
