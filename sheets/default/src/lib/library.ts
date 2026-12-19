import type { Character } from './character'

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
 * Lets the user pick spells from the library and gives a species trait or a feat a copy of each,
 * as a spell it grants (Magic Initiate's picks), at `path` (`data.feats[0]`). A granted spell is a
 * plain copy (schemas/partials/common.json GrantedSpell), not a reference `embed` could add, so
 * the copy is built here from the entry's data, with the keys the forms' spell `custom.map` copies.
 * A leveled spell can be cast once without a slot per Long Rest, as every SRD trait and feat that
 * grants one has it; the form changes that.
 */
export async function addGrantedSpell(character: Character, path: string) {
  const picked = await EP.pick({ entity: 'Spell', multiple: true })
  if (!picked.length) return
  const keys = copyKeys.Spell.filter((key) => key !== 'descr')
  const found = await EP.query({ entity: 'Spell', ids: picked.map((entry) => entry.id), keys: keys.map((key) => `data.${key}`), limit: 200 })
    .then((result) => result.entries, () => [] as EPEntry[])
  for (const entry of picked) {
    // without its values (the query failed) a spell would be a cantrip without a school: left out
    const data = found.find((each) => each.id === entry.id)?.data as Record<string, any> | undefined
    if (!data) continue
    const copy: Record<string, unknown> = { name: entry.name, reference: entry.reference }
    for (const key of keys) {
      if (data[key] !== undefined && data[key] !== null) copy[key] = data[key]
    }
    if (Number(copy.level ?? 0) > 0) copy.limitedUse = { maxUses: 1, resetOn: 'longRest' }
    // one at a time: a refused copy reports through the store's error event, the others still go
    await character.insert(`${path}.spells`, copy).catch(() => {})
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
    'attackBonus', 'damageBonus', 'container', 'capacity', 'ignoreWeight', 'charges', 'recharge', 'actions', 'spells'
  ],
  Spell: [
    'descr',
    'level', 'school', 'activation', 'rangeType', 'range', 'rangeUnits', 'areaEffectShape',
    'areaEffectSize', 'components', 'componentsDetail', 'durationType', 'duration',
    'durationUnit', 'ritual', 'attackType', 'saveAbility', 'damage', 'damageType',
    'healing', 'higherLevelDamage', 'higherLevelHealing'
  ],
  Feat: ['descr', 'modifiers', 'actions', 'spells', 'options', 'multipleChoice', 'spellcastingAbility']
}
