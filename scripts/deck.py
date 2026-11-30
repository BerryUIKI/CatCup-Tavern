"""Deck editing helpers for the i18n extraction.

Each call adds or extends a namespace in both decks, keeping them in step.
Values are written as TypeScript object entries.
"""

import re

EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'


def _render(entries, indent=8):
    pad = ' ' * indent
    lines = []
    for key, value in entries:
        if "'" in value and '"' not in value:
            lines.append(f'{pad}{key}: "{value}",')
        else:
            escaped = value.replace('\\', '\\\\').replace("'", "\\'")
            lines.append(f"{pad}{key}: '{escaped}',")
    return '\n'.join(lines)


def add(name, en_entries, zh_entries):
    """Add a namespace to both message decks, or merge into an existing one.

    The insertion point is found by matching braces from the deck's own opening
    line, not by searching for a trailing anchor. An anchor string occurs
    anywhere a similar block ends — `zh-CN.ts` holds three top-level objects with
    the same closing brace — and appending at the wrong one puts a namespace
    inside a prose array, which typechecks only as "the deck is missing a key".
    """
    for path, entries, head in (
        (EN, en_entries, 'export const en = {'),
        (ZH, zh_entries, 'export const zhCNMessages:'),
    ):
        source = open(path, encoding='utf-8').read()
        marker = f'\n    {name}: {{'
        if marker in source:
            start = source.index(marker)
            close = source.index('\n    },', start)
            source = source[:close] + '\n' + _render(entries) + source[close:]
        else:
            at = deck_close(source, head)[0]
            source = source[:at] + marker + '\n' + _render(entries) + '\n    },' + source[at:]
        open(path, 'w', encoding='utf-8', newline='\n').write(source)


def deck_close(source, head):
    """The offset of the `}` that closes the object opened after `head`."""
    start = source.index(head)
    depth = 0
    opened = False
    for index in range(start, len(source)):
        character = source[index]
        if not opened:
            if character == '{':
                depth = 1
                opened = True
            continue
        if character == '{':
            depth += 1
        elif character == '}':
            depth -= 1
            if depth == 0:
                return index, source[:index].split('\n').__len__()
    raise SystemExit(f'no closing brace after {head!r}')


def patch(path, pairs):
    source = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in source:
            raise SystemExit(f'{path}: not found: {old[:70]}')
        source = source.replace(old, new, 1)
    open(path, 'w', encoding='utf-8', newline='\n').write(source)


def plural(name, en_forms, zh_forms, comment=None):
    """Add a plural group to both plural decks.

    `en_forms` / `zh_forms` are lists of (CLDR category, message). A language
    declares only the categories it has, so zh-CN usually passes `other` alone.
    """

    def block(forms):
        pad = ' ' * 8
        body = '\n'.join(f"{pad}{category}: {_quote(message)}," for category, message in forms)
        head = f'\n    /** {comment} */' if comment else ''
        return f'{head}\n    {name}: {{\n{body}\n    }},'

    for path, forms, anchor, close in (
        (EN, en_forms, 'export const enPlurals', '\n} as const;'),
        (ZH, zh_forms, 'export const zhCNPlurals', '\n};'),
    ):
        source = open(path, encoding='utf-8').read()
        if f'\n    {name}: {{' in source:
            raise SystemExit(f'{path}: plural "{name}" already exists')
        # Insert before the plural object's own closing brace, which is the last
        # one in the file — the message deck's closes earlier.
        start = source.index(anchor)
        at = source.rindex(close, start)
        source = source[:at] + block(forms) + source[at:]
        open(path, 'w', encoding='utf-8', newline='\n').write(source)


def _quote(value):
    if "'" in value and '"' not in value:
        return f'"{value}"'
    escaped = value.replace('\\', '\\\\').replace("'", "\\'")
    return f"'{escaped}'"


def ensure_hook(path, anchor):
    """Insert `const { t } = useI18n();` after `anchor`, and the import once."""
    source = open(path, encoding='utf-8').read()
    if 'const { t } = useI18n();' not in source:
        if anchor not in source:
            raise SystemExit(f'{path}: anchor not found: {anchor[:50]}')
        source = source.replace(anchor, anchor + '\n    const { t } = useI18n();', 1)
    if "from '../i18n/I18nProvider'" not in source:
        lines = source.split('\n')
        last = max(i for i, line in enumerate(lines) if line.startswith('import '))
        lines.insert(last + 1, "import { useI18n } from '../i18n/I18nProvider';")
        source = '\n'.join(lines)
    if 'pushErrorToast' in source and "from '../lib/toast'" not in source:
        lines = source.split('\n')
        last = max(i for i, line in enumerate(lines) if line.startswith('import '))
        lines.insert(last + 1, "import { useErrorToast } from '../lib/toast';")
        source = '\n'.join(lines)
    open(path, 'w', encoding='utf-8', newline='\n').write(source)
