## Armor Class

{% if activeArmor -%}
**{{activeArmor.name}}** {% eval %}{{activeArmor.ac|default: 0}} + {{armorBonus|default: 0}}{% endeval %}
{% if activeArmor.type == 'mediumArmor' -%}
**Dexterity Bonus** {% filter signed %}{% eval %}min({{data.abilities.dex.modifier}}, 2){% endeval %}{% endfilter %}
{% elif activeArmor.type != 'heavyArmor' -%}
**Dexterity Bonus** {{data.abilities.dex.modifier|signed}}
{% endif -%}
{% else -%}
**Base Armor** 10
**Dexterity Bonus** {{data.abilities.dex.modifier|signed}}
{% endif -%}
{% if activeShield -%}
**{{activeShield.name}}** {% filter signed %}{% eval %}{{activeShield.ac|default: 0}} + {{shieldBonus|default: 0}}{% endeval %}{% endfilter %}
{% endif -%}
{% for modifier in data.modifiers -%}
{% if modifier.attribute == 'data.ac' -%}
**{{ modifier.name }}** {{modifier|modifier}}
{% endif -%}
{% endfor %}
**Total Value** {{data.ac}}