<script lang="ts">
  import { sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { label, properties, t, tf } from '../lib/labels'
  import { addFromLibrary, copyKeys } from '../lib/library'
  import { coins } from '../lib/rules'
  import Markdown from '../lib/Markdown.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  // the items with their library entry (the transform's sheet.items), in stored order
  const resolved = $derived(sheetList(snapshot, 'items'))

  interface Row { item: any, path: string, depth: number }

  /** The items as a tree, as the form's tree list stores them: containers hold items through parentId. */
  const rows = $derived.by(() => {
    const items = (data.items ?? []).map((stored: any, index: number) => ({
      item: { ...(resolved[index] ?? {}), ...stored },
      // a list with ids: an item saved before it had one is reached by its place
      path: stored.id ? `data.items[${stored.id}]` : `data.items[${index}]`
    }))
    const ids = new Set(items.map(({ item }) => item.id).filter(Boolean))
    const children = (parent: string | null, depth: number): Row[] => items
      .filter(({ item }) => (parent ? item.parentId === parent : !item.parentId || !ids.has(item.parentId)))
      .flatMap((entry) => [{ ...entry, depth }, ...(entry.item.id && depth < 4 ? children(entry.item.id, depth + 1) : [])])
    return children(null, 0)
  })

  const attuned = $derived((data.items ?? []).filter((item: any) => item.attuned).length)
</script>

<section class="box currency">
  <h3>{t('Character.Currency')}</h3>
  <div class="coins">
    {#each coins as coin}
      <label>
        <span class="label">{coin}</span>
        <input type="number" min="0" placeholder="0" use:EP.field={{ store: character, path: `data.currency.${coin}` }}>
      </label>
    {/each}
  </div>
</section>

<section class="box">
  <div class="box-header">
    <h3>{t('Character.Equipment')}</h3>
    <button class="outline small" onclick={() => addFromLibrary(character, 'data.items', 'Item', copyKeys.Item)}>{t('Character.AddItem')}</button>
  </div>
  <p class="summary">
    {tf('Character.TotalWeight', { weight: Math.round((view.items?.weight ?? 0) * 100) / 100 })}
    · {tf('Character.AttunedCount', { count: attuned })}
  </p>
  <div class="table-responsive">
    <table class="items">
      <thead>
        <tr>
          <th class="narrow" title={t('Character.Equipped')}>{t('Character.EquippedShort')}</th>
          <th>{t('Common.Name')}</th>
          <th class="narrow">{t('Character.QuantityShort')}</th>
          <th class="narrow">{t('Common.Weight')}</th>
          <th class="narrow"></th>
        </tr>
      </thead>
      <tbody>
        {#each rows as { item, path, depth } (path)}
          {@const definition = item.definition?.data ?? {}}
          <tr class:equipped={item.equipped} style:--depth={depth}>
            <td class="narrow">
              <input type="checkbox" aria-label={t('Character.Equipped')} use:EP.field={{ store: character, path: `${path}.equipped` }}>
            </td>
            <td class="name">
              <details>
                <summary><strong><Reference entry={item} /></strong>
                  <small>{properties(definition.type ? label('ItemType', definition.type) : '', definition.rarity && definition.rarity !== 'common' ? label('ItemRarity', definition.rarity) : '', item.attuned ? t('Character.Attuned') : '')}</small>
                </summary>
                {#if definition.attunement}
                  <label class="inline"><input type="checkbox" use:EP.field={{ store: character, path: `${path}.attuned` }}> {t('Character.AttunedLabel')}</label>
                {/if}
                <Markdown html={item.descrHTML} />
              </details>
            </td>
            <td class="narrow">
              <!-- library copies come without a quantity: one -->
              <input type="number" class="quantity" min="0" placeholder="1" aria-label={t('Common.Quantity')} use:EP.field={{ store: character, path: `${path}.quantity` }}>
            </td>
            <td class="narrow">{definition.weight ? `${definition.weight} lb.` : '—'}</td>
            <td class="narrow"><RemoveButton name={item.name} onremove={() => character.remove(path)} /></td>
          </tr>
        {:else}
          <tr><td colspan="5" class="empty">{t('Character.NothingCarried')}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>
