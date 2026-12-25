<script lang="ts">
  import type { Character } from '../lib/character'
  import { modeName, modes, onlyAdds, targetGroups, targetOf, type Mode } from '../lib/bonuses'
  import { t } from '../lib/labels'
  import EnumField from '../lib/EnumField.svelte'
  import Field from '../lib/Field.svelte'

  // The fields of a bonus, the character's own or an item's: a modifier, with names in place of the
  // paths. Other has the path typed; the scope isn't asked for, since only one counts (lib/bonuses
  // `scopeOf`). An item's has no name field: without one it goes by the item's.
  let { character, path, named = true }: { character: Character, path: string, named?: boolean } = $props()

  const bonus = $derived.by<Partial<EPModifier>>(() => {
    void $character
    return character.get(path) ?? {}
  })
  const target = $derived(targetOf(bonus.attribute))

  // Other was picked: the path's field stays while it's empty or names a target of the menu
  let other = $state(false)
  const byPath = $derived(other || (!!bonus.attribute && !target))

  // dice and a list's entries are only ever added; a mode the menu lacks is listed while it's stored
  const offered = $derived.by(() => {
    const list: Mode[] = onlyAdds(target) ? ['add'] : modes
    return bonus.mode && !list.includes(bonus.mode) ? [...list, bonus.mode] : list
  })

  function pickTarget(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    const picked = targetOf(menu.value)
    other = menu.value === 'other'
    if (other) return
    if (!picked) {
      character.remove(`${path}.attribute`).catch(() => {})
      return
    }
    // the way this one is usually changed, unless the player chose another way than the last one's
    const ops: EPOp[] = [{ op: 'set', path: `${path}.attribute`, value: picked.path }]
    if (onlyAdds(picked) || (bonus.mode ?? 'add') === (target?.mode ?? 'add')) ops.push({ op: 'set', path: `${path}.mode`, value: picked.mode ?? 'add' })
    // a key of one list is no value for another, nor for a number
    if (bonus.value && (picked.set !== target?.set || !picked.text !== !target?.text)) ops.push({ op: 'remove', path: `${path}.value` })
    character.apply(ops).catch(() => { menu.value = target?.path ?? '' })
  }

  function pickMode(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    character.set(`${path}.mode`, menu.value).catch(() => { menu.value = bonus.mode ?? 'override' })
  }
</script>

<div class="fields">
  {#if named}<Field {character} path={`${path}.name`} label={t('Common.Name')} />{/if}
  <label class="field target">
    <span class="label">{t('Character.BonusTarget')}</span>
    <select value={byPath ? 'other' : target?.path ?? ''} onchange={pickTarget}>
      <option value="">{t('Character.Choose')}</option>
      {#each targetGroups() as group (group.name)}
        <optgroup label={group.name}>
          {#each group.targets as { path, name, short } (path)}
            <option value={path}>{short ?? name}</option>
          {/each}
        </optgroup>
      {/each}
      <option value="other">{t('Common.Other')}</option>
    </select>
  </label>
  {#if byPath}
    <Field {character} path={`${path}.attribute`} label={t('Character.BonusPath')} placeholder="data.senses.darkvision" />
  {/if}
  <label class="field">
    <span class="label">{t('Common.Type')}</span>
    <select value={bonus.mode ?? 'override'} onchange={pickMode}>
      {#each offered as mode (mode)}
        <option value={mode}>{modeName(mode)}</option>
      {/each}
    </select>
  </label>
  {#if target?.set}
    <EnumField {character} path={`${path}.value`} label={t('Common.Value')} set={target.set} />
  {:else}
    <Field {character} path={`${path}.value`} label={t('Common.Value')} placeholder={target?.dice ? '1d4' : undefined} />
  {/if}
</div>
