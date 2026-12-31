<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { ownColor, painted, preview, type SheetColor } from '../lib/appearance.svelte'
  import { set } from '../lib/change'
  import { currentTheme, pickTheme, themes } from '../lib/environment'
  import { t } from '../lib/labels'
  import EnumField from '../lib/EnumField.svelte'
  import Field from '../lib/Field.svelte'

  // The sheet's look, the last section of the header pencil's form (StatsForm): the color in place
  // of the first class's, two sliders the page follows as they're dragged, stored once they're let
  // go, and the picture behind the boxes. App.svelte puts both on the page. In a browser also the view
  // theme, which is the viewer's and not the character's (lib/environment).
  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)
  const stored = $derived(ownColor(data))

  /** The class's color, read from the page once App.svelte has colored it. */
  let own = $state<SheetColor>(painted())
  $effect(() => {
    void snapshot
    if (!stored && !preview.color) tick().then(() => (own = painted()))
  })

  const shown = $derived(preview.color ?? stored ?? own)

  function drag(part: Partial<SheetColor>) {
    preview.color = { ...shown, ...part }
  }

  function store() {
    if (!preview.color) return
    set(character, 'data.sheetColor', { ...preview.color })
    preview.color = null
  }

  // the panel closed in the middle of a drag (Escape): back to what's stored
  onDestroy(() => (preview.color = null))
</script>

<h3>{t('Character.Appearance')}</h3>
<div class="fields sheet-color">
  <label class="field">
    <span class="label">{t('Character.ColorHue')}</span>
    <input class="hue" type="range" min="0" max="359" value={shown.hue} oninput={(event) => drag({ hue: event.currentTarget.valueAsNumber })} onchange={store}>
  </label>
  <label class="field">
    <span class="label">{t('Character.ColorStrength')}</span>
    <input class="strength" type="range" min="0" max="120" value={shown.strength} oninput={(event) => drag({ strength: event.currentTarget.valueAsNumber })} onchange={store}>
  </label>
  {#if stored}
    <button class="small outline" onclick={() => character.remove('data.sheetColor')}>{t('Character.UseClassColor')}</button>
  {/if}
</div>
<div class="fields sheet-background">
  <EnumField {character} path="data.sheetBackground.kind" label={t('Character.SheetBackground')} set="SheetBackground" blank={t('Common.None')} />
  {#if data.sheetBackground?.kind === 'picture'}
    <div class="wide"><Field {character} path="data.sheetBackground.image" label={t('Character.PictureAddress')} placeholder="images/forest.jpg" /></div>
    <p class="hint wide">{t('Character.PictureAddressHint')}</p>
  {/if}
  {#if data.sheetBackground?.kind}
    <div class="wide"><Field {character} path="data.sheetBackground.tint" label={t('Character.BackgroundTint')} type="switch" on /></div>
  {/if}
</div>
<p class="hint">{t('Character.AppearanceHint')}</p>
{#if character.client === 'browser'}
  <div class="fields sheet-theme">
    <label class="field">
      <span class="label">{t('Theme.Title')}</span>
      <select value={currentTheme()} onchange={(event) => pickTheme(character, event.currentTarget.value)}>
        <option value="">{t('Theme.Default')}</option>
        {#each themes as theme (theme)}<option value={theme}>{t(`Theme.${theme}`)}</option>{/each}
      </select>
    </label>
  </div>
  <p class="hint">{t('Theme.Hint')}</p>
{/if}
