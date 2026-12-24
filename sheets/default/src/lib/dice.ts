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

/**
 * Loads the app's 3D dice (`/_app/js/ep-dice.js`), which EP.roll then throws over the sheet before
 * it answers. Only for a browser tab of the sheet's own: in the app its dice roller shows the dice,
 * and in the web client's windows the client does. Not when the player chose to see no dice in the
 * web client, which keeps that in this browser (`showDice`); its other choices are about other
 * people's rolls, which the sheet never shows. The sheet doesn't wait for the script; a roll made
 * before it is there shows only its result.
 */
export function loadDice(store: EPEntityStore) {
  if (store.client !== 'browser' || window.parent !== window) return
  try {
    if (localStorage.getItem('showDice') === 'none') return
  } catch {
    // no storage, as in a private window: the dice show
  }
  const script = document.createElement('script')
  script.src = '/_app/js/ep-dice.js'
  document.head.append(script)
}
