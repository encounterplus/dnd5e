// Which of the sheet's panels is open (lib/Panel.svelte): a rest, or a class's features picker
// (classIndex: which class).
export type DialogName = 'rest' | 'features'

export const dialogs = $state<{ open: DialogName | null, classIndex: number }>({ open: null, classIndex: 0 })
