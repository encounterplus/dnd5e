// 0.9.18: a character's copies hold their own values, and the actions and spells their traits,
// features and feats grant; the entries the sheet edits have ids; and uses are a number or a formula.
//
// Items, spells and classes on a character used to keep little more than their name, reference
// and description, and the transform read the rest (type, armor class, weight, damage, school,
// range, hit die…) from the library entry the reference points at. It doesn't any more, so each
// copy is filled in here from that entry, as picking it again would copy it (lookupEntity returns
// the stored entry). Only keys a copy lacks are filled: every value it has is kept. A copy whose
// reference finds nothing keeps what it has.
//
// The lists the sheet edits entry by entry have ids now (schemas/character.json), and the app finds
// their entries by id only. It gives ids to entries it saves, so the ones already stored get theirs
// here, as does one that shares its id with an entry before it.
//
// limitedUse.maxUses holds a number or a formula, so it's text now, in characters and in the library
// entries they're copied from. maxUsesFormula, the formula's own key while 0.9.18 was made, goes.
//
// lookupEntity is new in the app (compatibility.minimum in manifest.json). It throws when dnd5e
// isn't the loaded system; that is left uncaught, so the version fails instead of moving every
// character past it with nothing filled in.

// the keys of the entry's data each copy keeps: forms/partials/character-items.json and
// character-spells.json custom.map, the sheet's copyKeys (sheets/default/src/lib/library.ts)
var ITEM_KEYS = [
  "type", "typeDetail", "rarity", "attunement", "attunementDetail", "value", "weight",
  "ac", "acBonus", "stealth", "str",
  "properties", "mastery", "weaponCategory", "dmg1", "dmg2", "dmgType", "range",
  "attackBonus", "damageBonus", "hideAttack", "extraDamage", "extraDamageType", "toolAbility", "container",
  "capacity",
  "charges", "recharge", "actions", "spells"
]
var SPELL_KEYS = [
  "level", "school", "activation", "rangeType", "range", "rangeUnits", "areaEffectShape",
  "areaEffectSize", "components", "componentsDetail", "durationType", "duration",
  "durationUnit", "ritual", "attackType", "saveAbility", "damage", "damageType",
  "healing", "higherLevelDamage", "higherLevelHealing", "extraDamage", "extraDamageType",
  "higherLevelExtraDamage"
]

function has(value) {
  return value !== undefined && value !== null
}

// sets copy[key] to value when the copy has none; true when it did
function fillKey(copy, key, value) {
  if (has(copy[key]) || !has(value)) return false
  copy[key] = value
  return true
}

// the copy's library entry, or null when it has no reference or the reference finds nothing
function entryOf(copy) {
  if (!copy || typeof copy !== "object" || !copy.reference) return null
  return lookupEntity(copy.reference)
}

function fillItem(item) {
  var entry = entryOf(item)
  if (!entry) return false
  var source = entry.data || {}
  var changed = false

  for (var i = 0; i < ITEM_KEYS.length; i++) {
    if (fillKey(item, ITEM_KEYS[i], source[ITEM_KEYS[i]])) changed = true
  }
  if (fillKey(item, "descr", entry.descr)) changed = true
  // the entry's modifiers applied before (the app read them from the entry): keep them applying
  if (!has(item.modifiers) && entry.modifiers && entry.modifiers.length) {
    item.modifiers = entry.modifiers
    changed = true
  }
  // the weight transform read the entry's ignoreWeight, never the copy's: keep what was in effect
  if (source.ignoreWeight === true && item.ignoreWeight !== true) {
    item.ignoreWeight = true
    changed = true
  }
  return changed
}

function fillSpell(spell) {
  var entry = entryOf(spell)
  if (!entry) return false
  var source = entry.data || {}
  var changed = false

  for (var i = 0; i < SPELL_KEYS.length; i++) {
    if (fillKey(spell, SPELL_KEYS[i], source[SPELL_KEYS[i]])) changed = true
  }
  // spells added from the sheet before it copied descriptions
  if (fillKey(spell, "descr", entry.descr)) changed = true
  return changed
}

