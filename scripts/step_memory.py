"""Memory dialog."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

add(
    'memory',
    [
        ('updated', 'Summary updated.'),
        ('saved', 'Summary saved.'),
        ('title', 'Memory'),
        (
            'explain',
            'A rolling summary of this chat, injected into the prompt and stored in the chat file on the message '
            'it covers.',
        ),
        ('summary', 'Summary'),
        ('empty', 'Summarize the chat to create the first memory, or write one by hand.'),
        ('noMessages', 'This chat has no messages yet. Start the conversation before creating a summary.'),
        ('summarizeNow', 'Summarize the conversation now'),
        ('summarize', 'Summarize now'),
        ('nothingNew', 'There is nothing new to summarize yet.'),
        ('summarizeFailed', 'Could not summarize this chat.'),
        ('saveFailed', 'Could not save the summary.'),
        ('words', '{count} words'),
        ('target', 'Target {count} words'),
    ],
    [
        ('updated', '摘要已更新。'),
        ('saved', '摘要已保存。'),
        ('title', '记忆'),
        ('explain', '这个聊天的滚动摘要，会注入提示词，并保存在聊天文件里它所覆盖的那条消息上。'),
        ('summary', '摘要'),
        ('empty', '先总结这个聊天来生成第一条记忆，或者直接手写一条。'),
        ('noMessages', '这个聊天还没有消息。先开始对话，再生成摘要。'),
        ('summarizeNow', '立即总结这段对话'),
        ('summarize', '立即总结'),
        ('nothingNew', '目前还没有新的内容可以总结。'),
        ('summarizeFailed', '无法总结这个聊天。'),
        ('saveFailed', '无法保存摘要。'),
        ('words', '{count} 字'),
        ('target', '目标 {count} 字'),
    ],
)

patch(
    B + 'MemoryDialog.tsx',
    [
        ("pushToast('Summary updated.', 'success')", "pushToast(t('memory.updated'), 'success')"),
        ("setNote(result.reason ?? 'There is nothing new to summarize yet.');",
         "setNote(result.reason ?? t('memory.nothingNew'));"),
        ("                pushToast(error instanceof Error ? error.message : 'Could not summarize this chat.', 'error'),",
         "                pushErrorToast('memory.summarizeFailed', error),"),
        ("onSuccess: () => pushToast('Summary saved.', 'success'),", "onSuccess: () => pushToast(t('memory.saved'), 'success'),"),
        ("                    pushToast(error instanceof Error ? error.message : 'Could not save the summary.', 'error'),",
         "                    pushErrorToast('memory.saveFailed', error),"),
        ('title="Memory" widthClassName', "title={t('memory.title')} widthClassName"),
        (
            '                        A rolling summary of this chat, injected into the prompt and stored in the chat file on the\n'
            '                        message it covers.\n',
            "                        {t('memory.explain')}\n",
        ),
        ('                        Summary\n', "                        {t('memory.summary')}\n"),
        ('placeholder="Summarize the chat to create the first memory, or write one by hand."',
         "placeholder={t('memory.empty')}"),
        ('                        This chat has no messages yet. Start the conversation before creating a summary.\n',
         "                        {t('memory.noMessages')}\n"),
        ('title="Summarize the conversation now"', "title={t('memory.summarizeNow')}"),
        ('                            Summarize now\n', "                            {t('memory.summarize')}\n"),
        ('<span>{wordCount(draft)} words</span>', "<span>{t('memory.words', { count: wordCount(draft) })}</span>"),
        ('{memory ? <span>Target {memory.promptWords} words</span> : null}',
         "{memory ? <span>{t('memory.target', { count: memory.promptWords })}</span> : null}"),
    ],
)
ensure_hook(B + 'MemoryDialog.tsx', '    const pushToast = useAppStore((state) => state.pushToast);')
print('done')
