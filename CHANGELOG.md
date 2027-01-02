# Changelog

## [Unreleased]

## [2027.1.3] - 2027-01-02

- Add the `chameleon` profile to `djlint.profile`, for Chameleon templates and the page templates of Zope and Plone. To have `.pt` files linted and formatted, set the profile and open them as HTML with `"files.associations": { "*.pt": "html" }`.
- With the `mako` profile and djLint 1.49.0 to 1.49.7 in your environment, which lack it, the files of a workspace folder are linted without the profile, and the log says so. Before, they showed no findings at all.
- Bundle djLint 1.56.0:
  - Under the `chameleon` profile the linter reads the TAL, METAL and i18n statements and stays silent where one of them decides, as with an `alt` in `tal:attributes`. The code in a `${}` expression stays as written.
  - A `<?python ?>` block stays as written, as a `<?php ?>` block does. Before, its lines were indented like markup, which changed the Python code.
  - A tag in a string of a `<?php ?>` or `<% %>` block no longer indents the lines after it. Before, `<?php $a = "<p>"; ?>` on a line of its own moved everything up to the end of the file one level too far.
  - A line that is too long only because of extra spaces between attributes stays on one line. Before, formatting split it once and joined it again the next time.
  - When one Mako `${ }` expression that spans lines starts on the last line of another, the lines of the second move with it too.
  - `djlint.sortAttributes` no longer mixes up the values of Mako's `${ }` expressions in a template with more than 36 of them.
  - A template with many `{% comment %}` tags that nothing closes no longer takes minutes.

## [2027.1.2] - 2027-01-02

- Bundle djLint 1.55.11:
  - Attributes on lines of their own line up in the first run when an element in front of the tag is put on one line. Before, in `<span {% if a %}id="x"{% endif %}>`, `x` and `</span><a class="..." href="...">` on three lines, with long attributes on the link, the `href` was under the wrong column after the first run and moved on the next one.
  - Spaces and tabs after the closing `---` of front matter are removed in the first run. Before, the space in `--- ` stayed until the second run when `<div></div>` was on the next line, and always with `djlint.preserveBlankLines` or `djlint.noLineAfterYaml`.
  - Front matter after blank lines stays as written, and the linter skips it. Hugo reads it there too. Before, in a file that starts with a blank line, `---`, `menu:` and `    main: a`, the last line lost its indentation, which changed the data, and `T041` reported an `{% extends %}` after the front matter.

## [2027.1.1] - 2027-01-01

- Bundle djLint 1.55.10:
  - Attributes on lines of their own line up in the first run when a function call, a `{% set %}` or an `{% endblock %}` in front of the tag changes its width. Before, in `{{ url( x ) }} <a class="..." href="...">` with long attributes, the `href` was two columns off after the first run and moved on the next one.
  - `djlint.formatJs` and `djlint.formatCss` leave a `<script>` or `<style>` as written when they can't read a CDATA section or an HTML comment in it. Before, `<script><![CDATA[ var a = 1; ]]></script>` became `< ![CDATA[var a = 1;]] >` and changed again on the next run, and `<style><!-- .a { color: red } --></style>` became `< !-- .a {`, so the browser dropped the rule.

## [2027.1.0] - 2027-01-01

- Bundle djLint 1.55.9:
  - The formatter keeps the content of a CDATA section as written, template tags included. Before, `<div><![CDATA[  <p>  ]]></div>` lost its spaces, was split over several lines and changed again on the next run.
  - The escapes in the strings of `{% set %}` tags and function calls stay as written. Before, `{{ f("\u00e9") }}` became `{{ f("é") }}`, and djLint crashed on `{{ f("\ud83d\ude00") }}`.
  - `djlint.formatJs` leaves a script as written when a condition may give it a type that is not JavaScript or JSON, as in `<script {% if x %}type="text/html"{% endif %}>`. Before, the type was missed, or only the one in the first branch was read: `<div>hi</div>` in such a script became `< div > hi < /div>` and changed again on the next run.

## [2026.12.26] - 2026-12-31

- Bundle djLint 1.55.8:
  - `H047` stays quiet when a template tag decides whether the element takes focus. Before, `<button aria-hidden="true" {% if hidden %}tabindex="-1"{% endif %}>` was reported, and so was a button with `{{ attrs }}` or with a `tabindex` that a template tag writes.
  - `djlint.customBlocks` and `djlint.ignoreBlocks` take a name with a `#`, for blocks written as `{% #card %}...{% /card %}`. Before, djLint crashed on such a name.
  - The lines in a block are indented too when its opening tag is followed on its line by a whole block. Before, in `{% if a %}{% if b %}x{% endif %}` with `<p>text</p>` and `{% endif %}` on the next lines, the `<p>` was not indented.
  - `T038` reports an end tag that is one too many, as the second `{% endif %}` in `{% if a %}x{% endif %}{% endif %}`. Before, it stayed quiet if a block of that name had been opened anywhere before.
  - Markup in a string of a template tag written over several lines stays as it is when the tag starts after a block tag on its line. Before, a `<br>` in such a string was put on a line of its own, which changed the string, and each run added more blank lines to it.

## [2026.12.25] - 2026-12-31

- Bundle djLint 1.55.7:
  - The formatter leaves the text of a Jinja or Twig `{% trans %}` block as written, unless the tag says `trimmed` or `trans` is in `djlint.customBlocks`. Translations are looked up by that text. Before, `{% trans %}a<br/>b &copy;{% endtrans %}` became `{% trans %}a<br />b ©{% endtrans %}`, so the page showed it untranslated.
  - `djlint.formatJs` and `djlint.formatCss` leave a script or a style in the text of a `{% blocktrans %}` as written, for the same reason.
  - `djlint.formatJs` and `djlint.formatCss` no longer read a `<script>` or `<style>` written in a template comment, such as `{# keep this <script> last #}`, as the start of a block. Before, everything from it to the next closing tag was formatted as JavaScript or CSS, which broke the comment and the markup after it.
  - A Go comment on the line after its `{{-` is put on the same line: `{{-` followed by `/* note */ -}}` becomes `{{- /* note */ -}}`. Before, the comment was indented, by a level more on each run, and Go could no longer parse the template.
  - An attribute value written over several lines, such as a long `title`, keeps the spaces at the ends of its lines.
  - A closing tag in the text of a `{% blocktrans %}` is no longer joined to the text before it when its element was opened outside the block. Before, the line break between them was lost, so the translation was not found.
  - The last line of a `djlint:off` block keeps its indentation if something stands before the `djlint:on`, as in `  y</pre><!-- djlint:on -->`.

