{# an infernal war machine's action station: name, the crew it needs and the cover it grants, then its text and features #}
{% if name %}***{{name}}{% if crew and cover%} (Requires {{crew}} Crew and Grants {{cover|map:'Cover'}} Cover){% elif crew %} (Requires {{crew}} Crew){% endif %}.***{% endif %} {{descr}}{% for f in features %}{% if f.name %} _{{f.name}}_{% endif %} {{f.text}}{% endfor %}
