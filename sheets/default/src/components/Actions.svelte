<script lang="ts">
  import type { Character, CharacterSnapshot } from '../lib/character'
  import { set } from '../lib/change'
  import { label, properties, t, tf } from '../lib/labels'
  import { attackBonus, d20, damageFormula, signed } from '../lib/rules'
  import Markdown from '../lib/Markdown.svelte'
  import Pips from '../lib/Pips.svelte'
  import Reference from '../lib/Reference.svelte'
  import RollLink from '../lib/RollLink.svelte'

  let { character, snapshot }: { character: Character, snapshot: CharacterSnapshot } = $props()

  const data = $derived(snapshot.model.data)

  // the transform's actions: the equipped weapons' attacks first, then the character's own
  // (data.actions), which the form edits. The index of a stored action is its place among those
  const actions = $derived<any[]>(snapshot.view.data.actions ?? [])
  const offset = $derived(actions.length - (data.actions?.length ?? 0))

  const groups = $derived([
    { title: t('Monster.Actions'), units: ['action'] },
    { title: t('Monster.BonusActions'), units: ['bonusAction'] },
    { title: t('Monster.Reactions'), units: ['reaction'] },
    { title: t('Character.OtherActions'), units: null }
  ].map((group) => ({
    ...group,
    entries: actions
      .map((action, index) => ({ action, stored: index >= offset ? index - offset : null }))
      .filter(({ action }) => {
        const unit = action.activation?.unit
        return group.units ? group.units.includes(unit) : !['action', 'bonusAction', 'reaction'].includes(unit)
      })
  })).filter((group) => group.entries.length))
</script>

<!-- the actions by activation, as the 2024 sheet's Weapons & Damage Cantrips: name, range, the
     attack roll or save DC, the damage roll; the description under them -->
{#each groups as group}
  <section class="box">
    <h3>{group.title}</h3>
    <div class="table-responsive">
      <table class="actions">
        <thead>
          <tr>
            <th>{t('Common.Name')}</th>
            <th>{t('Common.Range')}</th>
            <th>{t('Character.HitDC')}</th>
            <th>{t('Common.Damage')}</th>
          </tr>
        </thead>
        <tbody>
          {#each group.entries as { action, stored }}
            {@const bonus = attackBonus(action)}
            {@const damage = damageFormula(action)}
            <tr>
              <td>
                <strong><Reference entry={action} /></strong>
                <small>{properties(action.attackType ? label('Attack', action.attackType) : '', stored === null ? t('Character.Weapon') : '')}</small>
              </td>
              <td>{action.range ? `${action.range} ft.` : '—'}</td>
              <td>
                {#if bonus !== null}
                  <RollLink formula={d20(bonus)} label={action.name} type="attack">{signed(bonus)}</RollLink>
                {:else if action.savingThrow}
                  {t('Character.SaveDC')} {action.savingThrow}{action.ability ? ` ${label('AbilityAbbr', action.ability)}` : ''}
                {:else}—{/if}
              </td>
              <td>
                {#if damage}
                  <RollLink formula={damage} label={tf('Common.NameDamage', { name: action.name ?? '' })} type="damage">{damage}</RollLink>
                  {#if action.damageType}<small>{label('Damage', action.damageType)}</small>{/if}
                {:else}—{/if}
              </td>
            </tr>
            {#if action.descrHTML || (action.limitedUse?.maxUses && stored !== null)}
              <tr class="detail">
                <td colspan="4">
                  {#if action.limitedUse?.maxUses && stored !== null}
                    <div class="uses">
                      <span class="label">{t('Character.Uses')}</span>
                      <Pips value={action.limitedUse.numberUsed} boxes={action.limitedUse.maxUses} label={t('Character.Uses')}
                        onchange={(count) => set(character, `data.actions[${stored}].limitedUse.numberUsed`, count)} />
                      {#if action.limitedUse.resetOn}<small>{label('limitedUseResetType', action.limitedUse.resetOn)}</small>{/if}
                    </div>
                  {/if}
                  <Markdown html={action.descrHTML} />
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{:else}
  <section class="box">
    <p class="empty">{t('Character.NoActions')}</p>
  </section>
{/each}
<p class="hint">{t('Character.ActionsHint')}</p>
