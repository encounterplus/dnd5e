<script lang="ts">
  import type { CharacterData } from '../../../../cache/schemas/character'
  import { entryPaths, renderedOf, sheetList, type Character, type CharacterSnapshot } from '../lib/character'
  import { change } from '../lib/change'
  import { isEditing, rowKey } from '../lib/editing.svelte'
  import { bonusProblem, bonusText } from '../lib/bonuses'
  import { label, nameOf, t, tf } from '../lib/labels'
  import { addBlank, addBlankFeature, addFromLibrary, addGrantedSpell, copyKeys, subclassesOf } from '../lib/library'
  import { dialogs } from '../lib/dialogs.svelte'
  import { abilities, ignoresModifiers } from '../lib/rules'
  import EditButton from '../lib/EditButton.svelte'
  import HeaderButton from '../lib/HeaderButton.svelte'
  import Markdown from '../lib/Markdown.svelte'
  import Reference from '../lib/Reference.svelte'
  import RemoveButton from '../lib/RemoveButton.svelte'
  import BonusForm from './BonusForm.svelte'
  import BonusLine from './BonusLine.svelte'
  import EntryBonuses from './EntryBonuses.svelte'
  import FeatureForm from './FeatureForm.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const view = $derived(snapshot.view.data)
  const species = $derived(view.species?.name ? view.species : view.race)

  // the character's own modifiers, as stored
  const bonuses = $derived(snapshot.model.modifiers ?? [])
  const bonusPaths = $derived(entryPaths('modifiers', bonuses))

  /**
   * Each class with the features it has reached (and the one whose form is open, whatever level it's
   * given there), each with its stored index (where its choice is
   * written) and its options. The transform renders every class's features in one list, class by
   * class (sheet.classFeatures), so each class takes as many as it stores; their options likewise
   * (sheet.classFeatureOptions).
   */
  const classes = $derived.by(() => {
    const rendered = sheetList(snapshot, 'classFeatures')
    const allOptions = optionsOf((data.classes ?? []).flatMap((entry) => entry.features ?? []), sheetList(snapshot, 'classFeatureOptions'))
    let start = 0
    return (data.classes ?? []).map((entry, classIndex) => {
      const stored = entry.features ?? []
      const paths = entryPaths(`data.classes[${classIndex}].features`, stored)
      const features = stored.map((feature, index) => ({
        feature: { ...feature, textHTML: renderedOf(rendered, feature, start + index)?.textHTML },
        index,
        path: paths[index],
        options: allOptions[start + index] ?? []
      }))
      start += stored.length
      return { entry, classIndex, features: features.filter(({ feature, path }) => (feature.level ?? 1) <= (entry.level ?? 1) || isEditing(path)) }
    })
  })

  /**
   * Each trait's or feat's options, with their text as HTML. The transform renders every trait's
   * options in one list, trait by trait (sheet.traitOptions, sheet.featOptions), so each takes as
   * many as it stores.
   */
  function optionsOf(owners: any[] | undefined, rendered: any[]) {
    let start = 0
    return (owners ?? []).map((owner) => {
      const stored: any[] = owner?.options ?? []
      const options = stored.map((option, index) => ({ ...option, textHTML: rendered[start + index]?.name === option.name ? rendered[start + index].textHTML : undefined }))
      start += stored.length
      return options
    })
  }

  // the library's subclasses of each class, by class name (loaded once per name): the subclass menu
  let subclasses = $state<Record<string, string[]>>({})
  $effect(() => {
    for (const entry of data.classes ?? []) {
      const name = entry.name ?? ''
      if (name && !(name in subclasses)) {
        subclasses[name] = []
        subclassesOf(name).then((names) => { subclasses[name] = names })
      }
    }
  })

  /** A class's subclass menu: the library's, and the stored one when the library lacks it (homebrew). */
  function subclassChoices(entry: { name?: string, subclass?: string }) {
    const names = [...(subclasses[entry.name ?? ''] ?? [])]
    if (entry.subclass && !names.includes(entry.subclass)) names.push(entry.subclass)
    return names
  }

  /** Writes the picked subclass on the class copy, or none. Its features are picked in the features picker. */
  function setSubclass(classIndex: number, event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value
    if (value) character.set(`data.classes[${classIndex}].subclass`, value).catch(() => {})
    else character.remove(`data.classes[${classIndex}].subclass`).catch(() => {})
  }

  const traitOptions = $derived(optionsOf(data.species?.traits, sheetList(snapshot, 'traitOptions')))
  const traitPaths = $derived(entryPaths('data.species.traits', data.species?.traits))
  const featPaths = $derived(entryPaths('data.feats', data.feats))
  const featOptions = $derived(optionsOf(data.feats, sheetList(snapshot, 'featOptions')))

  /** A trait, feat or class feature that is a choice: its options, the chosen one's index (-1 for none), and where it's stored. */
  interface Choice {
    name: string
    options: any[]
    path: string
    /** The trait, feat or class feature in a draft of the data, for `change`. */
    owner: (draft: CharacterData) => { options?: { chosen?: boolean }[] } | undefined
    /**
     * It grants spells, itself or through an option: its spellcasting ability is asked for (not a
     * class feature's: its spells are cast with the class's ability).
     */
    casts: boolean
    spellcastingAbility?: string
    /**
     * Spells can be added from the sheet: every feat (Magic Initiate's picks), a trait once it
     * grants spells, a class feature with a spell to pick (Mystic Arcanum: spellLevel).
     */
    addsSpells: boolean
    /** The level of the spell a class feature has the player pick (Mystic Arcanum: 6). */
    spellLevel?: number
    /** The names of the spells it grants now: its own (those added here among them) and the chosen option's. */
    spells: string[]
    /** Several options can be chosen (Metamagic): checkboxes rather than a menu. */
    multiple: boolean
  }

  function choiceOf(owner: any, options: any[], path: string, find: Choice['owner'], kind: 'trait' | 'feat' | 'feature' = 'trait'): Choice {
    const feature = kind === 'feature'
    const casts = !feature && (!!owner?.spells?.length || options.some((option) => option.spells?.length))
    return {
      name: owner?.name ?? '', options, path, owner: find, casts,
      spellcastingAbility: feature ? undefined : owner?.spellcastingAbility,
      addsSpells: feature ? owner?.spellChoice != null : (kind === 'feat' || casts || !!owner?.spellcastingAbility),
      spellLevel: feature && owner?.spellChoice != null ? Number(owner.spellChoice) : undefined,
      multiple: !!owner?.multipleChoice,
      spells: [...(owner?.spells ?? []), ...options.filter((option) => option.chosen).flatMap((option) => option.spells ?? [])]
        .map((spell: any) => spell?.name)
        .filter(Boolean)
    }
  }

  /** Picks or unpicks one option of a choice that allows several. */
  function toggle(choice: Choice, index: number, event: Event) {
    const checked = (event.currentTarget as HTMLInputElement).checked
    change(character, (draft) => {
      const option = choice.owner(draft)?.options?.[index]
      if (!option) return
      if (checked) option.chosen = true
      else delete option.chosen
    })
  }

  /** Picks one option of a choice by its index, or none: one is chosen at a time. */
  function choose(choice: Choice, event: Event) {
    const index = Number((event.currentTarget as HTMLSelectElement).value)
    change(character, (draft) => {
      choice.owner(draft)?.options?.forEach((option, at) => {
        if (at === index) option.chosen = true
        else delete option.chosen
      })
    })
  }

  /** Sets the ability a trait's or feat's spells are cast with, or none. */
  function setAbility(choice: Choice, event: Event) {
    const value = (event.currentTarget as HTMLSelectElement).value
    if (value) character.set(`${choice.path}.spellcastingAbility`, value).catch(() => {})
    else character.remove(`${choice.path}.spellcastingAbility`).catch(() => {})
  }

  /** `Not chosen`, or the chosen options' names: the line beside a choice's name. */
  function choiceDetail(options: any[]) {
    if (!options.length) return undefined
    const names = options.filter((option) => option.chosen).map((option) => option.name)
    return names.length ? names.join(', ') : t('Character.NotChosen')
  }
