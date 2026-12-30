import type { BreakdownOf } from './breakdown'

// Which of the sheet's panels is open (lib/Panel.svelte): a rest, a class's features picker
// (classIndex: which class), the form of the scores and overrides (the header's pencil), or of one of
// the side boxes (lib/BoxHeader's pencil), or how a number is worked out (breakdown: which number,
// lib/BreakdownLabel), or damage and healing (hitPoints, the hit points' heart).
export type DialogName = 'rest' | 'features' | 'stats' | 'saves' | 'skills' | 'senses' | 'proficiencies' | 'conditions' | 'defenses' | 'breakdown' | 'hitPoints'

export const dialogs = $state<{ open: DialogName | null, classIndex: number, breakdown: BreakdownOf }>({ open: null, classIndex: 0, breakdown: { kind: 'ac' } })
