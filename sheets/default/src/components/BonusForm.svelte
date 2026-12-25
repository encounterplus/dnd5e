<script lang="ts">
  import type { Character } from '../lib/character'
  import { modeName, modes, targetGroups, targetOf, type Mode } from '../lib/bonuses'
  import { t } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import Field from '../lib/Field.svelte'

  // The form of one of the character's own bonuses, open under its row: the entity's modifier, with
  // names in place of the paths. Other has the path typed; the scope isn't asked for, since only one
  // that isn't Global counts on the character.
  let { character, path }: { character: Character, path: string } = $props()

  const bonus = $derived.by<Partial<EPModifier>>(() => {
    void $character
    return character.get(path) ?? {}
  })
  const target = $derived(targetOf(bonus.attribute))

  // Other was picked: the path's field stays while it's empty or names a target of the menu
  let other = $state(false)
  const byPath = $derived(other || (!!bonus.attribute && !target))

  // dice are only ever added; a mode the menu lacks is listed while it's stored
  const offered = $derived.by(() => {
    const list: Mode[] = target?.dice ? ['add'] : modes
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
    if (picked.dice || (bonus.mode ?? 'add') === (target?.mode ?? 'add')) ops.push({ op: 'set', path: `${path}.mode`, value: picked.mode ?? 'add' })
    character.apply(ops).catch(() => { menu.value = target?.path ?? '' })
  }

  function pickMode(event: Event) {
    const menu = event.currentTarget as HTMLSelectElement
    character.set(`${path}.mode`, menu.value).catch(() => { menu.value = bonus.mode ?? 'override' })
  }
</script>

<EntryForm hint={t(target?.dice ? 'Character.BonusDiceHint' : 'Character.BonusFormHint')}>
  <div class="fields">
    <Field {character} path={`${path}.name`} label={t('Common.Name')} />
    <label class="field">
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
    <Field {character} path={`${path}.value`} label={t('Common.Value')} placeholder={target?.dice ? '1d4' : undefined} />
  </div>
</EntryForm>