</script>

<!-- a feature that can be edited: the feature, its pencil and remove button, and its form under it
     while it's open -->
{#snippet editable(path: string, kind: 'feature' | 'trait' | 'feat', name: string | undefined, html: string | undefined, detail?: string, choice?: Choice, reference?: string, owner?: any)}
  {@const editing = isEditing(path)}
  <div class="entry">
    <div class="feat-row">
      {@render feature(name, html, detail, choice, reference, owner)}
      <div class="row-actions">
        <EditButton {name} {path} {editing} />
        <RemoveButton {name} onremove={() => character.remove(path)} />
      </div>
    </div>
    {#if editing}<FeatureForm {character} {path} {kind} />{/if}
  </div>
{/snippet}

<!-- a feature: its name, opened for what it gives (`owner`, as stored), its text, and a choice's
     controls when it is one -->
{#snippet feature(name: string | undefined, html: string | undefined, detail?: string, choice?: Choice, reference?: string, owner?: any)}
  <details class="feature">
    <summary><strong><Reference entry={{ name, reference }} /></strong>{#if detail}<small class:open-choice={choice && ((choice.options.length && !choice.options.some((option) => option.chosen)) || (choice.spellLevel != null && !choice.spells.length))}>{detail}</small>{/if}</summary>
    {#if owner}<BonusLine {snapshot} {owner} />{/if}
    <Markdown {html} />
    {#if choice}{@render controls(choice)}{/if}
  </details>
{/snippet}

<!-- a trait's, feat's or class feature's choice: a menu of its options (another can be picked, or
     none) with the chosen one's text, or checkboxes when several can be chosen (Metamagic), the
     chosen ones' text under them; the ability its spells are cast with, once it grants any; Add Spell on a
     feat (Magic Initiate's picks) or a trait that grants spells (the Spells tab lists them under
     Granted Spells; the form adds them to any other) -->
{#snippet controls(choice: Choice)}
  {@const chosen = choice.options.findIndex((option) => option.chosen)}
  {#if choice.options.length && choice.multiple}
    <div class="choice choice-multiple">
      <fieldset aria-label={tf('Character.ChoiceOf', { name: choice.name })}>
        {#each choice.options as option, index}
          <label><input type="checkbox" checked={!!option.chosen} onchange={(event) => toggle(choice, index, event)}> {option.name}</label>
        {/each}
      </fieldset>
      {#each choice.options.filter((option) => option.chosen) as option}
        <div class="choice-option"><strong>{option.name}.</strong> <Markdown html={option.textHTML ?? option.text} /></div>
      {/each}
    </div>
  {:else if choice.options.length}
    <div class="choice">
      <select aria-label={tf('Character.ChoiceOf', { name: choice.name })} value={String(chosen)} onchange={(event) => choose(choice, event)}>
        <option value="-1">{chosen < 0 ? t('Character.Choose') : t('Common.None')}</option>
        {#each choice.options as option, index}
          <option value={String(index)}>{option.name}</option>
        {/each}
      </select>
      {#if chosen >= 0}
        <Markdown html={choice.options[chosen].textHTML ?? choice.options[chosen].text} />
      {/if}
    </div>
  {/if}
  {#if choice.spells.length}
    <p class="choice-spells"><span class="label">{t('Entity.Spell.many')}</span> {choice.spells.join(', ')}</p>
  {/if}
  {#if choice.casts || choice.spellcastingAbility || choice.addsSpells}
  <div class="choice-actions">
    {#if choice.casts || choice.spellcastingAbility}
      <label>
        <span class="label">{t('Trait.SpellcastingAbility')}</span>
        <select aria-label={tf('Character.SpellcastingAbilityOf', { name: choice.name })} value={choice.spellcastingAbility ?? ''} onchange={(event) => setAbility(choice, event)}>
          <option value="">—</option>
          {#each abilities as ability}
            <option value={ability}>{label('Ability', ability)}</option>
          {/each}
        </select>
      </label>
    {/if}
    {#if choice.addsSpells}
      <!-- a class feature's pick (Mystic Arcanum) is cast only with its own use -->
      <button class="outline small" title={choice.spellLevel != null ? tf('Character.AddSpellOfLevel', { name: choice.name, level: choice.spellLevel }) : tf('Character.AddSpellTo', { name: choice.name })}
        onclick={() => addGrantedSpell(character, choice.path, choice.spellLevel != null ? { castWith: 'uses' } : undefined)}>{t('Character.AddSpell')}</button>
    {/if}
  </div>
  {/if}
{/snippet}

{#if ignoresModifiers(snapshot)}<p class="hint modifiers-ignored">{t('Character.ModifiersIgnored')}</p>{/if}

<!-- each class: its name, its subclass menu (the library's subclasses of it) and the features
     picker; then the features it has reached -->
{#each classes as { entry, classIndex, features }}
  <section class="box">
    <div class="box-header class-header">
      <h3><Reference {entry} /></h3>
      <select class="subclass" aria-label={tf('Character.SubclassOf', { name: entry.name ?? '' })} value={entry.subclass ?? ''} onchange={(event) => setSubclass(classIndex, event)}>
        <option value="">{entry.subclass ? t('Common.None') : t('Character.ChooseSubclass')}</option>
        {#each subclassChoices(entry) as name}
          <option value={name}>{name}</option>
        {/each}
      </select>
      <HeaderButton icon="pick" title={tf('Character.FeaturesOf', { name: entry.name ?? '' })} opens="dialog" onclick={() => { dialogs.classIndex = classIndex; dialogs.open = 'features' }} />
      <HeaderButton icon="new" title={t('Character.NewFeature')} onclick={() => addBlankFeature(character, classIndex)} />
    </div>
    {#each features as { feature: item, index, path, options } (rowKey(path))}
      {@const choice = options.length || item.spellChoice != null || item.spells?.length ? choiceOf(item, options, path, (draft) => draft.classes?.[classIndex]?.features?.[index] as any, 'feature') : undefined}
      <!-- a spell to pick (Mystic Arcanum) shows Not chosen until one is added -->
      {@const picked = choiceDetail(options) ?? (item.spellChoice != null && !item.spells?.length ? t('Character.NotChosen') : undefined)}
      {@render editable(path, 'feature', item.name, item.textHTML ?? item.text, [tf('Character.LevelN', { level: item.level ?? 1 }), picked].filter(Boolean).join(' · '), choice, undefined, item)}
    {:else}
      <p class="empty">{t('Character.NoFeatures')}</p>
    {/each}
  </section>
{/each}

{#if species?.name}
  <section class="box">
    {#if view.species?.name}
      <div class="box-header">
        <h3><Reference entry={species} /></h3>
        <HeaderButton icon="new" title={t('Character.NewTrait')} onclick={() => addBlank(character, 'data.species.traits')} />
      </div>
      {#each data.species?.traits ?? [] as item, index (rowKey(traitPaths[index]))}
        {@const options = traitOptions[index] ?? []}
        {@const choice = choiceOf(item, options, traitPaths[index], (draft) => draft.species?.traits?.[index])}
        {@render editable(traitPaths[index], 'trait', item.name, renderedOf(view.species.traits ?? [], item, index)?.textHTML ?? item.text, choiceDetail(options), choice, undefined, item)}
      {:else}
        <p class="empty">{t('Character.NoFeatures')}</p>
      {/each}
      <!-- the species' own, only when it has any (older content): new ones go on a trait -->
      {#if data.species?.modifiers?.length}<EntryBonuses {character} path="data.species" adds={false} />{/if}
    {:else}
      <!-- a 2014 race kept from before: shown as it is -->
      <h3><Reference entry={species} /></h3>
      {#each species.traits ?? [] as item}
        {@render feature(item.name, item.textHTML ?? item.text)}
      {:else}
        <p class="empty">{t('Character.NoFeatures')}</p>
      {/each}
    {/if}
  </section>
{/if}

{#if view.background?.name}
  <section class="box">
    <h3><Reference entry={view.background} /></h3>
    {#each view.background.entries ?? [] as item}
      {@render feature(item.name, item.textHTML ?? item.text)}
    {/each}
    {#if !view.background.entries?.length}<Markdown html={view.backgroundHTML} />{/if}
  </section>
{/if}

<section class="box">
  <div class="box-header">
    <h3>{t('Character.Feats')}</h3>
    <HeaderButton icon="library" title={t('Character.AddFeat')} onclick={() => addFromLibrary(character, 'data.feats', 'Feat', copyKeys.Feat)} />
    <HeaderButton icon="new" title={t('Character.NewFeat')} onclick={() => addBlank(character, 'data.feats')} />
  </div>
  {#each data.feats ?? [] as feat, index (rowKey(featPaths[index]))}
    {@const options = featOptions[index] ?? []}
    {@const choice = choiceOf(feat, options, featPaths[index], (draft) => draft.feats?.[index], 'feat')}
    {@render editable(featPaths[index], 'feat', feat.name, renderedOf(view.feats ?? [], feat, index)?.descrHTML, choiceDetail(options), choice, feat.reference, feat)}
  {:else}
    <p class="empty">{t('Character.NoFeats')}</p>
  {/each}
</section>

<!-- the character's own bonuses (a blessing, a curse, a lasting spell's effect): its modifiers, turned
     on and off here, each with its form under it. One that changes nothing says why; a global one,
     which doesn't count on the character itself, can be made to -->
<section class="box bonuses">
  <div class="box-header">
    <h3>{t('Character.Bonuses')}</h3>
    <HeaderButton icon="new" title={t('Character.NewBonus')} onclick={() => addBlank(character, 'modifiers', { enabled: true, mode: 'add', scope: 'self' })} />
  </div>
  {#each bonuses as bonus, index (bonusPaths[index])}
    {@const path = bonusPaths[index]}
    {@const editing = isEditing(path)}
    {@const problem = bonusProblem(bonus, data)}
    <div class="entry">
      <div class="feat-row">
        <div class="bonus">
          <label>
            <input type="checkbox" use:EP.field={{ store: character, path: `${path}.enabled` }}>
            <strong>{nameOf(bonus)}</strong>
          </label>
          {#if bonusText(bonus)}<small>{bonusText(bonus)}</small>{/if}
          {#if problem && !(editing && problem.kind === 'incomplete')}<small class="over">{problem.text}</small>{/if}
          {#if problem?.kind === 'scope'}
            <button class="outline small" onclick={() => character.set(`${path}.scope`, 'self').catch(() => {})}>{t('Character.BonusMakeCount')}</button>
          {/if}
        </div>
        <div class="row-actions">
          <EditButton name={bonus.name} {path} {editing} />
          <RemoveButton name={bonus.name} onremove={() => character.remove(path)} />
        </div>
      </div>
      {#if editing}<BonusForm {character} {path} />{/if}
    </div>
  {:else}
    <p class="empty">{t('Character.NoBonuses')}</p>
  {/each}
</section>
