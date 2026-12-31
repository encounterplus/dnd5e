// The sheet's look, which the character can change (components/Appearance). The color is the first
// class's (sheet.css, section 1), or one of the character's own (data.sheetColor): a hue and how
// strong it is, in percent. The lightness is always sheet.css's, so text reads the same in every
// color. Behind the boxes there can be a picture (data.sheetBackground): the portrait or any other,
// under the page's color or as it is.

import type { CharacterData } from '../../../../cache/schemas/character'
import type { Character, CharacterSnapshot } from './character'

export interface SheetColor { hue: number, strength: number }

/** The character's own color, or null for the class's: it needs a hue (the app's form can leave it out). */
export function ownColor(data: CharacterData): SheetColor | null {
  const { hue, strength } = data.sheetColor ?? {}
  return typeof hue === 'number' ? { hue, strength: strength ?? 100 } : null
}

/** The color a slider is being dragged to, before it's stored. */
export const preview = $state<{ color: SheetColor | null }>({ color: null })

/** Sets a variable on the page, or takes it off. */
function setVariable(name: string, value: string | null) {
  const { style } = document.documentElement
  if (value === null) style.removeProperty(name)
  else style.setProperty(name, value)
}

/**
 * Colors the page. Through an attribute and variables of its own, not `--class-hue` on the element:
 * that would outrank a module's or campaign's custom.css.
 */
export function paint(color: SheetColor | null) {
  document.documentElement.toggleAttribute('data-own-color', Boolean(color))
  setVariable('--own-hue', color ? String(color.hue) : null)
  setVariable('--own-chroma', color ? String(color.strength / 100) : null)
}

/** The color the page has now, wherever it's from: where the sliders start. */
export function painted(): SheetColor {
  const style = getComputedStyle(document.documentElement)
  return {
    hue: Math.round(Number(style.getPropertyValue('--class-hue'))) || 0,
    strength: Math.round(Number(style.getPropertyValue('--class-chroma')) * 100) || 0
  }
}

/** An address with its server, or undefined for one that can't be (`https://`, half typed). */
function whole(address: string) {
  try {
    return new URL(address, document.baseURI).href
  } catch {
    return undefined
  }
}

/** Puts the character's picture behind the boxes, whole addresses only: a relative one in a variable is looked up beside sheet.css. */
export function paintBackground(character: Character, { model }: CharacterSnapshot) {
  const { kind, image, tint } = model.data.sheetBackground ?? {}
  const path = kind === 'portrait' ? model.image || model.token : kind === 'picture' ? image?.trim() : undefined
  const address = path ? whole(character.resolvePath(path)) : undefined
  document.documentElement.toggleAttribute('data-portrait-background', Boolean(address) && kind === 'portrait')
  document.documentElement.toggleAttribute('data-untinted-background', Boolean(address) && tint === false)
  setVariable('--own-background', address ? `url(${JSON.stringify(address)})` : null)
}
