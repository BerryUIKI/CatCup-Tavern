"""ImportFromInstall: the folder-scan dialog and its alias offer."""

import deck

PATH = 'apps/web/src/components/ImportFromInstall.tsx'

deck.add(
    'importFromInstall',
    [
        ('title', 'Import from another app'),
        (
            'intro',
            'Point at a user folder from another roleplay client — the one that holds {characters}, {chats} and {worlds}. Nothing is copied until you confirm the scan.',
        ),
        ('dataFolder', 'Data folder'),
        ('scan', 'Scan'),
        ('notImported', "Group chats, backgrounds, themes and the other app's own settings are not imported."),
        ('importThese', 'Import these'),
        ('finished', 'Import finished.'),
        ('aliasOffer', 'Give the imported books more names?'),
        (
            'aliasWhy',
            'A book fires when a chat repeats one of its keywords. Asking the active model for the other names each entry answers to closes the gap where the chat says something else — and it is cheapest to do now, while the book is still the thing you are looking at.',
        ),
        ('counting', 'Counting the requests…'),
        ('generate', 'Generate'),
        (
            'aliasCost',
            'Nothing runs unless you ask, and a large book is a real bill — the count above is what it would spend.',
        ),
        ('failed', 'Import failed'),
        ('imported', 'Imported {characters} characters and {chats} chats.'),
        ('countCharacters', 'Characters'),
        ('countChats', 'Chats'),
        ('countWorlds', 'World info'),
        ('countPresets', 'Presets'),
    ],
    [
        ('title', '从其他应用导入'),
        (
            'intro',
            '指向另一个角色扮演客户端的用户文件夹——其中有 {characters}、{chats} 和 {worlds} 的那个。在你确认扫描结果之前，不会复制任何内容。',
        ),
        ('dataFolder', '数据文件夹'),
        ('scan', '扫描'),
        ('notImported', '群聊、背景、主题以及另一个应用自己的设置不会导入。'),
        ('importThese', '导入这些'),
        ('finished', '导入完成。'),
        ('aliasOffer', '给导入的书补充更多名称？'),
        (
            'aliasWhy',
            '一本书只有在聊天中重复出现它的某个关键词时才会触发。让当前模型补出每条词条的其他叫法，可以覆盖聊天里换了说法的情况——而现在做最划算，因为你正在看的就是这本书。',
        ),
        ('counting', '正在计算请求数…'),
        ('generate', '生成'),
        ('aliasCost', '除非你主动开始，否则不会运行；大部头的书花费不低——上面的数量就是它会花掉的。'),
        ('failed', '导入失败'),
        ('imported', '已导入 {characters} 个角色和 {chats} 个聊天。'),
        ('countCharacters', '角色'),
        ('countChats', '聊天'),
        ('countWorlds', '世界书'),
        ('countPresets', '预设'),
    ],
)

deck.plural(
    'importFolders',
    [('one', 'From {count} folder'), ('other', 'From {count} folders')],
    [('other', '来自 {count} 个文件夹')],
    '`importFromInstall` scan: how many user folders the plan read.',
)
deck.plural(
    'importSkippedChats',
    [
        ('one', '{count} chat file could not be matched to an imported character and was skipped.'),
        ('other', '{count} chat files could not be matched to an imported character and were skipped.'),
    ],
    [('other', '有 {count} 个聊天文件无法匹配到已导入的角色，已跳过。')],
    '`importFromInstall`: chats whose character was not in the same import.',
)
deck.plural(
    'importRequests',
    [('one', '{count} request · ~{tokens} tokens'), ('other', '{count} requests · ~{tokens} tokens')],
    [('other', '{count} 次请求 · 约 {tokens} tokens')],
    '`importFromInstall`: what an alias run over one book would cost.',
)

