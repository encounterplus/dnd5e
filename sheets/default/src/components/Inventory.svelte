<script lang="ts">
  import { givenBonuses } from '../lib/bonuses'
  import { change, set } from '../lib/change'
  import { entryPaths, renderedOf, sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { isEditing, rowKey } from '../lib/editing.svelte'
  import { inPounds, label, nameOf, properties, t, tf } from '../lib/labels'
  import { addBlank, addFromLibrary, addToContainer, copyKeys } from '../lib/library'
  import { openedRows } from '../lib/opened.svelte'
  import { rechargeDice, rechargeItem } from '../lib/rolls'
  import { carryingCapacity, coins } from '../lib/rules'
  import { matches, searchableFrom } from '../lib/search'
  import Charges from '../lib/Charges.svelte'
  import EditButton from '../lib/EditButton.svelte'
  import ExpandToggle from '../lib/ExpandToggle.svelte'
  import HeaderButton from '../lib/HeaderButton.svelte'
  import ListFilter from '../lib/ListFilter.svelte'
  import Markdown from '../lib/Markdown.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import BonusLine from './BonusLine.svelte'
  import ItemForm from './ItemForm.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  // the items with their description as HTML (the transform's sheet.items), in stored order
  const resolved = $derived(sheetList(snapshot, 'items'))

  interface Entry { item: any, path: string, index: number }

  // the items as stored: one flat list, an item in a container pointing at it through parentId
  const paths = $derived(entryPaths('data.items', data.items))
  const entries: Entry[] = $derived((data.items ?? []).map((stored: any, index: number) => ({
    item: { ...renderedOf(resolved, stored, index), ...stored },
    path: paths[index],
    index
  })))

  // the containers, each a panel of its own; contents point at a container's id, so it needs one
  const containers = $derived(entries.filter(({ item }) => item.container && item.id))
  const containerIds = $derived(new Set(containers.map(({ item }) => item.id)))

  /** The container an item is in, or null when it's loose: no parentId, or one naming no container here. */
  function parentOf(item: any): string | null {
    return item.parentId && containerIds.has(item.parentId) ? item.parentId : null
  }

  const loose = $derived(entries.filter(({ item }) => !parentOf(item)))
  const contentsOf = (id: string) => entries.filter(({ item }) => parentOf(item) === id)

  // the search field, once there are many items: it covers Equipment and every container, and leaves
  // out the containers with nothing found in them. The weights take every item, shown or not
  let searchText = $state('')
  const searchable = $derived(entries.length >= searchableFrom)
  const search = $derived(searchable ? searchText.trim() : '')
  /** Those of a list the search finds; the one being edited stays, whatever it's renamed to. */
  const found = (list: Entry[]) => (search ? list.filter(({ item, path }) => isEditing(path) || matches(item.name, search)) : list)
  const shownLoose = $derived(found(loose))
  const shownContainers = $derived(containers
    .map((container) => ({ container, contents: found(contentsOf(container.item.id)) }))
    .filter(({ contents }) => !search || contents.length))

  /** Shows every item again: before one is added, which the search could hide. */
  const showAll = () => (searchText = '')
  // the weight of each container's contents, as the transform adds it up (not a container's inside it)
  const contentsWeight = $derived(new Map<string, number>((view.items?.container ?? []).map((container: any) => [container.id, container.contentsWeight ?? 0])))
  const pounds = (weight: number) => Math.round(weight * 100) / 100

  // what the character can carry, by its Strength and size: marked when the total is over it, with
  // no penalty (the SRD's Speed 5 ft. is for dragging, lifting and pushing more)
  const capacity = $derived(carryingCapacity(Number(view.abilities?.str?.value ?? 10) || 10, view.species?.size ?? view.race?.size))
  const carried = $derived(pounds(view.items?.weight ?? 0))

  /** A container's name, with the container it's in: "Pouch (in Backpack)". */
  function containerTitle(item: any) {
    const parent = containers.find(({ item: container }) => container.id === parentOf(item))
    return parent ? tf('Character.InContainer', { name: nameOf(item), container: nameOf(parent.item) }) : nameOf(item)
  }

  /** Where an item can go: Equipment or a container, never the one it's in, itself or one inside it. */
  function destinations(item: any): Entry[] {
    const inside = new Set<string>(item.container && item.id ? [item.id] : [])
    for (let grew = inside.size > 0; grew;) {
      grew = false
      for (const { item: container } of containers) {
        const parent = parentOf(container)
        if (!inside.has(container.id) && parent && inside.has(parent)) {
          inside.add(container.id)
          grew = true
        }
      }
    }
    return containers.filter(({ item: container }) => !inside.has(container.id) && container.id !== parentOf(item))
  }

  /** Moves an item where its menu says: into a container (no longer equipped) or loose. */
  function move(entry: Entry, event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    const target = menu.value
    menu.value = ''
    if (!target) return
    change(character, (data: any) => {
      const item = data.items?.find((stored: any) => entry.item.id && stored.id === entry.item.id) ?? data.items?.[entry.index]
      if (!item) return
      if (target === 'loose') {
        delete item.parentId
      } else {
        item.parentId = target
        // a container's contents are never in use (views/transforms/character.json)
        delete item.equipped
      }
    })
  }

  /** Removes an item; a container's contents stay, loose. */
  function remove(entry: Entry) {
    const { id, container } = entry.item
    if (!container || !id) {
      character.remove(entry.path)
      return
    }
    change(character, (data: any) => {
      data.items = (data.items ?? []).filter((stored: any) => stored.id !== id)
      for (const stored of data.items) {
        if (stored.parentId === id) delete stored.parentId
      }
    })
  }

  // a creature can be attuned to three magic items at most (SRD, Attunement)
  const attunementLimit = 3
  // the items that need attunement, attuned or not, wherever they're carried
  const attunable = $derived(entries.filter(({ item }) => item.attunement))
  const attuned = $derived(attunable.filter(({ item }) => item.attuned))
  const unattuned = $derived(attunable.filter(({ item }) => !item.attuned))
  const freeSlots = $derived(Math.max(0, attunementLimit - attuned.length))

  // the items opened to show their description and charges, by path
  const opened = openedRows()

  /** Attunes the item an empty slot's menu picked, and resets the menu. */
  function attune(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    const path = menu.value
    menu.value = ''
    if (path) set(character, `${path}.attuned`, true)
  }
