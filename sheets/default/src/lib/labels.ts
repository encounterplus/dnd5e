// The system's texts, which come with the first state: main.ts mounts the sheet once it has the
// entity, so these never give keys.

export const { t, label } = EP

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

/** 1st, 2nd, 3rd, 4th… for spell and class levels. */
export function ordinal(value: number) {
  const tens = value % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'
  return `${value}${suffix}`
}
