<script lang="ts">
  // A count drawn across checkboxes, as `EP.bind`'s `data-count`: the first `value` are ticked;
  // ticking one sets the count to it, unticking the last ticked lowers it by one. Spell slots
  // spent, death saves, hit dice spent, exhaustion, uses.
  interface Props {
    value?: number
    boxes: number
    shape?: 'square' | 'round'
    label?: string
    onchange: (count: number) => void
  }

  let { value = 0, boxes, shape = 'round', label, onchange }: Props = $props()
</script>

<div class="pips {shape}">
  {#each { length: boxes } as _, index}
    <input
      type="checkbox"
      checked={index < value}
      aria-label={label ? `${label} ${index + 1}` : undefined}
      onchange={(event) => {
        // Svelte writes `checked` only when `index < value` flips, so a box that keeps its state
        // would be left as the browser toggled it: put it back and let the new count redraw it
        event.currentTarget.checked = index < value
        onchange(index + 1 === value ? index : index + 1)
      }}
    >
  {/each}
</div>
