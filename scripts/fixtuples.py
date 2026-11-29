"""Convert stray Python tuple lines inside a deck to object entries."""

import re

for path in ('apps/web/src/i18n/zh-CN.ts', 'apps/web/src/i18n/en.ts'):
    lines = open(path, encoding='utf-8').read().split('\n')
    out = []
    fixed = 0
    for line in lines:
        match = re.match(r"^        \('(\w+)', (.*)\),$", line)
        if match:
            out.append(f'        {match.group(1)}: {match.group(2)},')
            fixed += 1
        else:
            out.append(line)
    open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(out))
    print(f'{path}: fixed {fixed}')
