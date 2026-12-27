import type { Character, CharacterSnapshot } from './character'
import { enums } from './enums'
import { label, t, tf } from './labels'
import { exhaustionLevel, rules2014, speedPenalty, testPenalty } from './rules'

// The character's conditions: the flags types.json lists (data.conditions), which the app keeps in
// step with the combatant's status effects (config.json), and any others (data.otherConditions),
// the library's or the player's own, which only the sheet shows.

/** A condition the sheet shows or offers: a flag's `key`, or the `path` of a stored other one. */
export interface Condition {
  name: string
  /** Its rule, when the library has it. */
  reference?: string
  key?: string
  path?: string
}

/** The library's condition rules, asked for once (`loadConditions`). */
const library = $state<{ rules: { name: string, reference?: string }[], asked: boolean }>({ rules: [], asked: false })

export function loadConditions() {
  if (library.asked) return
  library.asked = true
  EP.query({ entity: 'Rule', where: { type: 'condition' }, sort: 'name', limit: 200 }).then(
    (result) => { library.rules = result.entries.map(({ name, reference }) => ({ name, reference })) },
    // without them the conditions have no links, and only the listed ones are offered
    () => { library.asked = false }
  )
}

/** A reference's kind and slug without its source, `condition/poisoned`, as the app compares them. */
const slug = (reference?: string) => reference?.split('/').filter(Boolean).slice(0, 2).join('/').toLowerCase()

const sameName = (a?: string, b?: string) => !!a && a.trim().toLowerCase() === b?.trim().toLowerCase()

/** The same condition: by their rules when both have one, else by name. */
const same = (a: { name?: string, reference?: string }, b: { name?: string, reference?: string }) =>
  a.reference && b.reference ? slug(a.reference) === slug(b.reference) : sameName(a.name, b.name)

/** The conditions with a flag, as the system's list has them. */
export function listedConditions(): Condition[] {
  return enums.Condition.map((key) => ({
    key,
    name: label('Condition', key),
    reference: library.rules.find((rule) => slug(rule.reference) === `condition/${key}`)?.reference
  }))
}

/** Exhaustion, which has levels (data.exhaustion) rather than a flag. */
export function exhaustionCondition(): Condition {
  return { key: 'exhaustion', name: t('Character.Exhaustion'), reference: library.rules.find((rule) => slug(rule.reference) === 'condition/exhaustion')?.reference }
}

/**
 * What the character's Exhaustion does: what every D20 Test and the Speed lose (2024); under the 2014
 * rules the level's effects, none applied (they're disadvantage and halved speed).
 */
export function exhaustionEffect(snapshot: CharacterSnapshot): string {
  const level = exhaustionLevel(snapshot)
  if (!level) return ''
  return rules2014(snapshot) ? t(`Character.Exhaustion2014.${level}`)
    : tf('Character.ExhaustionApplied', { penalty: testPenalty(snapshot), speed: speedPenalty(snapshot) })
}

/** The character's other conditions, in the order they were added. */
export function otherConditions(snapshot: CharacterSnapshot): Condition[] {
  return (snapshot.model.data.otherConditions ?? []).map((entry, index) => ({
    name: entry.name ?? '',
    reference: entry.reference,
    path: `data.otherConditions[${entry.id ?? index}]`
  }))
}

/** The conditions the character has. */
export function activeConditions(snapshot: CharacterSnapshot): Condition[] {
  const flags = snapshot.model.data.conditions as Record<string, boolean | undefined> | undefined
  return [...listedConditions().filter(({ key }) => flags?.[key!]), ...otherConditions(snapshot)]
}

/**
 * The other conditions to choose from: the character's, then the library's that have no flag. Not
 * Exhaustion, whose levels have boxes of their own.
 */
export function offeredConditions(snapshot: CharacterSnapshot): Condition[] {
  const own = otherConditions(snapshot)
  const offered: Condition[] = [...own]
  for (const rule of library.rules) {
    const key = slug(rule.reference)
    if (key === 'condition/exhaustion' || enums.Condition.some((each) => key === `condition/${each}`)) continue
    if (!offered.some((each) => same(each, rule))) offered.push(rule)
  }
  return offered
}

/** Gives the character a condition or takes it off. Resolves false when the app refused it. */
export function setCondition(character: Character, condition: Condition, on: boolean): Promise<boolean> {
  const write = condition.key ? character.set(`data.conditions.${condition.key}`, on)
    : !on ? (condition.path ? character.remove(condition.path) : Promise.resolve())
    : character.insert('data.otherConditions', { name: condition.name, ...(condition.reference && { reference: condition.reference }) })
  // a refusal reaches the status line through the store's error event
  return write.then(() => true, () => false)
}

/** Adds a condition by the name the player typed: the listed or offered one of that name, else one of their own. */
export function addCondition(character: Character, snapshot: CharacterSnapshot, name: string): Promise<boolean> {
  const known = [...listedConditions(), ...offeredConditions(snapshot)].find((each) => sameName(each.name, name))
  // already on the list
  if (known?.path) return Promise.resolve(true)
  return setCondition(character, known ?? { name: name.trim() }, true)
}

/** Whether a condition immunity, a name, is to this condition. The form's picker can add the rule's source ("Poisoned|SRD-521"). */
const isImmunity = (immunity: string, condition: Condition) => {
  const name = String(immunity).split('|')[0]
  return sameName(name, condition.name) || sameName(name, condition.key)
}

/** Whether the character is immune to a condition, by its form or a modifier. */
export function immuneTo(snapshot: CharacterSnapshot, condition: Condition): boolean {
  const immunities = snapshot.view.data.conditionImmunities
  return Array.isArray(immunities) && immunities.some((each: string) => isImmunity(each, condition))
}

/** A condition the character can be immune to: `stored` as entered, `granted` when only a modifier adds it. */
export interface Immunity extends Condition {
  stored: boolean
  granted: boolean
}

/** The conditions to be immune to: the listed ones, Exhaustion, the library's others, then any stored or granted name that is none of them. */
export function conditionImmunities(snapshot: CharacterSnapshot): Immunity[] {
  const stored: string[] = snapshot.model.data.conditionImmunities ?? []
  const listed = [...listedConditions(), exhaustionCondition()]
  const known: Condition[] = [...listed, ...library.rules.filter((rule) => !listed.some((each) => slug(rule.reference) === `condition/${each.key}`))]
  const all: string[] = Array.isArray(snapshot.view.data.conditionImmunities) ? snapshot.view.data.conditionImmunities : []
  for (const name of [...stored, ...all]) {
    if (!known.some((each) => isImmunity(name, each))) known.push({ name: String(name).split('|')[0] })
  }
  return known.map((condition) => {
    const own = stored.some((each) => isImmunity(each, condition))
    return { ...condition, stored: own, granted: !own && immuneTo(snapshot, condition) }
  })
}

/** Makes the character immune to a condition or not. Resolves false when the app refused it. */
export function setImmunity(character: Character, condition: Condition, on: boolean): Promise<boolean> {
  const path = 'data.conditionImmunities'
  const others = ((character.get(path) ?? []) as string[]).filter((each) => !isImmunity(each, condition))
  // the rule's own name, as the form's picker stores it, whatever the language of the labels
  const name = library.rules.find((rule) => condition.key && slug(rule.reference) === `condition/${condition.key}`)?.name ?? condition.name
  const next = on ? [...others, name] : others
  return (next.length ? character.set(path, next) : character.remove(path)).then(() => true, () => false)
}