deck.patch(
    PATH,
    [
        (
            """function Counts({ counts }: { counts: { characters: number; chats: number; worlds: number; presets: number } }) {
    return (""",
            """function Counts({
    counts,
    t,
}: {
    counts: { characters: number; chats: number; worlds: number; presets: number };
    t: Translate<Messages>;
}) {
    return (""",
        ),
        (
            """                    ['Characters', counts.characters],
                    ['Chats', counts.chats],
                    ['World info', counts.worlds],
                    ['Presets', counts.presets],""",
            """                    [t('importFromInstall.countCharacters'), counts.characters],
                    [t('importFromInstall.countChats'), counts.chats],
                    [t('importFromInstall.countWorlds'), counts.worlds],
                    [t('importFromInstall.countPresets'), counts.presets],""",
        ),
        (
            """import { api } from '../lib/api';
import { useAppStore } from '../store/app';""",
            """import type { Translate } from '../i18n/core';
import type { Messages } from '../i18n/en';
import { useI18n } from '../i18n/I18nProvider';
import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';
import { useAppStore } from '../store/app';""",
        ),
        (
            """    const pushToast = useAppStore((state) => state.pushToast);

    useEffect(() => {
        if (!open) {""",
            """    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const pushErrorToast = useErrorToast();

    useEffect(() => {
        if (!open) {""",
        ),
        (
            """    const describe = (error: unknown) => (error instanceof Error ? error.message : 'Import failed');

""",
            '',
        ),
        (
            """        } catch (error) {
            pushToast(describe(error), 'error');
        } finally {
            setBusy(false);
        }
    };

    const run = async () => {""",
            """        } catch (error) {
            pushErrorToast('importFromInstall.failed', error);
        } finally {
            setBusy(false);
        }
    };

    const run = async () => {""",
        ),
        (
            """                pushToast(
                    `Imported ${data.result.imported.characters} characters and ${data.result.imported.chats} chats.`,
                    'success',
                );""",
            """                pushToast(
                    t('importFromInstall.imported', {
                        characters: data.result.imported.characters,
                        chats: data.result.imported.chats,
                    }),
                    'success',
                );""",
        ),
        (
            """        } catch (error) {
            pushToast(describe(error), 'error');
        } finally {
            setBusy(false);
        }
    };

    return (""",
            """        } catch (error) {
            pushErrorToast('importFromInstall.failed', error);
        } finally {
            setBusy(false);
        }
    };

    return (""",
        ),
        (
            """            <Modal open={open} onClose={onClose} title="Import from another app" widthClassName="max-w-2xl">""",
            """            <Modal open={open} onClose={onClose} title={t('importFromInstall.title')} widthClassName="max-w-2xl">""",
        ),
        (
            """                    <p className="text-sm leading-relaxed text-muted">
                        Point at a user folder from another roleplay client — the one that holds{' '}
                        <code className="text-parchment-dim">characters</code>,{' '}
                        <code className="text-parchment-dim">chats</code> and{' '}
                        <code className="text-parchment-dim">worlds</code>. Nothing is copied until you confirm the
                        scan.
                    </p>""",
            """                    <p className="text-sm leading-relaxed text-muted">
                        {t('importFromInstall.intro')
                            .split(/(\\{(?:characters|chats|worlds)\\})/)
                            .map((part, index) =>
                                part.startsWith('{') ? (
                                    <code key={index} className="text-parchment-dim">
                                        {part.slice(1, -1)}
                                    </code>
                                ) : (
                                    part
                                ),
                            )}
                    </p>""",
        ),
        (
            """                        <label className="label-text" htmlFor="import-path">
                            Data folder
                        </label>""",
            """                        <label className="label-text" htmlFor="import-path">
                            {t('importFromInstall.dataFolder')}
                        </label>""",
        ),
        (
            """                                {busy && !plan ? <Spinner size={15} /> : <FolderInput size={15} />}
                                Scan""",
            """                                {busy && !plan ? <Spinner size={15} /> : <FolderInput size={15} />}
                                {t('importFromInstall.scan')}""",
        ),
        (
            """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            Group chats, backgrounds, themes and the other app&apos;s own settings are not imported.
                        </p>""",
            """                        <p className="mt-1 text-footnote leading-relaxed text-muted">
                            {t('importFromInstall.notImported')}
                        </p>""",
        ),
        (
            """                            <Counts counts={plan} />
                            <p className="text-footnote leading-relaxed text-muted">
                                From {plan.sources.length} folder{plan.sources.length === 1 ? '' : 's'}
                                {plan.sources.length > 0 ? `: ${plan.sources.join(', ')}` : ''}
                            </p>""",
            """                            <Counts counts={plan} t={t} />
                            <p className="text-footnote leading-relaxed text-muted">
                                {tp('importFolders', plan.sources.length)}
                                {plan.sources.length > 0 ? `: ${plan.sources.join(', ')}` : ''}
                            </p>""",
        ),
        (
            """                                {busy ? <Spinner size={15} /> : <Import size={15} />}
                                Import these""",
            """                                {busy ? <Spinner size={15} /> : <Import size={15} />}
                                {t('importFromInstall.importThese')}""",
        ),
        (
            """                            <p className="text-sm text-parchment">Import finished.</p>
                            <Counts counts={result.imported} />
                            {result.skippedChats.length > 0 ? (
                                <p className="text-xs leading-relaxed text-parchment-dim">
                                    {result.skippedChats.length} chat file
                                    {result.skippedChats.length === 1 ? '' : 's'} could not be matched to an imported
                                    character and {result.skippedChats.length === 1 ? 'was' : 'were'} skipped.
                                </p>
                            ) : null}""",
            """                            <p className="text-sm text-parchment">{t('importFromInstall.finished')}</p>
                            <Counts counts={result.imported} t={t} />
                            {result.skippedChats.length > 0 ? (
                                <p className="text-xs leading-relaxed text-parchment-dim">
                                    {tp('importSkippedChats', result.skippedChats.length)}
                                </p>
                            ) : null}""",
        ),
        (
            """                                    <p className="text-xs font-medium text-parchment-dim">
                                        Give the imported books more names?
                                    </p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        A book fires when a chat repeats one of its keywords. Asking the active model
                                        for the other names each entry answers to closes the gap where the chat says
                                        something else — and it is cheapest to do now, while the book is still the thing
                                        you are looking at.
                                    </p>""",
            """                                    <p className="text-xs font-medium text-parchment-dim">
                                        {t('importFromInstall.aliasOffer')}
                                    </p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        {t('importFromInstall.aliasWhy')}
                                    </p>""",
        ),
        (
            """                                            <Spinner size={12} />
                                            Counting the requests…""",
            """                                            <Spinner size={12} />
                                            {t('importFromInstall.counting')}""",
        ),
        (
            """                                                                {estimate.requests} request
                                                                {estimate.requests === 1 ? '' : 's'} · ~
                                                                {estimate.promptTokens.toLocaleString()} tokens""",
            """                                                                {tp('importRequests', estimate.requests, {
                                                                    tokens: estimate.promptTokens.toLocaleString(),
                                                                })}""",
        ),
        (
            """                                                            <Sparkles size={11} />
                                                            Generate""",
            """                                                            <Sparkles size={11} />
                                                            {t('importFromInstall.generate')}""",
        ),
        (
            """                                    <p className="mt-1 text-footnote text-muted">
                                        Nothing runs unless you ask, and a large book is a real bill — the count above
                                        is what it would spend.
                                    </p>""",
            """                                    <p className="mt-1 text-footnote text-muted">
                                        {t('importFromInstall.aliasCost')}
                                    </p>""",
        ),
    ],
)
