<script lang="ts">
  import type { Character } from '../lib/character'
  import { bonusHint } from '../lib/bonuses'
  import { t } from '../lib/labels'
  import EntryForm from '../lib/EntryForm.svelte'
  import BonusFields from './BonusFields.svelte'

  // The form of one of the character's own bonuses, open under its row on the Features tab.
  let { character, path }: { character: Character, path: string } = $props()

  const hint = $derived.by(() => {
    void $character
    return bonusHint(character.get(path))
  })
</script>

<EntryForm hint={hint && t(hint)}>
  <BonusFields {character} {path} />
</EntryForm>
