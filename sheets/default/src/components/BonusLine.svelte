<script lang="ts">
  import type { CharacterSnapshot } from '../lib/character'
  import { bonusText, givenBonuses } from '../lib/bonuses'
  import { t } from '../lib/labels'
  import { ignoresModifiers } from '../lib/rules'

  // What an item or a feature gives the character, in a line above its text: `Armor Class +1`.
  let { snapshot, owner }: { snapshot: CharacterSnapshot, owner: any } = $props()

  const bonuses = $derived(givenBonuses(owner, snapshot.model.data))
</script>

{#if bonuses.length}
  <p class="bonus-line"><span class="label">{t('Character.Bonuses')}</span> {bonuses.map(bonusText).join(', ')}{#if ignoresModifiers(snapshot)}{' '}<small>({t('Character.Ignored')})</small>{/if}</p>
{/if}
