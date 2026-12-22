import type { Character } from './character'
import { edit } from './editing.svelte'

/**
 * Lets the user pick entries of an entity from the library and adds a copy of each to a list.
 * `keys` are the entry's data the copy keeps, as forms/character.json's `custom.map` names them.
 */
export async function addFromLibrary(character: Character, path: string, entity: string, keys: string[]) {
  const entries = await EP.pick({ entity, multiple: true })
  for (const entry of entries) {
    // one at a time: a refused copy reports through the store's error event, the others still go
    await character.embed(path, entry, keys).catch(() => {})
  }
}

/**
 * Lets the user pick items from the library and puts a copy of each into a container. `embed`
 * can't place a copy, so each is added at the end of the list (it resolves once the app has
 * answered, with the copy and its id in the model) and then given the container's id as its
 * `parentId`. An add the app refuses leaves the list as it was, and nothing is moved.
 */
export async function addToContainer(character: Character, containerId: string) {
  const entries = await EP.pick({ entity: 'Item', multiple: true })
  for (const entry of entries) {
    const before = character.model.data.items?.length ?? 0
    const added = await character.embed('data.items', entry, copyKeys.Item).then(() => true, () => false)
    const items = character.model.data.items ?? []
    const copy: any = items[items.length - 1]
    if (added && items.length > before && copy?.id) {
      await character.set(`data.items[${copy.id}].parentId`, containerId).catch(() => {})
    }
  }
}

/**
 * Adds an empty entry of the player's own to a list, at its end or at `index`, `value` what it starts
 * with, and opens its form. The app has answered once `insert` resolves, so the entry has its id.
 */
export async function addBlank(character: Character, list: string, value: Record<string, unknown> = {}, index?: number) {
  const added = await character.insert(list, { name: '', ...value }, index).then(() => true, () => false)
  if (added) edit(`${list}[${index ?? (character.get(list)?.length ?? 1) - 1}]`)
}

/**
 * Lets the user pick spells from the library and gives a species trait, a feat or a class feature
 * a copy of each, as a spell it grants (Magic Initiate's and Mystic Arcanum's picks), at `path`
 * (`data.feats[0]`), with `extra`'s keys (a Mystic Arcanum's `castWith: 'uses'`). What is sent is a
 * link: the app fills in the spell's values, since the list declares `copyFrom`
 * (schemas/partials/common.json GrantedSpell). A leveled spell can be cast once without a slot per
 * Long Rest, as every SRD trait and feat that grants one has it; the form changes that.
 */
export async function addGrantedSpell(character: Character, path: string, extra?: Record<string, unknown>) {
  const picked = await EP.pick({ entity: 'Spell', multiple: true })
  if (!picked.length) return
  const found = await EP.query({ entity: 'Spell', ids: picked.map((entry) => entry.id), keys: ['data.level'], limit: 200 })
    .then((result) => result.entries, () => [] as EPEntry[])
  for (const entry of picked) {
    // without its level (the query failed) there's no telling a cantrip, cast at will: left out
    const spell = found.find((each) => each.id === entry.id)
    if (!spell) continue
    const link: Record<string, unknown> = { name: entry.name, reference: entry.reference }
    if (Number((spell.data as Record<string, any> | undefined)?.level ?? 0) > 0) link.limitedUse = { maxUses: '1', resetOn: 'longRest' }
    // one at a time: a refused one reports through the store's error event, the others still go
    await character.insert(`${path}.spells`, { ...link, ...extra }).catch(() => {})
  }
}

/**
 * What each copy keeps of its library entry: the forms' `custom.map` keys, by entity
 * (forms/partials/character-items.json, character-spells.json, forms/character.json). Copies
 * hold their own values; nothing reads the library entry back. `descr` and `modifiers` are the
 * entry's own, beside its data.
 */
export const copyKeys = {
  Item: [
    'descr', 'modifiers',
    'type', 'typeDetail', 'rarity', 'attunement', 'attunementDetail', 'value', 'weight',
    'ac', 'acBonus', 'stealth', 'str',
    'properties', 'mastery', 'weaponCategory', 'dmg1', 'dmg2', 'dmgType', 'range',
    'attackBonus', 'damageBonus', 'hideAttack', 'extraDamage', 'extraDamageType', 'toolAbility', 'container', 'capacity', 'ignoreWeight', 'charges', 'recharge', 'actions', 'spells'
  ],
  Spell: [
    'descr',
    'level', 'school', 'activation', 'rangeType', 'range', 'rangeUnits', 'areaEffectShape',
    'areaEffectSize', 'components', 'componentsDetail', 'durationType', 'duration',
    'durationUnit', 'ritual', 'attackType', 'saveAbility', 'damage', 'damageType',
    'healing', 'higherLevelDamage', 'higherLevelHealing', 'extraDamage', 'extraDamageType',
    'higherLevelExtraDamage'
  ],
  Feat: ['descr', 'modifiers', 'actions', 'spells', 'options', 'multipleChoice', 'spellcastingAbility']
}

