<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { t, tf } from '../lib/labels'
  import Pips from '../lib/Pips.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const dying = $derived((data.hp?.maximum ?? 0) > 0 && (data.hp?.current ?? 0) <= 0)
</script>

<!-- the death saves and exhaustion; the hit points are with AC (Stats), the Hit Point Dice in the
     Rest panel (components/Rest), where a Short Rest spends them -->
<div class="sheet-vitals">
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
