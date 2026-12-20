{% if durationType == nil -%}
{{duration}} {% if duration == 1 %}{{durationUnit|map: 'SpellDurationUnit'}}{% else %}{{durationUnit|map: 'SpellDurationUnits'}}{% endif %}
{% elif durationType == 'concentration' -%}
{{durationType|map: 'SpellDuration'}}{% if duration or durationUnit %}, {{'Spell.UpTo'|l}}{% endif %} {{duration}} {% if duration == 1 %}{{durationUnit|map: 'SpellDurationUnit'}}{% else %}{{durationUnit|map: 'SpellDurationUnits'}}{% endif %}
{% else -%}
{{durationType|map: 'SpellDuration'}}
{% endif -%}
