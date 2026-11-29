"""Drop from PENDING every file the checker now reports clean.

Run after a batch; keeps the ratchet honest without hand-editing its list.
"""

import re
import subprocess

SOURCE = 'scripts/check-i18n.mjs'

out = subprocess.run(['node', 'scripts/i18n-queue.mjs'], capture_output=True, text=True, encoding='utf-8').stdout
cleared = re.findall(r'^(apps/web/src/components/[^:]+): CLEAR', out, re.M)

if not cleared:
    print('nothing to prune')
    raise SystemExit(0)

source = open(SOURCE, encoding='utf-8').read()
for path in cleared:
    source = source.replace(f"    '{path}',\n", '')

open(SOURCE, 'w', encoding='utf-8', newline='\n').write(source)
print('pruned:', ', '.join(cleared))
