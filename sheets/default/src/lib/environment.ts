// The view theme's stylesheet, styles/themes/<theme>.css, as views/partials/base.html links it for
// the templates. The SDK sets `data-view-theme` and links the app's extra stylesheets; which file a
// theme means is this system's to say.
//
// The theme is the viewer's, never the character's. In the app it's the GM's (System Settings) and
// the sheet doesn't offer one; in a browser it's that browser's, in the cookie the web client's
// Settings write too, which the app reads when a page or sheet opens.

/** The themes to pick from (config.json, `viewThemes`); their names are `Theme.<id>` in lang/. */
export const themes = ['night']

const COOKIE = 'encounterplus-theme-dnd5e'
/** 400 days, the most browsers keep a cookie. */
const MAX_AGE = 400 * 24 * 60 * 60

let link: HTMLLinkElement | null = null

function linkStyles(store: EPEntityStore, theme: string | undefined) {
  link?.remove()
  link = null
  if (theme) {
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = `${store.env?.systemURL ?? '/systems/dnd5e/'}styles/themes/${theme}.css`
    document.head.append(link)
  }
}

/** Links the view theme's stylesheet; main.ts calls it once the store has the environment. */
export function linkTheme(store: EPEntityStore) {
  linkStyles(store, store.env?.theme)
}

/** The theme the sheet has now, '' for the default look. */
export function currentTheme() {
  return document.documentElement.dataset.viewTheme ?? ''
}

/** Gives the sheet a theme at once and keeps it for this browser, '' for the default look. */
export function pickTheme(store: EPEntityStore, theme: string) {
  document.cookie = `${COOKIE}=${encodeURIComponent(theme)}; Path=/; Max-Age=${theme ? MAX_AGE : 0}; SameSite=Lax`
  if (theme) document.documentElement.dataset.viewTheme = theme
  else delete document.documentElement.dataset.viewTheme
  linkStyles(store, theme)
}
