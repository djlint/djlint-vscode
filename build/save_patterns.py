"""Compile djLint's patterns, for the bundle to come with them.

provision-assets.mjs runs this in the Pyodide of the bundle, with its packages
installed, and takes the file that djLint saves the patterns to. What a
project's own settings add is compiled in the worker.
"""

from __future__ import annotations

import sys
from typing import Any

from djlint.api import format_text, lint_text, load_config
from djlint.patterns import save_patterns
from djlint.settings import _PROFILES  # noqa: PLC2701

# Some patterns are compiled only for a template that has what they look for.
TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>{{ title }}</title>
<style>body{margin:0;color:red}</style>
<script>var a={b:1,c:[1,2]};function f(){return a}</script></head>
<body class="{% if x %}a{% endif %}" style="margin:0;color:red" data-x='{"a": 1, "b": 2}'>
{% load static %}{% block content %}{# note #}<!-- note --><p>&nbsp;&copy;{{ a|upper }}</p>
<pre> a </pre>{% if a %}{% for b in a %}<a href="{% url 'b' %}">{{ b }}</a>{% endfor %}{% endif %}
{% endblock %}{{#if b}}<br>{{/if}}{{ if .c }}<img src="a.png">{{ end }}
</body></html>
"""
FORMATTERS: dict[str, Any] = {
    "close_void_tags": True,
    "format_attribute_js_json": True,
    "format_attribute_template_tags": True,
    "format_css": True,
    "format_js": True,
    "sort_attributes": True,
    "sort_load_tags": True,
}

for options in (dict[str, Any](), FORMATTERS):
    for profile in sorted(_PROFILES):
        config = load_config(profile=profile, **options)
        lint_text(config, TEMPLATE)
        format_text(config, TEMPLATE)

# Pyodide turns it on, and djLint then saves nothing.
sys.dont_write_bytecode = False
save_patterns()