// gives each of a copy's traits or features the key (actions, spells, options) its namesake in the
// entry has, when it has none: they were copied before traits and features granted actions and
// spells and offered choices. None of the options is chosen: the player picks on the sheet
function fillGranted(copies, sources, key) {
  if (!Array.isArray(copies) || !Array.isArray(sources)) return false
  var changed = false
  for (var i = 0; i < copies.length; i++) {
    var copy = copies[i]
    if (!copy || typeof copy !== "object" || has(copy[key])) continue
    for (var j = 0; j < sources.length; j++) {
      var source = sources[j]
      if (source && source.name === copy.name && (source.level || 1) === (copy.level || 1) && source[key] && source[key].length) {
        copy[key] = source[key]
        changed = true
        break
      }
    }
  }
  return changed
}

// the entry of the subclass a class copy names, or null: by name, since a copy keeps no reference
// to it, and only when it's a subclass of that class ("Cleric" or "Cleric|SRD-521")
function subclassEntryOf(cls) {
  if (!cls || typeof cls !== "object" || !cls.subclass || !cls.name) return null
  var entry = lookupEntity("/subclass/" + encodeURIComponent(cls.subclass))
  if (!entry) return null
  var parent = String((entry.data || {}).class || "")
  return parent === cls.name || parent.indexOf(cls.name + "|") === 0 ? entry : null
}

function hasFeature(features, feature) {
  return (features || []).some(function (each) {
    return each && each.name === feature.name && (each.level || 1) === (feature.level || 1)
  })
}

// a subclass's features: what they grant, as the class's own, and the subclass they come from,
// which only the form's picker stored. One the class has too, by name and level, is the class's
function fillSubclass(cls, classFeatures) {
  var entry = subclassEntryOf(cls)
  if (!entry || !Array.isArray(cls.features)) return false
  var features = ((entry.data || {}).features || []).filter(function (feature) {
    return feature && !hasFeature(classFeatures, feature)
  })
  var changed = false
  for (var i = 0; i < cls.features.length; i++) {
    var copy = cls.features[i]
    if (copy && typeof copy === "object" && hasFeature(features, copy) && fillKey(copy, "subclass", cls.subclass)) changed = true
  }
  if (fillGranted(cls.features, features, "actions")) changed = true
  if (fillGranted(cls.features, features, "options")) changed = true
  return changed
}

function fillClass(cls) {
  var entry = entryOf(cls)
  if (!entry) return fillSubclass(cls, [])
  var source = entry.data || {}
  var changed = false

  if (fillKey(cls, "hd", source.hd)) changed = true
  var spellcasting = source.spellcasting || {}
  if (fillKey(cls, "spellcastingAbility", spellcasting.ability)) changed = true
  // what the transform works out the spell slots from, and whether the class prepares its spells
  if (fillKey(cls, "prepareSpells", spellcasting.prepareSpells)) changed = true
  if (fillKey(cls, "spellcastingMulticlass", spellcasting.multiclass)) changed = true
  if (fillKey(cls, "ritualCaster", spellcasting.ritualCaster)) changed = true
  if (spellcasting.levels && spellcasting.levels.length && fillKey(cls, "spellcastingLevels", spellcasting.levels)) changed = true
  if (fillGranted(cls.features, source.features, "actions")) changed = true
  if (fillGranted(cls.features, source.features, "options")) changed = true
  if (fillSubclass(cls, source.features)) changed = true
  return changed
}

function fillSpecies(species) {
  var entry = entryOf(species)
  if (!entry) return false
  var traits = (entry.data || {}).traits
  var changed = false
  if (fillGranted(species.traits, traits, "actions")) changed = true
  if (fillGranted(species.traits, traits, "spells")) changed = true
  if (fillGranted(species.traits, traits, "options")) changed = true
  return changed
}

