// Whether the six abilities are folded on a phone into a line of their short names and modifiers
// (sheet.css, Abilities, Defenses & Vitals), remembered in this browser (or web view) only. They start folded.

const key = 'dnd5e.character.abilities'

function stored(): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export const abilityScores = $state({ folded: stored() !== 'expanded' })

export function toggleAbilities() {
  abilityScores.folded = !abilityScores.folded
  try {
    localStorage.setItem(key, abilityScores.folded ? 'folded' : 'expanded')
  } catch {
    // remembered for this page only
  }
}
