"""DistillReview: the review sheet the distillation run lands in."""

import deck

PATH = 'apps/web/src/components/DistillReview.tsx'

deck.add(
    'distill',
    [
        ('comment', 'Comment'),
        ('keys', 'Keys'),
        ('keysPlaceholder', 'comma separated'),
        ('keysHint', 'What someone would type in play to bring this up.'),
        ('content', 'Content'),
        ('fieldDescription', 'Description'),
        ('fieldPersonality', 'Personality'),
        ('fieldScenario', 'Scenario'),
        ('fieldFirstMessage', 'First message'),
        ('fieldExampleMessages', 'Example messages'),
        ('worldName', 'World info book name'),
        ('writeTo', 'Write to'),
        ('scopeProfile', 'This profile'),
        ('scopeShared', 'Shared — every profile'),
        ('tabWorldInfo', 'World info ({count})'),
        ('tabCharacters', 'Characters ({count})'),
        ('noEntries', 'This run found no entries.'),
        ('noCharacters', 'This run drafted no characters.'),
        ('foundKept', '{found} found, {kept} kept. Unticked rows are not written.'),
        ('mergeIntoFirst', 'Merge into first'),
        ('includeInMerge', 'Include in a merge'),
        ('selected', 'selected'),
        ('alsoKnownAs', 'also {names}'),
        ('nothingWritten', 'Nothing is written until you accept.'),
        ('untitled', '(untitled)'),
        ('unfiled', 'Unfiled'),
        ('confidenceHigh', 'High'),
        ('confidenceLow', 'Low'),
    ],
    [
        ('comment', '标题'),
        ('keys', '关键词'),
        ('keysPlaceholder', '用逗号分隔'),
        ('keysHint', '玩家在游戏里输入什么会触发这一条。'),
        ('content', '内容'),
        ('fieldDescription', '描述'),
        ('fieldPersonality', '性格'),
        ('fieldScenario', '场景'),
        ('fieldFirstMessage', '开场白'),
        ('fieldExampleMessages', '示例对话'),
        ('worldName', '世界书名称'),
        ('writeTo', '写入到'),
        ('scopeProfile', '本档案'),
        ('scopeShared', '共享——所有档案'),
        ('tabWorldInfo', '世界书（{count}）'),
        ('tabCharacters', '角色（{count}）'),
        ('noEntries', '这次运行没有找到任何词条。'),
        ('noCharacters', '这次运行没有起草任何角色。'),
        ('foundKept', '找到 {found} 条，保留 {kept} 条。没有勾选的行不会被写入。'),
        ('mergeIntoFirst', '合并到第一条'),
        ('includeInMerge', '参与合并'),
        ('selected', '已选中'),
        ('alsoKnownAs', '又名 {names}'),
        ('nothingWritten', '在你点击接受之前，不会写入任何内容。'),
        ('untitled', '（无标题）'),
        ('unfiled', '未归类'),
        ('confidenceHigh', '高'),
        ('confidenceLow', '低'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """import { useMemo, useState } from 'react';

import { cn } from '../lib/cn';""",
            """import { useMemo, useState } from 'react';

import { useI18n } from '../i18n/I18nProvider';
import { cn } from '../lib/cn';""",
        ),
        (
            """function ConfidenceMark({ confidence }: { confidence: 'high' | 'low' }) {
    return (""",
            """function ConfidenceMark({ confidence }: { confidence: 'high' | 'low' }) {
    const { t } = useI18n();
    return (""",
        ),
        (
            """            {confidence === 'high' ? 'High' : 'Low'}""",
            """            {t(confidence === 'high' ? 'distill.confidenceHigh' : 'distill.confidenceLow')}""",
        ),
        (
            """    onChange: (patch: Partial<DistillEntryDraft>) => void;
}) {
    return (
        <>
            <div>
                <label className="label-text" htmlFor={`entry-comment-${entry.comment}-${entry.chapter}`}>
                    Comment
                </label>""",
            """    onChange: (patch: Partial<DistillEntryDraft>) => void;
}) {
    const { t } = useI18n();
    return (
        <>
            <div>
                <label className="label-text" htmlFor={`entry-comment-${entry.comment}-${entry.chapter}`}>
                    {t('distill.comment')}
                </label>""",
        ),
        (
            """                <label className="label-text" htmlFor={`entry-keys-${entry.comment}-${entry.chapter}`}>
                    Keys
                </label>""",
            """                <label className="label-text" htmlFor={`entry-keys-${entry.comment}-${entry.chapter}`}>
                    {t('distill.keys')}
                </label>""",
        ),
        (
            """                    placeholder="comma separated\"""",
            """                    placeholder={t('distill.keysPlaceholder')}""",
        ),
        (
            """                <p className="field-hint">What someone would type in play to bring this up.</p>""",
            """                <p className="field-hint">{t('distill.keysHint')}</p>""",
        ),
        (
            """                <label className="label-text" htmlFor={`entry-content-${entry.comment}-${entry.chapter}`}>
                    Content
                </label>""",
            """                <label className="label-text" htmlFor={`entry-content-${entry.comment}-${entry.chapter}`}>
                    {t('distill.content')}
                </label>""",
        ),
        (
            """    onChange: (patch: Partial<DistillCharacterDraft>) => void;
}) {
    const fields: Array<{ key: keyof DistillCharacterDraft; label: string; rows?: number }> = [
        { key: 'description', label: 'Description', rows: 5 },
        { key: 'personality', label: 'Personality', rows: 3 },
        { key: 'scenario', label: 'Scenario', rows: 3 },
        { key: 'first_mes', label: 'First message', rows: 4 },
        { key: 'mes_example', label: 'Example messages', rows: 3 },
    ];""",
            """    onChange: (patch: Partial<DistillCharacterDraft>) => void;
}) {
    const { t } = useI18n();
    const fields: Array<{ key: keyof DistillCharacterDraft; label: PathNames<Messages>; rows?: number }> = [
        { key: 'description', label: 'distill.fieldDescription', rows: 5 },
        { key: 'personality', label: 'distill.fieldPersonality', rows: 3 },
        { key: 'scenario', label: 'distill.fieldScenario', rows: 3 },
        { key: 'first_mes', label: 'distill.fieldFirstMessage', rows: 4 },
        { key: 'mes_example', label: 'distill.fieldExampleMessages', rows: 3 },
    ];""",
        ),
        (
            """                    <label className="label-text" htmlFor={`character-${field.key}-${character.name}`}>
                        {field.label}
                    </label>""",
            """                    <label className="label-text" htmlFor={`character-${field.key}-${character.name}`}>
                        {t(field.label)}
                    </label>""",
        ),
        (
            """    const [tab, setTab] = useState<Tab>('entries');
    const [selected, setSelected] = useState<Set<number>>(new Set());""",
            """    const { t } = useI18n();
    const [tab, setTab] = useState<Tab>('entries');
    const [selected, setSelected] = useState<Set<number>>(new Set());""",
        ),
        (
            """            const chapter = entry.chapter || 'Unfiled';""",
            """            const chapter = entry.chapter || t('distill.unfiled');""",
        ),
        (
            """    }, [draft.entries]);""",
            """    }, [draft.entries, t]);""",
        ),
        (
            """                    <label className="label-text" htmlFor="distill-world-name">
                        World info book name
                    </label>""",
            """                    <label className="label-text" htmlFor="distill-world-name">
                        {t('distill.worldName')}
                    </label>""",
        ),
        (
            """                        label="Write to"
                        value={scope}
                        onChange={onScopeChange}
                        options={[
                            { value: 'profile', label: 'This profile' },
                            { value: 'shared', label: 'Shared — every profile' },
                        ]}""",
            """                        label={t('distill.writeTo')}
                        value={scope}
                        onChange={onScopeChange}
                        options={[
                            { value: 'profile', label: t('distill.scopeProfile') },
                            { value: 'shared', label: t('distill.scopeShared') },
                        ]}""",
        ),
        (
            """                        ['entries', `World info (${kept})`, BookOpen],
                        ['characters', `Characters (${keptCharacters})`, UserRound],""",
            """                        ['entries', t('distill.tabWorldInfo', { count: kept }), BookOpen],
                        ['characters', t('distill.tabCharacters', { count: keptCharacters }), UserRound],""",
        ),
        (
            """                            This run found no entries.""",
            """                            {t('distill.noEntries')}""",
        ),
        (
            """                                {draft.entries.length} found, {kept} kept. Unticked rows are not written.""",
            """                                {t('distill.foundKept', { found: draft.entries.length, kept })}""",
        ),
        (
            """                                Merge into first""",
            """                                {t('distill.mergeIntoFirst')}""",
        ),
        (
            """                                            header={entry.comment || '(untitled)'}""",
            """                                            header={entry.comment || t('distill.untitled')}""",
        ),
        (
            """                                                        <span className="text-caption text-amber">selected</span>""",
            """                                                        <span className="text-caption text-amber">
                                                            {t('distill.selected')}
                                                        </span>""",
        ),
        (
            """                                                Include in a merge""",
            """                                                {t('distill.includeInMerge')}""",
        ),
        (
            """                            This run drafted no characters.""",
            """                            {t('distill.noCharacters')}""",
        ),
        (
            """                                                <span className="truncate text-footnote text-muted">
                                                    also {character.aliases.join(', ')}
                                                </span>""",
            """                                                <span className="truncate text-footnote text-muted">
                                                    {t('distill.alsoKnownAs', { names: character.aliases.join(', ') })}
                                                </span>""",
        ),
        (
            """                <Check className="size-3.5 text-sage" />
                Nothing is written until you accept.""",
            """                <Check className="size-3.5 text-sage" />
                {t('distill.nothingWritten')}""",
        ),
        (
            """import type { DistillCharacterDraft, DistillEntryDraft, ItemScope } from '@catcup/shared';""",
            """import type { DistillCharacterDraft, DistillEntryDraft, ItemScope } from '@catcup/shared';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';""",
        ),
    ],
)