function fillFeat(feat) {
  var entry = entryOf(feat)
  if (!entry) return false
  var source = entry.data || {}
  var changed = false
  if (fillKey(feat, "actions", source.actions)) changed = true
  if (fillKey(feat, "spells", source.spells)) changed = true
  if (fillKey(feat, "options", source.options)) changed = true
  if (fillKey(feat, "multipleChoice", source.multipleChoice)) changed = true
  return changed
}

function fillList(list, fill) {
  if (!Array.isArray(list)) return false
  var changed = false
  for (var i = 0; i < list.length; i++) {
    if (fill(list[i])) changed = true
  }
  return changed
}

function newId() {
  var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
  var id = ""
  // the first one is a letter: an id of digits would read as a place in the list
  for (var i = 0; i < 12; i++) id += letters[Math.floor(Math.random() * (i ? 62 : 52))]
  return id
}

// gives each entry of a list an id of its own
function giveIds(list) {
  if (!Array.isArray(list)) return false
  var taken = {}
  var changed = false
  for (var i = 0; i < list.length; i++) {
    var entry = list[i]
    if (!entry || typeof entry !== "object") continue
    if (!entry.id || taken["#" + entry.id]) {
      entry.id = newId()
      changed = true
    }
    taken["#" + entry.id] = true
  }
  return changed
}

// gives ids to the modifiers of an item, a feat, a feature, a trait or the species, and to those of
// its options
function giveModifierIds(owner) {
  if (!owner || typeof owner !== "object") return false
  var changed = giveIds(owner.modifiers)
  if (fillList(owner.options, giveModifierIds)) changed = true
  return changed
}

// makes every use limit in the data hold its uses as text, at any depth
function textUses(value) {
  if (!value || typeof value !== "object") return false
  var changed = false
  var uses = Array.isArray(value) ? null : value.limitedUse
  if (uses && typeof uses === "object") {
    if (has(uses.maxUsesFormula)) {
      // it replaced the number
      if (uses.maxUsesFormula !== "") uses.maxUses = uses.maxUsesFormula
      delete uses.maxUsesFormula
      changed = true
    }
    if (typeof uses.maxUses === "number") {
      uses.maxUses = String(uses.maxUses)
      changed = true
    }
  }
  for (var key in value) {
    if (textUses(value[key])) changed = true
  }
  return changed
}

function migrate(entity, migration) {
  if (!entity.data) return null
  if (entity.kind !== "Character") return textUses(entity.data) ? entity : null

  var data = entity.data
  var changed = false
  if (fillList(data.items, fillItem)) changed = true
  if (fillList(data.spells, fillSpell)) changed = true
  if (fillList(data.classes, fillClass)) changed = true
  if (fillList(data.feats, fillFeat)) changed = true
  if (data.species && fillSpecies(data.species)) changed = true

  if (giveIds(data.items)) changed = true
  if (fillList(data.items, giveModifierIds)) changed = true
  if (giveIds(data.spells)) changed = true
  if (giveIds(data.actions)) changed = true
  if (giveIds(data.feats)) changed = true
  if (fillList(data.feats, giveModifierIds)) changed = true
  if (data.species && giveIds(data.species.traits)) changed = true
  if (giveModifierIds(data.species)) changed = true
  if (data.species && fillList(data.species.traits, giveModifierIds)) changed = true
  var classes = Array.isArray(data.classes) ? data.classes : []
  for (var i = 0; i < classes.length; i++) {
    if (classes[i] && giveIds(classes[i].features)) changed = true
    if (classes[i] && fillList(classes[i].features, giveModifierIds)) changed = true
  }

  // last: what was copied from the library above can still have numbers
  if (textUses(data)) changed = true

  if (!changed) return null
  entity.data = data
  return entity
}