## [2026.12.24] - 2026-12-31

- Bundle djLint 1.55.6, which includes the changes of 1.55.5:
  - `djlint.formatAttributeJsJson` no longer breaks code with character references such as `&quot;` or `&amp;`. Before, `onclick="alert(&quot;Saved changes&quot;)"` became `onclick="alert( & quot; Saved changes & quot;)"`, which is not valid JavaScript. A value where a reference stands for whitespace, such as `&#10;`, is left as written.
  - `djlint.formatAttributeJsJson` keeps template tags whole. Before, `{{ b }}` in an attribute was split over several lines and `{% if a %}` became `{ % if a % }`, so the template no longer worked.
  - `djlint.formatAttributeJsJson` keeps the line breaks in the code. Before, it joined the lines, so a `//` comment swallowed the code after it.
  - `djlint.formatAttributeJsJson` no longer rewrites JSON values: `1e3` stays as it is instead of becoming `1000.0`, and of a key written twice both stay.
  - `djlint.formatJs` leaves a script as written where a template tag ends a number. Before, `f(1{{ zeros }})` became `f(1__ DJLINT_TEMPLATE_TAG_0__)`.
  - `djlint.formatJs` and `djlint.formatAttributeJsJson` keep a `{{{ x }}}` whole.
  - `djlint.formatJs` keeps the comment marks around a template tag, as in `f('/*{{ note }}*/')`.
  - A tag with braces in an unquoted value, as in `<div data-options={}>` or `<p title={name}>`, is read as a tag. Before, `H025` reported its closing tag as an orphan and the formatter left its attributes as written.
  - `H046` reports a positive `tabindex` written with leading zeros, as in `<input tabindex="01">`. It no longer reports the text in `<a href=/search?tabindex=1>` or a second `tabindex` on the same tag.
  - `H048` leaves alone an aria attribute whose name a template tag writes a part of, as in `<div aria-{{ state }}="true">`, and finds a misspelled one inside a condition.

## [2026.12.23] - 2026-12-30

- Bundle djLint 1.55.4:
  - `H054` leaves more alone where a template decides, such as an input whose type a Mako expression writes, as in `<input type="${kind}">`, or is hidden in one branch of a condition.
  - `H054` finds an `href` written right after the end of a condition, as in `<a {% if a %}class=b{% endif %}href="/x">`.

## [2026.12.22] - 2026-12-30

- Bundle djLint 1.55.3:
  - A tag inside `{% verbatim %}` or `{% raw %}` that is not part of a whole block there no longer changes the indentation of what follows. Before, the `{% if x %}` of `{% raw %}{% if x %}{% endraw %}` opened a block that nothing closed, so every line after it was indented one level too far.
  - Joining a call or a `{% set %}` written across lines no longer needs a second formatting to indent what is around it.
  - The formatter keeps a reference to the at sign, `&#64;`, `&#x40;` or `&commat;`, and `H023` allows it. Angular would read `@if` in text as the start of a block.
  - `H023` reports a reference with the wrong case, such as `&NBSP;`, which a browser shows as it is written.
  - `H045` also reports an iframe whose `title`, `aria-label` and `aria-labelledby` are empty or only whitespace.

## [2026.12.21] - 2026-12-29

- Bundle djLint 1.55.2:
  - Tags written in a `<title>` are text, so they stay as written and no rule reports them. Before, `<title>How to use <div></title>` got `H025` and the rest of the page was indented a level deeper. Template tags in a title are still formatted and checked.
  - A `<script>`, `<style>`, `<pre>` or `<textarea>` in an attribute value no longer hides the markup after it. Before, everything from `placeholder="Paste your <script>"` to the next `</script>` was neither formatted nor checked.
  - What is in a custom element such as `<pre-view>` or `<script-x>` is laid out also when a `<pre>` or a `<script>` comes later on the page.

## [2026.12.20] - 2026-12-29

- Bundle djLint 1.55.1:
  - `H047` no longer reports elements that cannot take focus, such as `<button disabled tabindex="0" aria-hidden="true">` or anything with `inert` or `hidden` (other than `hidden="until-found"`), and leaves alone an `input` whose type a template tag writes.
  - `H047` now reports `tabindex="-0"`, and a link, `iframe` or `summary` with `disabled`, which still takes focus.

## [2026.12.19] - 2026-12-29

- Add the `djlint.formMethodCase` setting for the `--form-method-case` option added in djLint v1.55. It writes the `method` of a form in lowercase, the default, or in uppercase, or leaves it as written. `H029` follows it.
- Bundle djLint 1.55.0:
  - The formatter keeps the space between a `{` and the end tag of a short template block. Before, `{% if open %}{ {% endif %}` became `{% if open %}{{% endif %}`, a syntax error in Jinja.
  - The formatter no longer adds a blank line to a script or a style each time a file is formatted. It did so when text and a template tag come before the opening tag and code follows it on the same line, as in `{% block js %}{{ block.super }}<script>f();`.
  - With `djlint.formatJs` or `djlint.formatCss`, a script or a style on one line in a template block, such as `{% block js %}<script>let a=1;</script>{% endblock %}`, is laid out at once. Before, formatting the file a second time changed it again.
  - The formatter leaves a tag written in an attribute value alone, as in `<p title='<form method="POST">'>`, and formats what is in a custom element such as `<style-card>` as markup.
  - `H029` also finds a method without quotes, as in `<form method=POST>`, and no longer reports `<form-x method="POST">` or `<form @method="POST">`.

## [2026.12.18] - 2026-12-28

- Bundle djLint 1.54.22:
  - `djlint.blankLineAfterTag` leaves a tag with text after it on the same line as written. Before, `Hi {% if a %}x{% endif %}, bye` with `endif` in the setting was split before the comma, which put a space there on the page, and formatting the file again changed it once more.
  - A short element with text and an empty template block is put on one line at once. Before, `<p>{% if a %}` and `{% endif %}</p>text` on two lines needed formatting a second time.

## [2026.12.17] - 2026-12-28

- Bundle djLint 1.54.21:
  - The formatter keeps the space between two runs of a loop. Before, `{% for t in tags %}{{ t }} {% endfor %}` lost it, so the page showed `redgreen` instead of `red green`. It also keeps the spaces at the edges of a `{% block %}`, as in `{% block title %} | About{% endblock %}`, and after a tag that strips the whitespace before it, as in `{%- if title %} ({{ title }}){% endif %}` below `{{ name }}`.
  - In Liquid, the code in a `{% highlight %}` block stays as written, and the linter skips it. Before, the formatter removed the indentation of the code, which broke Python samples. A `{% capture %}` that holds only whitespace stays as written too.
  - A tag written without spaces, such as `{%endif%}`, gets its own line at once. Before, formatting the file a second time moved it.

