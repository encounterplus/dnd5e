// Which of the sheet's panels is open (lib/Panel.svelte): a rest, a class's features picker
// (classIndex: which class), the form of the scores and overrides (the header's pencil), or of one of
// the side boxes (lib/BoxHeader's pencil).
export type DialogName = 'rest' | 'features' | 'stats' | 'saves' | 'skills' | 'senses' | 'proficiencies'

export const dialogs = $state<{ open: DialogName | null, classIndex: number }>({ open: null, classIndex: 0 })
