// The system's texts, which come with the first state: main.ts mounts the sheet once it has the
// entity, so these never give keys.

import { skills } from './rules'

export const { t, label } = EP

/** Orders names as a reader looks them up: accents and case don't set them apart (Électricité by E). */
export function byName(a: string | undefined, b: string | undefined) {
  return (a ?? '').trim().localeCompare((b ?? '').trim(), undefined, { sensitivity: 'base', numeric: true })
}

/** The skills by their name in the system's language: Arcana is Arcanes in French, Stealth is Discrétion. */
export function skillsByName() {
  return [...skills].sort((a, b) => byName(label('Skill', a), label('Skill', b)))
}

/**
 * A text with its `{name}` placeholders filled in: `tf('Common.RollName', { name: 'Strength' })`.
 * A placeholder without a value stays as written.
 */
export function tf(key: string, values: Record<string, string | number>) {
  return t(key).replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match))
}

/** The set values, `·` between: the properties under an item's or a spell's name. */
export function properties(...values: (string | number | undefined | null | false)[]) {
  return values.filter((value) => value !== undefined && value !== null && value !== false && value !== '').join(' · ')
}

/** An entry's name, or Unnamed for a new one that has none yet. */
export function nameOf(entry: { name?: string } | undefined) {
  return entry?.name?.trim() || t('Common.Unnamed')
}

/** 1st, 2nd, 3rd, 4th… for spell and class levels, as the language writes them. */
export function ordinal(value: number) {
  return tf(`Common.Ordinal.${value >= 1 && value <= 3 ? value : 'other'}`, { number: value })
}

/** A level for a text's placeholders: `{level}` as 3rd, `{number}` as 3 ("3rd Level", "Niveau 3"). */
export function levelValues(level: number) {
  return { level: ordinal(level), number: level }
}

/** A distance or a weight with the language's unit. */
export function inFeet(value: string | number) {
  return `${value} ${t('Common.Feet')}`
}

export function inPounds(value: string | number) {
  return `${value} ${t('Common.Pounds')}`
}