## [2026.12.16] - 2026-12-27

- Bundle djLint 1.54.20:
  - The formatter leaves the contents of a `<pre>`, a comment, a `{% filter %}` or an untrimmed `{% blocktrans %}` as written also when its opening tag spans several lines, or when its first or last line has text and a template tag. Before, a last line such as `text{% endblocktrans %}` put line breaks into the block, so the text no longer matched its translation.
  - The formatter leaves the tags in a `{% filter %}` or an untrimmed `{% blocktrans %}` as written. Before, `<br/>` became `<br />` there, which breaks the translation too.
  - What follows a call or a `{% set %}` written over several lines keeps its indentation when a comment or an element comes right after it, as in `) }}{# note #}`. Before, the rest of the file was indented too deep.
  - The formatter keeps tuple arguments separate. Before, `{{ f((1, 2), 3) }}` became `{{ f(((1, 2), 3)) }}`, passing one argument instead of two. It also keeps the parentheses of a tuple in `{% set %}`: `{% set x = () %}` became `{% set x =  %}`, a syntax error.
  - With the `jinja` profile, the formatter keeps a dict key without quotes, which is a variable there. Before, `{{ f({a: 1}) }}` became `{{ f({"a": 1}) }}`, which passes another key.

## [2026.12.15] - 2026-12-27

- Bundle djLint 1.54.19:
  - The formatter no longer adds quotes that end the attribute around them. With most profiles, `<a title="{{ f('a') }}">` became `<a title="{{ f("a") }}">`, which breaks the page in Vue and Angular, where the value then ends at `f(`.
  - The formatter keeps strings that hold a delimiter, such as `{{`, `}}` or `{%`, in any template tag. Before, `{{ f("}}") }}` became `{{ f(" }}") }}`, so the page showed another text.
  - The formatter keeps the quotes of a call with several arguments and of a list or a tuple in `{% set %}`. Before, `{{ f("a", "b") }}` became `{{ f('a', 'b') }}`.
  - `{{ f({"a": {"b": c}}, d) }}` no longer gets a space inside its closing braces.
  - A long call or `{% set %}` inside an element, such as `<p>{{ f([{"a": "…"}]) }}</p>`, is laid out at once. Before, formatting the file a second time changed it again.
  - The linter no longer reads the strings of template tags as markup. Before, `<img title="{% trans "Next >" %}" alt="">` was reported by `H013` and `<a title="{{ f("a = b") }}">` by `H012`.

## [2026.12.14] - 2026-12-27

- Bundle djLint 1.54.18:
  - An unquoted attribute value keeps the `/` it ends with. Before, `<a href=https://example.com/>Home</a>` became `<a href="https://example.com" />Home</a>`, which is another address, and `H025` reported its `</a>` as an orphan. Browsers read that `/` as part of the value; write `<img src=a.png />`, with a space, to close a tag.
  - An unquoted attribute value written in a Go or Handlebars block stays unquoted. Before, `{{ if .A }}selected=selected{{ end }}` became `{{ if .A }}selected="selected{{ end }}"`, which leaves a stray `"` in the tag when the condition is false.
  - The space before a parenthesis is kept in any string of a function call, not only in the first argument. Before, `{{ _(name, "a )") }}` became `{{ _(name, "a)") }}`.

## [2026.12.13] - 2026-12-26

- Bundle djLint 1.54.17:
  - The formatter keeps every character reference that stands for syntax, a space, a line break or an invisible character, also with leading zeros, such as `&#034;`, `&#32;`, `&#10;` or `&#x202E;`. Before, `title="say &#034;hi&#034;"` became `title="say "hi""`, which ends the value early, and `<a title=a&#32;b>` became `<a title="a" b>`. `H023` no longer reports these either.
  - A reference djLint does not know is left as written when its name starts with a known one: `href="?a=1&copyright;"` no longer becomes `href="?a=1©right;"`. A reference to a control character such as `&#1;` is no longer deleted.

## [2026.12.12] - 2026-12-26

- Bundle djLint 1.54.16. A mistake in `.djlint_rules.yaml`, such as an entry without `rule:`, a pattern that is no regular expression or an unknown flag, is now reported as a configuration error that names the rule, instead of an internal error. `patterns` given as a string instead of a list is an error too: djLint used to look for each of its characters on its own.

## [2026.12.11] - 2026-12-25

- Bundle djLint 1.54.15:
  - The backslashes of a string in a `{% set %}` or a function call are kept. Before, `{% set phone = "\d{3}-\d{4}" %}` became `"d{3}-d{4}"`, so the page got a different regex, and a call with several arguments, such as `{{ field("\d+", "x") }}`, had them doubled, which changes the string in Nunjucks and Twig.
  - U+2028, U+0085 and other rare line separators in an attribute value, such as text pasted from a word processor into `title`, are kept instead of each becoming a space, and so is a no-break space at the end of a line of a value.
  - With `djlint.formatJs` or `djlint.formatCss`, a form feed or another rare line separator in a string no longer becomes a line break, which broke the script. A script with U+2028 or U+2029 is left as written.
  - With `djlint.formatAttributeJsJson`, text such as `é` or `привет` in a JSON attribute value is no longer rewritten as `\u` escapes.
  - A tag without attributes no longer gets a space before its `>` when `djlint.maxAttributeLength` is `0`.

## [2026.12.10] - 2026-12-24

- Bundle djLint 1.54.14:
  - A comment, `<pre>`, `<script>` or another block the formatter leaves as it is ends only at its own end. Before, a `-->` in a `<pre>` or a `</script>` in a comment ended it early and the text after it was indented again, and a whole block after the end on the same line, as in `two #}{# c #}`, left the rest of the file unformatted.
  - The contents of every Handlebars block are indented, whatever its helper is named: `{{#tr}}`, `{{#> layout}}` and `{{^items}}`, also with `~`. `{{else if x}}` lines up with its `{{#if}}`. List a helper in `djlint.ignoreBlocks` to leave its contents at the level of the block.
  - The text of a multi-line `{{/* */}}`, `{{!-- --}}` or `{{! }}` comment stays as it is, and `{%- comment -%}`, `{%- filter -%}` and `{%- blocktrans -%}` are left alone like the same blocks without `-`.
  - The end tag of a block djLint does not know, such as `{% endelement %}`, a template block opened after other text on its line and an `{% else %}` closed on its own line no longer put what follows at the wrong level. More templates stay the same when they are formatted again.
  - `T038`, `H025` and `H044` report fewer tags that are fine: they pair Handlebars tags with `~`, skip tags in strings and tell the branches of more blocks apart.
  - Files with many trimmed translations, `{% if %}` or `{% for %}` blocks, or tags without an end tag are formatted and linted faster.
