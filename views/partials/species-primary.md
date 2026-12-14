
### {{name}} {{'Race.Traits'|l}}
{% trim %}
{% if data.creatureType %}**{{'Species.CreatureType'|l}}:** {{data.creatureType|map: 'CreatureType'}}

{% endif %}**{{'Common.Size'|l}}:** {{data.size|map: 'Size'}}

**{{'Common.Speed'|l}}:** {% include "movement.md" data.speed %}
{% endtrim %}
{% for part in 'Race.YouHaveTheseSpecialTraits'|l|split:"@name" %}{{part}}{% if not forloop.last %}{{name}}{% endif %}{% endfor %}
{% for trait in data.traits %}
***{{trait.name}}.*** {{trait.text}}
{% endfor %}