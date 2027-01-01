<script lang="ts">
  // The search field over a long list (the spells, the items). Only for finding a row: nothing is
  // stored, and it's empty again when the tab is opened anew.
  let { text = $bindable(), title }: { text: string, title: string } = $props()
</script>

<input type="search" class="list-filter" aria-label={title} placeholder={title} bind:value={text}
  autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
