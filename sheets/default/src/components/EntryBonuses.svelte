<script lang="ts">
  import { entryPaths, type Character } from '../lib/character'
  import { bonusHint, bonusProblem, bonusText, scopeOf } from '../lib/bonuses'
  import { t, tf } from '../lib/labels'
  import HeaderButton from '../lib/HeaderButton.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import BonusFields from './BonusFields.svelte'

  // The bonuses of an item, a feature, a feat, a chosen option or the species: the modifiers it gives
  // the character, listed and edited as the character's own on the Features tab. In a form `title`
  // tells an option's from its feature's. The one being edited is kept here, since lib/editing holds
  // the form, which stays open around it. `ofClass`: a class feature's, whose values can read the class level.
  // `adds`: new ones can be added; the species' go on its traits.
  let { character, path, title = t('Character.Bonuses'), hint, ofClass = false, adds = true }: {
    character: Character, path: string, title?: string, hint?: string, ofClass?: boolean, adds?: boolean
  } = $props()

  const list = $derived(`${path}.modifiers`)
  const bonuses = $derived.by<EPModifier[]>(() => {
    void $character
    return character.get(list) ?? []
  })
  const paths = $derived(entryPaths(list, bonuses))
  const data = $derived($character!.model.data)

  let edited = $state<string | null>(null)

  async function add() {
    const added = await character.insert(list, { enabled: true, mode: 'add', scope: scopeOf(false) }).then(() => true, () => false)
    if (added) edited = paths.at(-1) ?? null
  }
</script>

<div class="bonuses-header">
  <h4>{title}</h4>
  {#if adds}<HeaderButton icon="new" title={t('Character.NewBonus')} onclick={add} />{/if}
</div>
{#each bonuses as bonus, index (paths[index])}
  {@const at = paths[index]}
  {@const editing = edited === at}
  {@const problem = bonusProblem(bonus, data, false)}
  {@const valueHint = bonusHint(bonus, ofClass)}
  {@const text = bonusText(bonus) || t('Character.NewBonus')}
  <div class="entry">
    <div class="feat-row">
      <div class="bonus">
        <label>
          <input type="checkbox" use:EP.field={{ store: character, path: `${at}.enabled` }}>
          <span>{text}</span>
        </label>
        {#if problem && !(editing && problem.kind === 'incomplete')}<small class="over">{problem.text}</small>{/if}
        {#if problem?.kind === 'scope'}
          <button class="outline small" onclick={() => character.set(`${at}.scope`, scopeOf(false)).catch(() => {})}>{t('Character.BonusMakeCount')}</button>
        {/if}
      </div>
      <div class="row-actions">
        <HeaderButton icon="edit" title={tf('Common.EditName', { name: text })} pressed={editing} onclick={() => { edited = editing ? null : at }} />
        <RemoveButton name={text} onremove={() => character.remove(at)} />
      </div>
    </div>
    {#if editing}
      <div class="bonus-fields">
        <BonusFields {character} path={at} named={false} />
        {#if valueHint}<small>{t(valueHint)}</small>{/if}
      </div>
    {/if}
  </div>
{/each}
{#if hint}<p class="hint">{hint}</p>{/if}