- The bundled djLint starts faster: the first file after VS Code starts is formatted about half a second sooner. The download is 21 KB larger.

## [2026.12.9] - 2026-12-24

- Bundle djLint 1.54.13. The text of a multi-line `{# #}` comment that starts right after a template tag, as in `{% if a %}{# note`, is no longer indented again each time the file is formatted. A template block that opens or closes on the first or last line of a comment, `<pre>` or another block left as it is now counts for the indentation of what follows, which could end up a level off before.

## [2026.12.8] - 2026-12-23

- Bundle djLint 1.54.12. What follows a line that closes several tags or blocks, such as `</span></a>` or `{% endif %}{% endfor %}text`, that closes one tag and opens another, such as `</a>, <a href="/">`, or that has a whole tag after a closed block, such as `{% endif %}<em>text</em>`, is no longer indented too deep. Before, the rest of the enclosing block, or of the file, was misaligned.

## [2026.12.7] - 2026-12-23

- A `python_module` rule run by the bundled djLint can import `pydoc`, `cProfile`, `smtplib`, `xmlrpc`, `wsgiref` and the other standard library modules that 2026.12.0 left out, and so can the packages it uses. The extension is about 80 KB bigger to download.
- When the bundled djLint fails, the traceback in the Output panel shows the code and the line numbers of the Python source again, for djLint, its dependencies, the standard library and the extension's own Python. Since the bundled Python lost its comments and docstrings, the numbers were those of the shortened files.
- Bundle djLint 1.54.11. It only changes the npm packages of djLint, so nothing changes in the extension.

## [2026.12.6] - 2026-12-22

- Bundle djLint 1.54.10. It only changes how djLint treats a byte order mark at the start of a file, which VS Code leaves out of the text it gives the extension, so nothing changes in the extension.

## [2026.12.5] - 2026-12-16

- Bundle djLint 1.54.9. It only changes which files the command line picks up, so nothing changes in the extension.

## [2026.12.4] - 2026-12-09

- Bundle djLint 1.54.8. When the formatter spreads a tag's attributes over lines, it no longer breaks a `style` value at the semicolon that ends a character reference such as `&quot;` or `&#39;`, so a CSS string written with them stays whole and the semicolon between two declarations is kept.

## [2026.12.3] - 2026-12-09

- Bundle djLint 1.54.7. When the formatter spreads a tag's attributes over lines, it no longer breaks a `sizes` value inside a CSS function such as `max(125vw, calc(125vh * 2))`, or a `style` value at a semicolon inside a CSS string or `url(...)`. Neither is broken inside template code such as Mako's `${width | n,css_sizes}`. Each size in `sizes` gets its own line.

## [2026.12.2] - 2026-12-04

- Bundle djLint 1.54.5. In a template tag written over several lines, the lines after a nested list, dict or call go back to its level even when the line that closes it starts with something else, as `"c"],` does.

## [2026.12.1] - 2026-12-03

- The extension is about 200 KB smaller to download. djLint and the Python packages it uses come in one archive compressed with zstd, without the test suites some of those packages ship, so VS Code for the Web downloads them in one request instead of ten. The bundled djLint also starts about 60 ms faster, since unpacking one archive takes less time than installing nine wheels.
- Bundle djLint 1.54.4. It only changes how djLint is packaged for npm, so nothing changes in the extension.

## [2026.12.0] - 2026-12-03

- On the desktop, the extension loads about a tenth of its code when VS Code starts. The code that runs your djLint and the code that runs the bundled one each load the first time they're needed.
- Bundle djLint 1.54.3, which loads fewer Python modules.
- The extension is about 1.8 MB smaller to download, a quarter of its size. Its archives are compressed better, and the bundled Python comes without comments and docstrings, as under `python -OO`. It also leaves out the profilers, `pydoc` and similar tools, and the clients and servers of network protocols such as FTP and SMTP, which need sockets it doesn't have, so a `python_module` rule can't import those modules there.

## [2026.11.22] - 2026-11-30

- Bundle djLint 1.54.2. It only changes how djLint is packaged for npm, so nothing changes in the extension.
- Update the bundled vscode-jsonrpc to 10.0.2.

## [2026.11.21] - 2026-11-24

- The README lists `npm i -D djlint` next to uv and pip, and says that the `djlint` on PATH can come from `uv tool install`, pipx or `npm i -g`.
- Update the bundled vscode-jsonrpc to 10.0.1.

## [2026.11.20] - 2026-11-18

- Bundle djLint 1.54.0. It only changes how djLint is packaged for npm, so nothing changes in the extension.

## [2026.11.19] - 2026-11-18

- A djLint the project installs with npm (`npm i -D djlint`) is found in its `node_modules`, after the active Python environment and before `djlint` on PATH. It runs on the Python its npm package comes with, so the machine needs no Python. The older npm package, which only ran pip, isn't picked up this way.

## [2026.11.18] - 2026-11-17

- Bundle djLint 1.53.1. `H042` no longer reports a `<label for>` that points at a `<textarea>`, and the linter no longer skips what follows a custom element whose name starts with that of a raw text element, such as `<preview-card>` or `<script-x>`.

## [2026.11.17] - 2026-11-17

- Bundle djLint 1.53.0. A pattern in `djlint.exclude`, `djlint.extendExclude` or `per-file-ignores` that isn't a valid regular expression, such as the glob `*.min.html`, is reported as an error naming the setting, with the regular expression to write instead. A comma inside `{}` or `[]` in an `exclude` regex, as in `[0-9]{1,2}`, stays part of it; any other comma separates two regexes unless written `\,`. Each item of an `exclude` list in the config file is one regex, commas and all. A `#` comment no longer hides the entries after it, and an empty exclude list, or an entry that is only a comment, no longer excludes every file inside a folder. A `<!-- djlint:off -->` written right before its `<!-- djlint:on -->` no longer hides the rest of the file from the linter, and a `.editorconfig` djLint isn't allowed to read is left out instead of stopping the run.
- The descriptions of `djlint.exclude`, `djlint.extendExclude`, `djlint.useGitignore`, `djlint.configuration` and `djlint.rules` say what the djLint docs now say: the exclude entries are regular expressions matched against whole folder and file names, `djlint.extendExclude` adds to whichever exclude list applies, a comma in an entry is written `\,` unless it sits inside `{}` or `[]`, the configuration file is a global one that the project's own config file overrides, and a `djlint.toml` there needs djLint 1.36.