</script>

<!-- the items of Equipment or of one container; a container's contents have no Equipped column,
     since nothing in a container is worn or held -->
{#snippet itemTable(list: Entry[], inContainer: boolean)}
  <div class="table-responsive">
    <table class="items">
      <thead>
        <tr>
          {#if !inContainer}
            <th class="check" title={t('Character.Equipped')}>{t('Character.EquippedShort')}</th>
          {/if}
          <th>{t('Common.Name')}</th>
          <th class="narrow">{t('Character.QuantityShort')}</th>
          <th class="narrow">{t('Common.Weight')}</th>
          <th class="narrow"></th>
        </tr>
      </thead>
      <!-- an item per tbody: its row, then its description and charges when opened, in a row of
           their own so the item's row doesn't move; the rows are striped by item -->
      {#each list as entry (rowKey(entry.path))}
        {@const item = entry.item}
        {@const targets = destinations(item)}
        {@const masterable = !!item.mastery && !inContainer && ['weapon', 'meleeWeapon', 'rangedWeapon'].includes(item.type)}
        {@const expandable = !!(item.descrHTML?.trim() || item.charges || masterable || givenBonuses(item, data).length)}
        {@const open = expandable && opened.has(entry.path)}
        {@const editing = isEditing(entry.path)}
        <tbody class:editing>
          <tr class:equipped={!inContainer && item.equipped} class:open>
            {#if !inContainer}
              <td class="check">
                <input type="checkbox" aria-label={t('Character.Equipped')} use:EP.field={{ store: character, path: `${entry.path}.equipped` }}>
              </td>
            {/if}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
            <td class="name" class:expandable onclick={expandable ? (event) => opened.fromClick(event, entry.path) : undefined}>
              <div class="name-line">
                <div>
                  <strong><Reference entry={item} /></strong>
                  <small>{properties(item.type ? label('ItemType', item.type) : '', item.rarity && item.rarity !== 'common' ? label('ItemRarity', item.rarity) : '', item.attunement ? t(item.attuned ? 'Character.AttunedLabel' : 'Item.RequiresAttunement') : '', item.charges ? tf('Character.ChargesShort', { left: item.charges - (item.chargesUsed ?? 0), count: item.charges }) : '')}</small>
                </div>
                {#if expandable}
                  <ExpandToggle {open} name={item.name} ontoggle={() => opened.toggle(entry.path)} />
                {/if}
              </div>
            </td>
            <td class="narrow">
              <!-- library copies come without a quantity: one -->
              <input type="number" class="quantity" min="0" placeholder="1" aria-label={t('Common.Quantity')} use:EP.field={{ store: character, path: `${entry.path}.quantity` }}>
            </td>
            <td class="narrow">{item.weight ? inPounds(item.weight) : '—'}</td>
            <td class="narrow">
              <div class="row-actions">
                {#if targets.length || inContainer}
                  <!-- an icon with the menu laid over it, unseen: a tap opens the system's menu -->
                  <span class="move" title={tf('Character.MoveItem', { name: item.name ?? '' })}>
                    <!-- the icon: Lucide's folder-input (ISC) -->
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1" />
                      <path d="M2 13h10" />
                      <path d="m9 16 3-3-3-3" />
                    </svg>
                    <select aria-label={tf('Character.MoveItem', { name: item.name ?? '' })} onchange={(event) => move(entry, event)}>
                      <option value="">{t('Character.MoveTo')}</option>
                      {#if inContainer}
                        <option value="loose">{t('Character.Equipment')}</option>
                      {/if}
                      {#each targets as target (target.path)}
                        <option value={target.item.id}>{nameOf(target.item)}</option>
                      {/each}
                    </select>
                  </span>
                {/if}
                <EditButton name={item.name} path={entry.path} {editing} />
                <RemoveButton name={item.name} onremove={() => remove(entry)} />
              </div>
            </td>
          </tr>
          {#if editing}
            <tr class="detail"><td colspan={inContainer ? 4 : 5}><ItemForm {character} {item} path={entry.path} /></td></tr>
          {:else if open}
            <tr class="detail">
              {#if !inContainer}<td></td>{/if}
              <td colspan="4">
                {#if item.charges}
                  <div class="charges-line">
                    <Charges {character} {item} path={entry.path} />
                    <!-- Recharge rolls the dice in the recharge text and gives back that many -->
                    {#if rechargeDice(item.recharge) && item.chargesUsed}
                      <button class="outline small" onclick={() => rechargeItem(character, item, entry.path)}>{t('Character.Recharge')}</button>
                    {/if}
                  </div>
                {/if}
                <!-- the weapon's mastery property, used once the character has mastered it (the attack row shows it) -->
                {#if masterable}
                  <label class="mastered">
                    <input type="checkbox" use:EP.field={{ store: character, path: `${entry.path}.mastered` }}>
                    {tf('Character.MasteredLabel', { mastery: label('ItemMastery', item.mastery) })}
                  </label>
                {/if}
                <!-- what it gives the character while it's in use -->
                <BonusLine {snapshot} owner={item} />
                <Markdown html={item.descrHTML} />
              </td>
            </tr>
          {/if}
        </tbody>
      {:else}
        <tbody>
          <tr><td colspan={inContainer ? 4 : 5} class="empty">{t(inContainer ? 'Character.ContainerEmpty' : 'Character.NothingCarried')}</td></tr>
        </tbody>
      {/each}
    </table>
  </div>
{/snippet}

<section class="box currency">
  <h3>{t('Character.Currency')}</h3>
  <div class="coins">
    {#each coins as coin}
      <label>
        <span class="label">{t(`Common.Currency.${coin}`)}</span>
        <input type="number" min="0" placeholder="0" use:EP.field={{ store: character, path: `data.currency.${coin}` }}>
      </label>
    {/each}
  </div>
</section>

<!-- attunement as three slots, the rules' limit; only once an item needs it. An empty slot's menu
     offers the items that need attunement; more than three attuned (set in the form) are all
     listed, the extra ones marked -->
{#if attunable.length}
  <section class="box attunement">
    <div class="box-header">
      <h3>{t('Character.Attunement')}</h3>
      <span class="summary" class:over={attuned.length > attunementLimit}>{tf('Character.AttunedCount', { count: attuned.length })}</span>
    </div>
    <ol class="slots">
      {#each attuned as { item, path }, index (path)}
        <li class:over={index >= attunementLimit}>
          <strong><Reference entry={item} /></strong>
          <button class="outline small" onclick={() => set(character, `${path}.attuned`, false)}>{t('Character.EndAttunement')}</button>
        </li>
      {/each}
      {#each Array.from({ length: freeSlots }) as _, index (index)}
        <li class="free">
          {#if unattuned.length}
            <select aria-label={t('Character.AttuneItem')} onchange={attune}>
              <option value="">{t('Character.AttuneItem')}</option>
              {#each unattuned as { item, path } (path)}
                <option value={path}>{nameOf(item)}</option>
              {/each}
            </select>
          {:else}
            <span class="empty">{t('Character.EmptySlot')}</span>
          {/if}
        </li>
      {/each}
    </ol>
    {#if attuned.length > attunementLimit}
      <p class="hint over">{t('Character.AttunementOver')}</p>
    {/if}
  </section>
{/if}

<section class="box">
  <div class="box-header">
    <h3>{t('Character.Equipment')}</h3>
    <HeaderButton icon="library" title={t('Character.AddItem')} onclick={() => { showAll(); addFromLibrary(character, 'data.items', 'Item', copyKeys.Item) }} />
    <HeaderButton icon="new" title={t('Character.NewItem')} onclick={() => { showAll(); addBlank(character, 'data.items', { quantity: 1 }) }} />
  </div>
  <p class="summary"><span class:over={carried > capacity} title={carried > capacity ? t('Character.OverCapacity') : undefined}>{tf('Character.TotalWeightOf', { weight: carried, capacity })}</span></p>
  {#if searchable}
    <ListFilter bind:text={searchText} title={t('Character.SearchItems')} />
  {/if}
  {#if !search || shownLoose.length}
    {@render itemTable(shownLoose, false)}
  {:else if !shownContainers.length}
    <p class="empty">{t('Character.NothingFound')}</p>
  {/if}
</section>

<!-- each container's contents, with their weight against its capacity -->
{#each shownContainers as { container, contents } (container.path)}
  {@const weight = pounds(contentsWeight.get(container.item.id) ?? 0)}
  {@const capacity = container.item.capacity}
  <section class="box container">
    <div class="box-header">
      <h3>{containerTitle(container.item)}</h3>
      <HeaderButton icon="library" title={t('Character.AddItem')} onclick={() => { showAll(); addToContainer(character, container.item.id) }} />
      <HeaderButton icon="new" title={t('Character.NewItem')} onclick={() => { showAll(); addBlank(character, 'data.items', { quantity: 1, parentId: container.item.id }) }} />
    </div>
    <p class="summary">
      <span class:over={capacity && weight > capacity}>{capacity ? tf('Character.ContainerWeightOf', { weight, capacity }) : tf('Character.ContainerWeight', { weight })}</span>{#if container.item.ignoreWeight}{' · '}{t('Character.IgnoresWeight')}{/if}
    </p>
    {@render itemTable(contents, true)}
  </section>
{/each}
