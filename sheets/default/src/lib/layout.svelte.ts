// Whether the sheet is narrow: below a tablet's width the saving throws, senses and skills leave
// their side columns and become a tab of their own (App.svelte, sheet.css). Same width as
// sheet.css's breakpoint. And whether it's a tablet's, where the defenses have no room among the
// vitals and stand in the side column.

const media = (query: string) => typeof matchMedia === 'function' ? matchMedia(query) : null
const narrow = media('(max-width: 767.98px)')
const tablet = media('(min-width: 768px) and (max-width: 959.98px)')

export const layout = $state({ narrow: narrow?.matches ?? false, tablet: tablet?.matches ?? false })

narrow?.addEventListener('change', (event) => {
  layout.narrow = event.matches
})
tablet?.addEventListener('change', (event) => {
  layout.tablet = event.matches
})
