{{walk|default: 0|units: 'ft'}}
{%- if burrow %}, {{'Movement.Burrow'|l|lowercase}} {{burrow|units: 'ft'}}{% endif -%}
{% if climb %}, {{'Movement.Climb'|l|lowercase}} {{climb|units: 'ft'}}{% endif -%}
{% if fly %}, {{'Movement.Fly'|l|lowercase}} {{fly|units: 'ft'}}{% if hover %} ({{'Movement.Hover'|l|lowercase}}){% endif %}{% endif -%}
{% if swim %}, {{'Movement.Swim'|l|lowercase}} {{swim|units: 'ft'}}{% endif -%}
{% if other %}, {{other}}{% endif %}