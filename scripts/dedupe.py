"""Remove duplicate keys inside the top-level message object of a deck.

Works line by line, so it cannot reformat anything it does not delete: a
namespace block is recognised by its opening line and its closing `    },`, and
only repeated `        key:` lines inside one are dropped (the first wins).
"""

import re
import sys

for path in sys.argv[1:]:
    lines = open(path, encoding='utf-8').read().split('\n')
    out = []
    namespace = None
    seen = set()
    removed = 0
    for line in lines:
        opening = re.match(r'^    (\w+): \{$', line)
        if opening:
            namespace = opening.group(1)
            seen = set()
        elif namespace and line == '    },':
            namespace = None
            seen = set()
        elif namespace:
            key = re.match(r'^        (\w+):', line)
            if key:
                if key.group(1) in seen:
                    removed += 1
                    continue
                seen.add(key.group(1))
        out.append(line)
    open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(out))
    print(f'{path}: removed {removed} duplicate keys')
