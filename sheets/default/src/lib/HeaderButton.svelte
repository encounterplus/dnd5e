<script lang="ts">
  // A button in a box's heading: an icon alone, its name in the tooltip and for screen readers. The
  // icons are Lucide's (ISC): `library` (book-plus) adds from the library, `new` (plus) a blank
  // entry, `pick` (list-checks) opens a picker, `edit` is the pencil.
  import PencilIcon from './PencilIcon.svelte'

  let { icon, title, pressed, opens, onclick }: {
    icon: 'library' | 'new' | 'pick' | 'edit'
    title: string
    /** For a button that stays on, such as the slots' pencil. */
    pressed?: boolean
    /** What it opens, if a panel. */
    opens?: 'dialog'
    onclick: () => void
  } = $props()

  const paths = {
    library: ['M12 7v6', 'M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20', 'M9 10h6'],
    new: ['M5 12h14', 'M12 5v14'],
    pick: ['m3 17 2 2 4-4', 'm3 7 2 2 4-4', 'M13 6h8', 'M13 12h8', 'M13 18h8']
  }
</script>

<button class="edit" aria-label={title} {title} aria-pressed={pressed} aria-haspopup={opens} {onclick}>
  {#if icon === 'edit'}
    <PencilIcon />
  {:else}
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {#each paths[icon] as d}<path {d} />{/each}
    </svg>
  {/if}
</button>
