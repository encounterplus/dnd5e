// The roll card at the foot of the sheet (components/Outcome): what a cast or a roll came to, and
// the rolls that may follow it: the attack, the damage, the healing. A new card replaces the
// last. (As call-of-cthulhu's.)

export interface OutcomeAction {
  label: string
  /** Runs the action; the card closes unless it shows another card (or returns `'keep'`). */
  run: () => unknown
}

export interface Outcome {
  title: string
  /** `critical`, `miss`: the card's accent. */
  tone?: 'critical' | 'miss' | 'heal'
  lines?: string[]
  actions?: OutcomeAction[]
}

let next = 0

export const outcome = $state<{ current: (Outcome & { id: number }) | null }>({ current: null })

export function show(value: Outcome) {
  next += 1
  outcome.current = { ...value, id: next }
}

export function dismiss() {
  outcome.current = null
}
