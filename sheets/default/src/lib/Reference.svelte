<script lang="ts">
  import { nameOf } from './labels'

  // A copy's name, linked to its library entry when it has one; the link opens it the way the
  // app does (EP.open), in a browser too.
  let { entry }: { entry?: { name?: string, reference?: string } } = $props()

  function onclick(event: MouseEvent) {
    event.preventDefault()
    EP.open(entry!.reference!)
  }
</script>

{#if entry?.reference}<a href={entry.reference} {onclick}>{nameOf(entry)}</a>{:else if entry}{#if entry.name}{entry.name}{:else}<span class="unnamed">{nameOf(entry)}</span>{/if}{/if}