## [2026.11.16] - 2026-11-17

- Bundle djLint 1.52.0. It warns about settings that won't do what they look like, which the extension now shows: a misspelled name, a rule code no rule has, or a CSS indent without `djlint.formatCss`. A switch in a configuration file takes only `true` or `false`, and a number setting written as `true` or with a fraction is an error. `.editorconfig` is read for each file by its path, as editors read it, and a `pyproject.toml` without djLint settings no longer hides the repository's configuration from a package inside it. New rules: `D058` for a Django tag or comment written over several lines, which Django prints as text, and `D059`, off by default, for runs of `{# #}` lines.
- djLint's warnings about settings that won't do what they look like, such as a misspelled name in `pyproject.toml` or a rule code in `djlint.ignore` that no rule has, now show up as warning notifications. Each shows once, and again after a djLint setting or one of its configuration files changes, or after djLint: Restart. They used to go only to the djLint output channel.
- The descriptions of the djLint settings say what the djLint docs say, in the same words in every language, followed by what is special to the extension. Code, links and setting names in them show as such in all of them; 17 settings showed their backticks as text.

## [2026.11.15] - 2026-11-16

- Bundle djLint 1.50.4. A code in `djlint.include` turns its rule on even when the profile leaves it out, so `T003` now runs without a profile or with `html`, and the setting's description says so. A rule still stays off under a profile it doesn't apply to, such as `T028` under `django`. Without a profile, the linter runs the same rules as with `html`.

## [2026.11.14] - 2026-11-15

- Bundle djLint 1.50.3. It only changes which versions of its own dependencies djLint accepts, so nothing changes in the extension.

## [2026.11.13] - 2026-11-14

- Bundle djLint 1.50.1. The notification for a `.djlint_rules.yaml` that isn't valid YAML says what's wrong with it. It used to show only the line and column. When the last line of a multiline template tag starts with a closing bracket, as in `]) }}`, it lines up with the line that opened that bracket instead of the tag.

## [2026.11.12] - 2026-11-12

- New versions reach the VS Code Marketplace and Open VSX through trusted publishing: GitHub Actions publishes them with short-lived tokens instead of stored access tokens.

## [2026.11.11] - 2026-11-11

- Bundle djLint 1.50.0. A configuration file it can't read, such as a `djlint.toml` with a syntax error, and a number setting that isn't a number in one are now reported as errors. djLint used to skip them and go on with its defaults. An empty `.djlint_rules.yaml` no longer stops djLint from running.
- In a virtual workspace, such as a GitHub repository opened in vscode.dev, a configuration file in the folder that the bundled djLint can't read is reported as an error. It used to be left out, so djLint ran with its defaults.

## [2026.11.10] - 2026-11-07

- Bundle djLint 1.49.10. Its Python API, which the extension runs, no longer builds djLint's command line when it is imported, so djLint starts a little sooner.

## [2026.11.9] - 2026-11-05

- The installed extension is about 4 KB smaller.

## [2026.11.8] - 2026-11-04

- Bundle djLint 1.49.9. Twig's `{% apply %}`, `{% sandbox %}` and `{% guard %}` blocks indent their contents. An end tag that closes no open block, such as `{% endtoc %}`, stays at its level instead of moving everything after it one level to the left. A string written as adjacent literals, as in `{{ _("Hello " "world") }}`, keeps its quotes, and a U+2028 or other Unicode line break in a call's arguments is no longer turned into a line break. H057 now reports a video whose only track has an empty `kind`: browsers read that track as metadata, not captions.
- A `mako` profile for Mako templates, in the profile setting and as the default for the `mako` language, which djLint now formats and lints out of the box. It needs djLint 1.49.8 or later.

## [2026.11.7] - 2026-11-03

- Bundle djLint 1.49.7. A file with many tags that are never closed, such as a half-written template, formats in under a second instead of taking minutes. With `djlint.formatJs` or `djlint.formatCss` on, a second format no longer changes a long `<script>` or `<style>` tag or a ternary written over several lines. A `<script>` that holds a client-side template, such as `type="text/template"`, is left as written.
- The description of `djlint.maxBlankLines` says that the setting has no effect while `djlint.preserveBlankLines` is on.
- The Settings editor groups djLint's settings into sections: the extension itself, files, configuration, the linter, layout, rewrites, and CSS and JavaScript. Within each section they come in the order of `djlint --help`, not in alphabetical order.
- Several settings describe what they do more clearly, in every language. `djlint.include`, for example, now says it turns on linter rules that are off by default. The wording matches djLint's own `--help` and docs.

## [2026.11.6] - 2026-11-03

- Bundle djLint 1.49.4. Formatting a file a second time no longer changes it, so a format on save leaves a formatted file alone. Text inside template tags in attribute values and strings that span lines in template tags is kept as written, a default `type` is dropped only where the browser would read the same type, and long runs of unclosed template tags no longer make formatting take minutes.
- When no default formatter is set for a language, the status bar menu says so, instead of saying that djLint does not format it. It also recognizes `monosans.djlint` as the default formatter however it is capitalized, and shows a path with `$(...)` in it as text.

## [2026.11.5] - 2026-11-03

- Bundle djLint 1.49.3. In a `{% set %}` written across lines, it indents the arguments of a function call the way it indents the items of a list.
- The djLint item in the status bar now appears on templates in the languages djLint formats. Click it or hover over it to turn linting, or linting while typing, on or off for that language, make djLint its formatter, show the logs, restart djLint or open the settings. It turns yellow with a warning when the last format or lint of the file failed.
- The extension follows the display language of VS Code. Its settings, commands, status bar menu and messages are translated into Chinese (Simplified and Traditional), Czech, French, German, Italian, Japanese, Korean, Polish, Portuguese (Brazil), Russian, Spanish and Turkish. Links to the djLint docs, such as a rule's code in the Problems panel, open the docs in that language too. Lint findings and other messages from djLint itself stay in English.

## [2026.11.4] - 2026-11-01

