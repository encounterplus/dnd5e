// Whether the sheet is narrow: below a tablet's width the saving throws, senses and skills leave
// their side columns and become a tab of their own (App.svelte, sheet.css). Same width as
// sheet.css's breakpoint.

const query = typeof matchMedia === 'function' ? matchMedia('(max-width: 767.98px)') : null

export const layout = $state({ narrow: query?.matches ?? false })

query?.addEventListener('change', (event) => {
  layout.narrow = event.matches
})
