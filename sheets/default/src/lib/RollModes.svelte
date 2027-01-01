<script lang="ts">
  import { label, t } from './labels'

  // The A and D after a saving throw's or a skill's name: roll it with Advantage or Disadvantage. A
  // reminder only, no roll reads it; both show when both are given, since they cancel out. Values
  // are the view's ("true" or empty, views/transforms/character.json).
  let { advantage, disadvantage }: { advantage?: unknown, disadvantage?: unknown } = $props()
</script>

{#if advantage}{' '}<abbr class="roll-mode advantage" title={label('D20Mode', 'advantage')}>{t('Character.AdvantageShort')}</abbr>{/if}
{#if disadvantage}{' '}<abbr class="roll-mode disadvantage" title={label('D20Mode', 'disadvantage')}>{t('Character.DisadvantageShort')}</abbr>{/if}