- Bundle djLint 1.49.2. The bundled djLint formats and lints in about half the time, and an installed djLint 1.49.2 answers about three times as fast as 1.49.1.
- On macOS and Linux, djLint keeps running for ten minutes with nothing to do, instead of 30 seconds, so the first format after a pause in work is fast too. Windows keeps 30 seconds, as a running djLint stops `pip install` and `uv sync` in its environment.
- While you type, linting waits at least as long as the last lint took, so a djLint started for every run, which takes about half a second, doesn't run back to back.

## [2026.11.3] - 2026-11-01

- Bundle djLint 1.49.1.
- Add `djlint.lintOnType`, on by default: with `djlint.enableLinting`, findings update after a short pause in typing, as well as on opening and saving.
- The bundled djLint matches `per-file-ignores` against the same path as an installed djLint does.
- Rules on blank lines report what they find in a file with Windows line endings with any djLint older than 1.49 too.
- Cancelling a format or lint while djLint starts no longer holds up the ones after it.
- Removing a workspace folder, or switching the Python environment, no longer keeps djLint running there, so Windows lets you delete the folder.

## [2026.11.2] - 2026-11-01

- Bundle djLint 1.49.0.
- With djLint 1.49 or newer, formatting and linting a typical template take about a tenth of the time, as djLint keeps running while you work, and stops after 30 seconds with nothing to do. If that fails, the extension starts djLint for every run as before, until `djLint: Restart`.
- `exclude`, `extend_exclude` and `use_gitignore` apply to the file you format, and `files` in the configuration no longer gets its files rewritten instead.

## [2026.11.1] - 2026-11-01

- Bundle djLint 1.48.1.

## [2026.11.0] - 2026-11-01

- Pass `djlint.closeVoidTags`, `djlint.customBlocks`, `djlint.customHtml`, `djlint.ignoreBlocks`, `djlint.ignoreCase`, `djlint.maxBlankLines` and `djlint.preserveBlankLines` when linting too, because they change what djLint reports. The linter flagged what the formatter had just kept.
- Show the findings of an installed djLint that also writes a warning to stderr, instead of failing and clearing them. It is logged in the "djLint" output channel, and so is such a warning while formatting.
- Lint again when a document changes during a lint, instead of showing findings at the positions of the older text.
- Keep a finding that a rule module reports on line 0, on the first line, as the bundled djLint does.
- Show a number field for `djlint.indentCss` and the other optional numbers in the Settings UI.
- Say that `djlint.exclude`, `djlint.extendExclude` and `djlint.useGitignore` do not apply to the file in the editor.
- On Windows, go on to the next place to look for djLint, and in the end to the bundled one, when a command does not exist, instead of showing an error on every run. Until now this needed `djlint` on PATH, and also failed for a removed interpreter, or a virtual environment whose base Python is gone.
- Do the same for a shim that says its command is not there, and for a file that cannot run, such as an environment built on another system.
- Go on without the active Python environment if the Python extension does not answer within 30 seconds, instead of leaving formatting and linting waiting. `djLint: Restart` tries again, and so does the extension once it answers.
- Leave the document as it is when djLint prints nothing for one with content, for example when a `djlint.py` next to the template answers to `python -m djlint`, instead of emptying it.
- With `djlint.executablePath` or `djlint.pythonPath` pointing to a version manager's shim, the options passed match the djLint each folder gets.
- Show the djLint in use right after a change of environment or a restart, instead of after the next run.
- Stop showing the whole command line, with the file name in it, when a failed djLint writes nothing to stderr.

## [2026.10.3] - 2026-10-31

- Follow the interpreter selected in the Python extension while `python.useEnvironmentsExtension` is off, which is the default, instead of the environment of the Python Environments extension that it installs.
- Let `djlint.executablePath`, `djlint.pythonPath`, `djlint.useVenv` and `djlint.importStrategy` apply again from the user settings of the local machine in a remote window, and sync with Settings Sync. They can be set per workspace folder and per language.
- Try `python -m djlint` before `python3 -m djlint` when looking on PATH, so a `python` that used to run keeps running.
- Run the djLint of the environment of each project when a workspace folder holds several, and of each language that sets its own `djlint.executablePath` or `djlint.pythonPath`, instead of the one found first for five minutes.
- Detect the version of a djLint found on PATH per folder, because a version manager's shim can pick another one in each.
- Show the djLint of the active file in the status bar, instead of the last one used in the workspace folder.
- Keep the bundled djLint running when the active Python environment changes.
- Pick up a Python extension as soon as it is installed or enabled when there was none, as before 2026.10.2, instead of after `djLint: Restart`.
- Expand `${workspaceFolder}`, `${workspaceFolder:name}`, `${userHome}` and `${env:NAME}` in `djlint.executablePath` and `djlint.pythonPath`.

## [2026.10.2] - 2026-10-31

