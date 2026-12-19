// The sheet's way to the dice for rolls it reads (attacks, healing it applies): EP.roll, with what
// a roll link's menu chose laid over the roll its action throws first. A tap on a RollLink with
// `run` runs the action as it is; a choice in its menu (ep-ui.js: a long press or a right-click:
// advantage, disadvantage, critical damage, config.json `dice.options`) runs the same action with
// `withChoice`, and the action's first roll takes the choice's formula and mode. Actions call
// `rollDice` before they wait on anything, so the first roll is theirs. (As call-of-cthulhu's.)

interface Choice {
  formula?: string
  mode?: 'public' | 'private'
  /** The menu item's id: `advantage`, `critical`. */
  option?: string
}

let chosen: Choice | null = null

/** Rolls through the app; the first roll of an action run `withChoice` takes the menu's choice. */
export async function rollDice(formula: string, options: { label?: string, type?: EPRollType } = {}): Promise<EPRoll | null> {
  const choice = chosen
  chosen = null
  return EP.roll(choice?.formula ?? formula, { ...options, ...(choice?.mode ? { mode: choice.mode } : {}) })
}

/** Runs an action with a roll link's menu choice for its first roll. */
export function withChoice<T>(choice: Choice, run: () => T): T {
  chosen = choice
  try {
    return run()
  } finally {
    chosen = null
  }
}
