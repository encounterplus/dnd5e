<script lang="ts">
  import { t } from '../lib/labels'
  import { dismiss, outcome } from '../lib/outcome.svelte'

  // The roll card over the foot of the sheet: a cast's level and save, an attack's total, a
  // healing's result, and buttons for the rolls that may follow (lib/rolls). Taking one closes the
  // card, unless it shows the next card.
  let { locked = false }: { locked?: boolean } = $props()

  let busy = $state(false)

  async function take(run: () => unknown) {
    if (busy) return
    const id = outcome.current?.id
    busy = true
    try {
      const kept = await run()
      if (kept !== 'keep' && outcome.current?.id === id) {
        dismiss()
      }
    } finally {
      busy = false
    }
  }
</script>

{#if outcome.current}
  {@const current = outcome.current}
  <aside class="outcome {current.tone ?? ''}" aria-live="polite">
    <header>
      <strong>{current.title}</strong>
      <button class="close" aria-label={t('Common.Close')} title={t('Common.Close')} onclick={dismiss}>×</button>
    </header>
    {#each current.lines ?? [] as line}<p>{line}</p>{/each}
    {#if current.actions?.length}
      <div class="actions">
        {#each current.actions as action}
          <button class="outline small" disabled={busy || locked} onclick={() => take(action.run)}>{action.label}</button>
        {/each}
      </div>
    {/if}
  </aside>
{/if}
