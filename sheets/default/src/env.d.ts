/// <reference types="svelte" />
/// <reference types="vite/client" />

/** The app's web server that `npm run dev` forwards to (vite.config.ts). */
declare const __EP_SERVER__: string
/** What `npm run dev` signs in with, `EP_ACCESS_TOKEN` (vite.config.ts); `null` in a build. */
declare const __EP_ACCESS_TOKEN__: string | null
