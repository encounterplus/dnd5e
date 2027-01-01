<script lang="ts">
  import RollModes from './RollModes.svelte'

  // The situational Advantage and Disadvantage under the saving throws or the skills, a line each
  // ("Against Poisoned"): typed in the box's form, or added by a trait's or an item's bonus.
  let { advantages, disadvantages }: { advantages?: string[], disadvantages?: string[] } = $props()

  const lines = $derived([
    ...(Array.isArray(advantages) ? advantages : []).map((text) => ({ text, advantage: true })),
    ...(Array.isArray(disadvantages) ? disadvantages : []).map((text) => ({ text, advantage: false }))
  ])
</script>

{#if lines.length}
  <ul class="situational">
    {#each lines as { text, advantage }}
      <li><RollModes {advantage} disadvantage={!advantage} /><span>{text}</span></li>
    {/each}
  </ul>
{/if}