- Bundle djLint 1.48.0, so the extension works when neither djLint nor Python is installed. It is used automatically when no djLint is found, and it reads the project's configuration files like an installed djLint ([#780](https://github.com/djlint/djlint-vscode/issues/780)).
- Work in VS Code for the Web and in virtual workspaces, with the bundled djLint, which reads the project's configuration files there too. A custom rule with a `python_module` is skipped there.
- Register the formatter and enable linting by default for the `tera-html` language ID, which the main Tera extension gives to `.tera` and `.html.tera` files, and `pos-liquid`, used by platformOS.
- Remove the `hbs` language ID from the defaults. `.hbs` files are `handlebars`. To keep it, add it to `djlint.formatLanguages` and set `djlint.enableLinting` to `true` and `djlint.profile` to `"handlebars"` for it.
- Add the `djlint.importStrategy` setting. `useBundled` always uses the bundled djLint, whatever is installed.
- Honor `per-file-ignores` when linting from the editor, with the bundled djLint and with an installed djLint 1.43 or newer, which added `--stdin-filename` ([#1676](https://github.com/djlint/djlint-vscode/issues/1676)).
- Add a `djLint: Restart` command that detects djLint again, for example after upgrading it in the same environment, and a `djLint: Show Logs` command.
- Show the djLint in use in the language status item of the status bar.
- Detect the installed djLint version and pass only the command-line options that version supports, instead of erroring when a configured option is too new for it. That includes a `djlint.profile` it does not know, such as the default `tera` and `liquid` for djLint before 1.42, which can crash it.
- Remove the `djlint.useNewLinterOutputParser` setting. The extension now picks the most reliable linter output format your djLint supports on its own.
- Refresh diagnostics immediately when a setting that affects linting changes, instead of waiting for the next save. A language's warnings now clear as soon as linting is disabled for it.
- Show the rule code of a diagnostic as a link to its documentation, instead of at the end of the message.
- Underline what djLint found, with the bundled djLint and an installed djLint 1.48 or newer, instead of a single point. A finding over several lines is underlined on its first.
- Put a diagnostic in the right column on a line with an emoji before it.
- Stop an unresponsive djLint from hanging a format or lint indefinitely. Such a run is now given up on, and the stuck process ended, instead of surviving for the rest of the session.
- Error notifications now show what djLint actually reported, instead of the whole failed command followed by its output.
- Always look for `pyproject.toml`/`.djlintrc` starting from the edited file's own folder. Setting `djlint.configuration` or `djlint.rules` previously moved that search to the workspace root, so a monorepo could pick the root config instead of the one next to the file. Relative values for those two settings are still resolved from the workspace root, as documented.
- Read the active Python environment from the [Python Environments extension](https://marketplace.visualstudio.com/items?itemName=ms-python.vscode-python-envs) when it is installed and enabled, falling back to the [Python extension](https://marketplace.visualstudio.com/items?itemName=ms-python.python) otherwise. Interpreters that need extra launch arguments (conda, uv) are now run correctly.
- `djlint.executablePath` and `djlint.pythonPath` now take precedence over the active Python environment instead of being ignored while `djlint.useVenv` is enabled, and both now default to `""` (unset) rather than `"djlint"`/`"python"`. Setting either no longer requires disabling `djlint.useVenv`. Unset, `djlint` on PATH is still found, and so is `python -m djlint`. The old default values mean the same as unset when written out in `settings.json`, so they do not take precedence over the active environment.
- `djlint.pythonPath` is no longer deprecated.
- Remove the `djlint.showInstallError` setting; a missing djLint now falls back to the bundled one instead of showing an error.
- Ship the licenses of everything the package bundles (npm packages, Pyodide, djLint and the Python packages it uses) in `THIRD-PARTY-NOTICES.txt` in the root of the extension, which moved from `dist/`.

## [2026.10.1] - 2026-10-22

- Add `djlint.sortLoadTags` setting for the `--sort-load-tags` option added in djLint v1.47.
- Lower the minimum required VSCode version to 1.106.0.

## [2026.10.0] - 2026-10-19

- Ship the licenses of the bundled npm packages in `dist/THIRD-PARTY-NOTICES.txt`.
- Say in the descriptions of `djlint.useVenv`, `djlint.executablePath` and `djlint.pythonPath` that `djlint.useVenv` has no effect when the Python extension is not installed or is disabled.
- Link the error messages to the installation sections of the README and the djLint docs instead of the top of the page.

## [2026.9.0] - 2026-09-20

- Add settings for the options added in djLint v1.45: `djlint.keepBrInline` (`--keep-br-inline`), `djlint.nameEndblocks` (`--name-endblocks`), `djlint.noEntityFormatting` (`--no-entity-formatting`), `djlint.noIndentInnerHtml` (`--no-indent-inner-html`), `djlint.quoteStyle` (`--quote-style`) and `djlint.sortAttributes` (`--sort-attributes`).
- Add the `all` profile, accepted by djLint since v1.44, to the `djlint.profile` setting, and describe each profile in the settings UI.
- Bring the setting descriptions in line with djLint's own documentation.

## [2026.7.1] - 2026-07-20

- Raise minimal required VSCode version to `v1.107.0`.
- Add `djlint.rules` setting for the `--rules` option added in djLint v1.41.
- Add `askama`, `tera` and `liquid` profiles added in djLint v1.42 to the `djlint.profile` setting.
- Register the formatter and enable linting by default for Askama, Tera, Liquid, Jekyll and Go template language IDs (`askama-html`, `tera`, `liquid`, `jekyll`, `go-template`, `go-tmpl`, `gotemplate`, `GoTemplate`, `gohtml`, `GoHTML`, `gotmpl`, `hugo-html`).
- Register the formatter and enable linting by default for additional Jinja, Nunjucks and Mustache language IDs (`jinja2`, `html-hubl`, `hubl-html`, `html-nunjucks`, `htmlmustache`, `spacebars`).
- Remove the `nj` language ID from the defaults, as no published extension provides it.

## [2026.7.0] - 2026-07-01

- Add support for `--single-attribute-per-line` option added in djLint v1.40.

## [2026.6.3] - 2026-06-21

- Add settings for djLint attribute JavaScript/JSON formatting and preserving class attribute newlines.

## [2026.6.2] - 2026-06-05

- Resolve relative `djlint.executablePath` and `djlint.pythonPath` from the workspace root.

## [2026.6.1] - 2026-06-05

- Lower the minimum vscode version to 1.105.1

## [2026.6.0] - 2026-06-04

- Add `djlint.executablePath` setting for use when `djlint.useVenv` is disabled. `djlint.pythonPath` is now deprecated and is used as a fallback.

## [2025.11.0] - 2025-11-18

- Abort running djLint processes on extension deactivation.

## [2025.9.0] - 2025-09-06

- Cancel previous in-flight djLint runs per document to avoid race conditions and unnecessary work.
- Avoid shared mutable state of RegExp objects in linter.
- Drop support for VSCode < 1.101.
- Update dependencies.

## [2025.5.0] - 2025-05-26

- Fix Markdown syntax in settings description.
- Drop support for VSCode < 1.95.

## [2025.0.0] - 2025-02-14

- Improve settings description and fix typos.

## [2024.10.0] - 2024-10-28

- Rebuild with updated dependencies.

## [2024.7.0] - 2024-07-07

- Allow ignoring install errors by disabling `djlint.showInstallError` setting.
- Require VSCode 1.90 or newer.
- Bump `execa` to v9.3.0.
- Bump `esbuild` to v0.23.0.

## [2024.6.0] - 2024-06-07

- Bump `execa` to 9.2.0.

## [2024.5.3] - 2024-05-20

- Bump `execa` to 9.1.0.
- Require VSCode 1.88 or higher.

## [2024.5.2] - 2024-05-20

- Downgrade `execa` to 8.0.1.

## [2024.5.1] - 2024-05-16

- Rebuild with esbuild v0.21.3.

## [2024.5.0] - 2024-05-08

- Bump bundled `execa` from 8.0.1 to 9.0.0.

## [2023.11.0] - 2023-11-19

- Rebuild with esbuild v0.19.6.

## [2023.8.10] - 2023-08-20

- Add a check to ensure the document has not been linted yet when activating the extension.

## [2023.8.9] - 2023-08-19

- Bump bundled `execa` from 8.0.0 to 8.0.1.

## [2023.8.8] - 2023-08-19

- Bump bundled `execa` from 7.2.0 to 8.0.0.

## [2023.8.7] - 2023-08-07

- Fix not all documents being linted on extension activation.

## [2023.8.6] - 2023-08-07

- Lint only documents with `file` or `vscode-vfs` URI scheme. (#323)
- Add more unsupported cwd URI scheme logs. (#323)

## [2023.8.5] - 2023-08-06

- Don't set cwd for vscode-vfs.

## [2023.8.4] - 2023-08-06

- Add unsupported cwd scheme logs.

## [2023.8.3] - 2023-08-06

- Add cwd scheme check. (#323)

## [2023.8.2] - 2023-08-05

- Remove empty output channel logs.
- Reduce extension size by minifying package.json.

## [2023.8.1] - 2023-08-04

- Use tab instead of 2 spaces for printing errors.

## [2023.8.0] - 2023-08-04

- Set minimum required VSCode version to 1.78.0.
- Improve errors output and logs.
- Use [@vscode/python-extension](https://www.npmjs.com/package/@vscode/python-extension).
- Minor refactoring.

## [2023.7.6] - 2023-07-27

- Update dependencies.
- Minor refactoring.

## [2023.7.5] - 2023-07-07

- Make sure files with git scheme are not linted.

## [2023.7.4] - 2023-07-07

- Improve error handling.

## [2023.7.3] - 2023-07-03

- Use [execa](https://github.com/sindresorhus/execa) for running djLint.

## [2023.7.2] - 2023-07-02

- Replace `djlint.languages` with `djlint.formatLanguages` and language-overridable `djlint.enableLinting` and `djlint.profile`.
- Add logging via VS Code output channels.
- Improve error handling and overall stability.

## [2023.7.1] - 2023-07-01

- Remove `--profile` for `html` language ID in `djlint.languages` setting.

## [2023.7.0] - 2023-07-01

- Add a new, more reliable linter output parser. It requires djLint ≥ 1.25, but you can use the old parser by disabling `djlint.useNewLinterOutputParser`.
- Improve error messages by adding a command to update djLint.

## [2023.6.2] - 2023-06-30

- Replace `djlint.guessProfile` setting with more flexible `djlint.languages` setting, which allows to control for which files types and with which `--profile` parameter djLint runs.
- Change logic of setting current working directory to support relative `djlint.configuration` path.
- Improve the error message that djLint is not installed.
- Add event handlers for changing `djlint.enableLinting` setting.

## [2023.6.1] - 2023-06-13

- Add support for `--max-blank-lines` option added in djLint v1.31.0.

## [2023.6.0] - 2023-06-02

- Add support for `--no-function-formatting` and `--no-set-formatting` options added in djLint v1.30.2.

## [2023.5.2] - 2023-05-30

- Change `djlint.configuration` option type from `string | null` to `string`.
- Minor refactoring.
- Switch from webpack to esbuild.

## [2023.5.1] - 2023-05-28

- Add support for `--no-line-after-yaml` option added in djLint v1.29.0.

## [2023.5.0] - 2023-05-13

- Add support for CLI arguments added in djLint 1.26.0 & 1.27.0.
- Lower minimum required version of VSCode to 1.72.0.
- Make the package smaller by eliminating unnecessary files.

## [2023.4.2] - 2023-04-27

- Add support for CLI arguments added in djLint 1.24.0 & 1.25.0.

## [2023.4.1] - 2023-04-13

- Add support for `--ignore-case` option.

## [2023.4.0] - 2023-04-12

- Add support for `--include` option.

## [2023.3.1] - 2023-03-31

- Remove debug console.log.

## [2023.3.0] - 2023-03-31

- Use [new Python Environment API](https://github.com/microsoft/vscode-python/blob/3269137c4cd0fa8b28b5c5741e54c95b00cd05c8/src/client/apiTypes.ts).

## [2022.10.1] - 2022-10-13

- Improve error handling.

## [2022.10.0] - 2022-10-13

- Fix usage of config file when it is not in the project root.

## [2022.9.0] - 2022-09-13

- Add support for `--configuration` option.
- Some refactoring to make the code more readable and understandable.

## [2022.7.2] - 2022-07-29

- Add support for `--format-css` and `--format-js` options.

## [2022.7.1] - 2022-07-02

- Add `No such option` error handling.

## [2022.7.0] - 2022-07-02

- Add `djlint.preserveLeadingSpace` option.
- Add `djlint.preserveBlankLines` option.
- Add `djlint.requirePragma` option.
- Lower the minimum required version of VSCode from 1.66 to 1.64.

## [2022.6.1] - 2022-06-16

- Add `djlint.guessProfile` option to disable automatic djLint profile guessing.

## [2022.6.0] - 2022-06-14

- Replace the `djlint.indent` option with `djlint.useEditorIndentation`, which is more flexible and more consistent with the VS Code API.

## [2022.5.2] - 2022-05-19

- Minor bug fix.

## [2022.5.1] - 2022-05-19

- Minor performance fix.

## [2022.5.0] - 2022-05-18

- Huge refactoring.
- Remove the djLint installer because it was causing problems. It was decided that it is better to let users install it themselves.
- Fix venv detection.
- Switch to `webpack` for module bundling.

## [1.1.0] - 2022-05-04

- Add support for Nunjucks, Twig, Handlebars and Mustache templates.

## [1.0.7] - 2022-04-13

- Minor improvements.

## [1.0.6] - 2022-04-12

- Huge refactoring.

## [1.0.5] - 2022-03-25

- Set default `indent` to `null`.

## [1.0.4] - 2022-03-05

- Minor improvements.

## [1.0.3] - 2022-02-21

- Code quality improvements.

## [1.0.2] - 2022-02-20

- Fix `djlint.pythonPath` not working.

## [1.0.1] - 2022-02-20

- Remove unneeded output.

## [1.0.0] - 2022-02-20

- Add option to use the Python executable from the current virtual environment.
- Remove `djlint.autoUpdate` option.

## [0.2.1] - 2022-02-19

- Save the current file before formatting.

## [0.2.0] - 2022-02-15

- Add `ignore` option.

## [0.1.1] - 2022-02-06

- Add `Linters` category in `package.json`.

## [0.1.0] - 2022-02-06

- Initial release.