// CLASS FEATURES AND SUBCLASSES

/** Whether a subclass's `data.class` ("Cleric" or "Cleric|SRD-521", as the form's picker stores it) names the class. */
function ofClass(subclassClass: unknown, className: string) {
  const value = String(subclassClass ?? '')
  return !!className && (value === className || value.startsWith(`${className}|`))
}

/** The library's subclasses of a class, by name: what the class's subclass menu offers. */
export async function subclassesOf(className: string): Promise<string[]> {
  const result = await EP.query({ entity: 'Subclass', keys: ['data.class'], sort: 'name', limit: 200 }).catch(() => null)
  const names = (result?.entries ?? []).filter((entry) => ofClass((entry.data as any)?.class, className)).map((entry) => entry.name)
  return [...new Set(names)]
}

/** A feature the library offers a class: the class's own, or its subclass's (`subclass` names it). */
export interface LibraryFeature {
  feature: Record<string, any>
  subclass?: string
}

/**
 * The features the library offers a class copy: its class entry's (the one its reference points
 * at, else the first of its name), then its subclass's, when it names one the library has.
 */
export async function featuresFor(copy: { name?: string, reference?: string, subclass?: string }): Promise<LibraryFeature[]> {
  const name = copy.name ?? ''
  const classes = await EP.query({ entity: 'Class', where: { name }, keys: ['data.features'], limit: 20 }).catch(() => null)
  const entries = classes?.entries ?? []
  const entry = entries.find((each) => copy.reference && each.reference === copy.reference) ?? entries[0]
  const features: LibraryFeature[] = ((entry?.data as any)?.features ?? []).map((feature: any) => ({ feature }))
  if (copy.subclass) {
    const subclasses = await EP.query({ entity: 'Subclass', where: { name: copy.subclass }, keys: ['data.class', 'data.features'], limit: 20 }).catch(() => null)
    const subclass = (subclasses?.entries ?? []).find((each) => ofClass((each.data as any)?.class, name))
    for (const feature of (subclass?.data as any)?.features ?? []) features.push({ feature, subclass: copy.subclass })
  }
  return features
}

/** Whether a stored feature is the library's: the same name at the same level. */
export function sameFeature(a: { name?: string, level?: number }, b: { name?: string, level?: number }) {
  return (a.name ?? '').trim().toLowerCase() === (b.name ?? '').trim().toLowerCase() && (Number(a.level) || 1) === (Number(b.level) || 1)
}

/**
 * Gives a class copy a copy of a library feature (its actions and options with it, none of them
 * chosen), placed among the class's features by level. A subclass's feature keeps the subclass's
 * name in its `subclass`, as the form's picker writes it.
 */
export async function addClassFeature(character: Character, classIndex: number, { feature, subclass }: LibraryFeature) {
  const copy = JSON.parse(JSON.stringify(feature))
  if (subclass) copy.subclass = subclass
  await character.insert(`data.classes[${classIndex}].features`, copy, featurePlace(character, classIndex, Number(feature.level) || 1)).catch(() => {})
}

/** Where a feature of a level goes among a class's, which are by level: after its level's; undefined for the end. */
function featurePlace(character: Character, classIndex: number, level: number) {
  const stored: any[] = (character.model.data as any).classes?.[classIndex]?.features ?? []
  const index = stored.findIndex((each) => (Number(each.level) || 1) > level)
  return index < 0 ? undefined : index
}

/** Adds an empty feature of the player's own to a class, at the level the class has, and opens its form. */
export async function addBlankFeature(character: Character, classIndex: number) {
  const level = Number((character.model.data as any).classes?.[classIndex]?.level) || 1
  await addBlank(character, `data.classes[${classIndex}].features`, { level }, featurePlace(character, classIndex, level))
}

/** Takes a feature off a class copy, found by name and level when it's asked (the list may have moved). */
export async function removeClassFeature(character: Character, classIndex: number, feature: { name?: string, level?: number }) {
  const stored: any[] = (character.model.data as any).classes?.[classIndex]?.features ?? []
  const index = stored.findIndex((each) => sameFeature(each, feature))
  if (index >= 0) await character.remove(`data.classes[${classIndex}].features[${index}]`).catch(() => {})
}
