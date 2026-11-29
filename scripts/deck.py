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
    """Add a namespace, or merge into an existing one."""
    for path, entries, anchor in (
        (EN, en_entries, '\n} as const;\n'),
        (ZH, zh_entries, '\n};\n\nexport const zhCNPlurals'),
    ):
        source = open(path, encoding='utf-8').read()
        marker = f'\n    {name}: {{'
        if marker in source:
            # merge before the namespace's closing brace
            start = source.index(marker)
            close = source.index('\n    },', start)
            block = '\n' + _render(entries)
            source = source[:close] + block + source[close:]
        else:
            at = source.index(anchor)
            source = source[:at] + marker + '\n' + _render(entries) + '\n    },' + source[at:]
        open(path, 'w', encoding='utf-8', newline='\n').write(source)


def patch(path, pairs):
    source = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if old not in source:
            raise SystemExit(f'{path}: not found: {old[:70]}')
        source = source.replace(old, new, 1)
    open(path, 'w', encoding='utf-8', newline='\n').write(source)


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
