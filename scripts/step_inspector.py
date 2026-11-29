"""Context inspector."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, patch

B = 'apps/web/src/components/'

add(
    'inspector',
    [
        ('title', 'Context inspector'),
        ('tabPrompt', 'Prompt'),
        ('tabWorldInfo', 'World Info'),
        ('tabMemory', 'Memory'),
        ('tabBudget', 'Budget'),
        ('buildFailed', 'Could not build the context.'),
        ('messages', '{count} messages'),
        ('tokensSuffix', '{count} tokens ({counter})'),
        ('overBudget', 'over budget'),
        ('chars', '{count} chars'),
        ('noSummary', 'No summary is stored in this chat yet. Use the Memory button in the chat header to create one, or enable automatic summaries in Settings.'),
        ('storedOn', 'Stored on message {index} · {tokens} tokens in the prompt · {position} · {role}'),
        ('notInjected', 'Not injected (macro only)'),
        ('afterMain', 'After the main prompt'),
        ('inChatAtDepth', 'In chat at depth {depth}'),
        ('beforeMain', 'Before the main prompt'),
        ('unknownPosition', 'Unknown position'),
        ('summary', 'Summary'),
        ('injectedText', 'Injected text'),
        ('macroOnly', 'This summary is not injected into the prompt. The {{summary}} macro still expands to it in cards, presets and world info.'),
        ('books', 'Books: {books} · {passes} scan pass(es) · budget {used}/{limit}'),
        ('none', 'none'),
        ('overflowed', 'overflowed'),
        ('activated', 'Activated ({count})'),
        ('noEntryFired', 'No entry fired for this chat.'),
        ('pass', 'pass {count}'),
        ('beforeCharacter', 'Before character'),
        ('afterCharacter', 'After character'),
        ('authorNoteTop', "Author's note (top)"),
        ('authorNoteBottom', "Author's note (bottom)"),
        ('atDepth', 'At depth'),
        ('examples', 'Examples'),
        ('entry', 'Entry'),
        ('result', 'Result'),
        ('reason', 'Reason'),
        ('passColumn', 'Pass'),
        ('active', 'active'),
        ('skipped', 'skipped'),
        ('tokensInPrompt', '{count} tokens in the assembled prompt, counted with {counter}{exceeded}.'),
        ('exceededSuffix', ' · the budget was exceeded'),
        ('slot', 'Slot'),
        ('tokensColumn', 'Tokens'),
        ('counterEstimate', 'No tokenizer matches the active model, so the counts are a character-based estimate.'),
        ('counterClaude', "Counts use Anthropic's Claude vocabulary, the same one the reference client ships."),
        ('counterExact', 'Counts use the exact tiktoken encoding for the active model, plus four tokens per message.'),
    ],
    [
        ('title', '上下文检查器'),
        ('tabPrompt', '提示词'),
        ('tabWorldInfo', '世界信息'),
        ('tabMemory', '记忆'),
        ('tabBudget', '预算'),
        ('buildFailed', '无法构建上下文。'),
        ('messages', '{count} 条消息'),
        ('tokensSuffix', '{count} 个 token（{counter}）'),
        ('overBudget', '超出预算'),
        ('chars', '{count} 字符'),
        ('noSummary', '这个聊天还没有保存摘要。用聊天标题栏里的「记忆」生成一份，或者到设置里开启自动摘要。'),
        ('storedOn', '保存在第 {index} 条消息上 · 提示词中占 {tokens} 个 token · {position} · {role}'),
        ('notInjected', '未注入（仅宏）'),
        ('afterMain', '主提示词之后'),
        ('inChatAtDepth', '聊天内，深度 {depth}'),
        ('beforeMain', '主提示词之前'),
        ('unknownPosition', '未知位置'),
        ('summary', '摘要'),
        ('injectedText', '注入的文本'),
        ('macroOnly', '这份摘要没有被注入提示词。{{summary}} 宏在角色卡、预设和世界书里仍然会展开成它。'),
        ('books', '世界书：{books} · {passes} 轮扫描 · 预算 {used}/{limit}'),
        ('none', '无'),
        ('overflowed', '已溢出'),
        ('activated', '已激活（{count}）'),
        ('noEntryFired', '这个聊天没有触发任何词条。'),
        ('pass', '第 {count} 轮'),
        ('beforeCharacter', '角色之前'),
        ('afterCharacter', '角色之后'),
        ('authorNoteTop', '作者注（顶部）'),
        ('authorNoteBottom', '作者注（底部）'),
        ('atDepth', '在深度处'),
        ('examples', '示例'),
        ('entry', '词条'),
        ('result', '结果'),
        ('reason', '原因'),
        ('passColumn', '轮次'),
        ('active', '已激活'),
        ('skipped', '已跳过'),
        ('tokensInPrompt', '组装后的提示词共 {count} 个 token，由 {counter} 计数{exceeded}。'),
        ('exceededSuffix', '，已超出预算'),
        ('slot', '槽位'),
        ('tokensColumn', 'Token 数'),
        ('counterEstimate', '没有与当前模型匹配的分词器，因此计数是基于字符数的估算。'),
        ('counterClaude', '计数使用 Anthropic 的 Claude 词表，与参考客户端内置的是同一份。'),
        ('counterExact', '计数使用当前模型对应的精确 tiktoken 编码，每条消息另加四个 token。'),
    ],
)

patch(
    B + 'ContextInspector.tsx',
    [
        ("const TABS: { id: InspectorTab; label: string }[] = [\n"
         "    { id: 'prompt', label: 'Prompt' },\n"
         "    { id: 'worldinfo', label: 'World Info' },\n"
         "    { id: 'memory', label: 'Memory' },\n"
         "    { id: 'budget', label: 'Budget' },\n"
         "];",
         "const TABS: { id: InspectorTab; label: PathNames<Messages> }[] = [\n"
         "    { id: 'prompt', label: 'inspector.tabPrompt' },\n"
         "    { id: 'worldinfo', label: 'inspector.tabWorldInfo' },\n"
         "    { id: 'memory', label: 'inspector.tabMemory' },\n"
         "    { id: 'budget', label: 'inspector.tabBudget' },\n"
         "];"),
        ('title="Context inspector" widthClassName', "title={t('inspector.title')} widthClassName"),
        ('                        {item.label}\n', "                        {t(item.label)}\n"),
        ("{query.error instanceof Error ? query.error.message : 'Could not build the context.'}",
         "{query.error instanceof Error ? query.error.message : t('inspector.buildFailed')}"),
        ('                {context.messages.length} messages · {context.budget.total} tokens ({context.budget.counter})\n'
         "                {context.budget.exceeded ? ' · over budget' : ''}\n",
         "                {t('inspector.messages', { count: context.messages.length })} ·{' '}\n"
         "                {t('inspector.tokensSuffix', { count: context.budget.total, counter: context.budget.counter })}\n"
         "                {context.budget.exceeded ? ` · ${t('inspector.overBudget')}` : ''}\n"),
        ('<span>{message.content.length} chars</span>',
         "<span>{t('inspector.chars', { count: message.content.length })}</span>"),
        ('                No summary is stored in this chat yet. Use the Memory button in the chat header to create one, or enable\n'
         '                automatic summaries in Settings.\n',
         "                {t('inspector.noSummary')}\n"),
        ("                Stored on message {memory.index + 1} · {memory.tokens} tokens in the prompt ·{' '}\n"
         "                {positions[memory.position] ?? 'Unknown position'} · {roles[memory.role] ?? 'system'}\n",
         "                {t('inspector.storedOn', {\n"
         "                    index: memory.index + 1,\n"
         "                    tokens: memory.tokens,\n"
         "                    position: positions[memory.position] ?? t('inspector.unknownPosition'),\n"
         "                    role: roles[memory.role] ?? 'system',\n"
         "                })}\n"),
        ('<h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">Summary</h3>',
         "<h3 className=\"mb-2 text-footnote uppercase tracking-wider text-muted\">{t('inspector.summary')}</h3>"),
        ('<h3 className="mb-2 text-footnote uppercase tracking-wider text-muted">Injected text</h3>',
         "<h3 className=\"mb-2 text-footnote uppercase tracking-wider text-muted\">{t('inspector.injectedText')}</h3>"),
        ('                        This summary is not injected into the prompt. The <code>{\'{{summary}}\'}</code> macro still\n'
         '                        expands to it in cards, presets and world info.\n',
         "                        {t('inspector.macroOnly')}\n"),
        ("                Books: {info.books.length > 0 ? info.books.join(', ') : 'none'} · {info.loops} scan pass(es) · budget{' '}\n"
         '                {info.budget.used}/{info.budget.limit}\n'
         "                {info.budget.overflowed ? ' · overflowed' : ''}\n",
         "                {t('inspector.books', {\n"
         "                    books: info.books.length > 0 ? info.books.join(', ') : t('inspector.none'),\n"
         "                    passes: info.loops,\n"
         "                    used: info.budget.used,\n"
         "                    limit: info.budget.limit,\n"
         "                })}\n"
         "                {info.budget.overflowed ? ` · ${t('inspector.overflowed')}` : ''}\n"),
        ('                    Activated ({activated.length})\n', "                    {t('inspector.activated', { count: activated.length })}\n"),
        ('<p className="text-sm text-muted">No entry fired for this chat.</p>',
         "<p className=\"text-sm text-muted\">{t('inspector.noEntryFired')}</p>"),
        ('{line.loop > 1 ? <span className="text-xs text-muted">pass {line.loop}</span> : null}',
         "{line.loop > 1 ? <span className=\"text-xs text-muted\">{t('inspector.pass', { count: line.loop })}</span> : null}"),
        ('<Bucket title="Before character" entries={info.before} />',
         "<Bucket title={t('inspector.beforeCharacter')} entries={info.before} />"),
        ('<Bucket title="After character" entries={info.after} />',
         "<Bucket title={t('inspector.afterCharacter')} entries={info.after} />"),
        ('<Bucket title="Author\'s note (top)" entries={info.authorNoteTop} />',
         "<Bucket title={t('inspector.authorNoteTop')} entries={info.authorNoteTop} />"),
        ('<Bucket title="Author\'s note (bottom)" entries={info.authorNoteBottom} />',
         "<Bucket title={t('inspector.authorNoteBottom')} entries={info.authorNoteBottom} />"),
        ('                    title="At depth"', "                    title={t('inspector.atDepth')}"),
        ('                    title="Examples"', "                    title={t('inspector.examples')}"),
        ('<th className="px-3 py-2">Entry</th>', "<th className=\"px-3 py-2\">{t('inspector.entry')}</th>"),
        ('<th className="px-3 py-2">Result</th>', "<th className=\"px-3 py-2\">{t('inspector.result')}</th>"),
        ('<th className="px-3 py-2">Reason</th>', "<th className=\"px-3 py-2\">{t('inspector.reason')}</th>"),
        ('<th className="px-3 py-2">Pass</th>', "<th className=\"px-3 py-2\">{t('inspector.passColumn')}</th>"),
        ("{line.activated ? 'active' : 'skipped'}", "{line.activated ? t('inspector.active') : t('inspector.skipped')}"),
        ('                {context.budget.total} tokens in the assembled prompt, counted with {context.budget.counter}\n'
         "                {context.budget.exceeded ? ' · the budget was exceeded' : ''}.\n",
         "                {t('inspector.tokensInPrompt', {\n"
         "                    count: context.budget.total,\n"
         "                    counter: context.budget.counter,\n"
         "                    exceeded: context.budget.exceeded ? t('inspector.exceededSuffix') : '',\n"
         "                })}\n"),
        ('<th className="px-3 py-2">Slot</th>', "<th className=\"px-3 py-2\">{t('inspector.slot')}</th>"),
        ('<th className="px-3 py-2 text-right">Tokens</th>',
         "<th className=\"px-3 py-2 text-right\">{t('inspector.tokensColumn')}</th>"),
        ("                    ? 'No tokenizer matches the active model, so the counts are a character-based estimate.'\n"
         "                    : context.budget.counterSource === 'claude'\n"
         '                      ? "Counts use Anthropic\'s Claude vocabulary, the same one the reference client ships."\n'
         "                      : 'Counts use the exact tiktoken encoding for the active model, plus four tokens per message.'}\n",
         "                    ? t('inspector.counterEstimate')\n"
         "                    : context.budget.counterSource === 'claude'\n"
         "                      ? t('inspector.counterClaude')\n"
         "                      : t('inspector.counterExact')}\n"),
    ],
)
print('done')
