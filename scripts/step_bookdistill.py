"""BookDistillDialog: upload, run and hand a book to the review sheet."""

PATH = 'apps/web/src/components/BookDistillDialog.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    bookDistill: {
        steps: 'Distillation steps',
        stepChoose: 'Choose',
        stepRun: 'Run',
        stepReview: 'Review',
        stopped: 'The run was stopped. Nothing was written.',
        runFailed: 'The run failed',
        badExtension: 'Books must be .txt, .md or .epub files.',
        readFailed: 'The book could not be read',
        writeFailed: 'The draft could not be written',
        wrote: 'Wrote {entries} and {characters}.',
        chaptersProgress: '{done} of {total} chapters',
        title: 'Distil from a book',
        reattach: 'Reattach to a running book',
        uploadSection: 'Upload a book',
        dropHere: 'Drop a book here, or choose one.',
        dropHint: 'A .txt, .md or .epub file, up to 20 MB.',
        reading: 'Reading…',
        chooseFile: 'Choose a file',
        alreadyUploaded: 'Already uploaded',
        chapters: 'chapter',
        deleteBook: 'Delete {name}',
        elsewhere: 'Distil somewhere else',
        elsewhereHint:
            'Download this pipeline as a Claude Skill: the same prompts and output contract, for a book distilled in Claude Code with no server run.',
        skill: 'Skill',
        skillHint: 'Download the prompts and output contract as a Claude Skill',
        about: ' · about {requests} and {tokens} prompt tokens',
        sectionsExplain:
            'Sections only writes one world info entry per chapter, straight from the text, with no model call. It costs nothing and finishes immediately.',
        modelExplain:
            'A model draft reads every chapter, merges what it finds and writes each recurring character up as a card. It costs one request per chapter plus one per recurring entity.',
        mode: 'Mode',
        modeSections: 'Sections only',
        modeSectionsHint: 'Free, instant, one entry per chapter',
        modeModel: 'Model draft',
        modeModelHint: 'Reads the book and writes up what it finds',
        model: 'Model',
        providerDefault: 'Provider default',
        noProvider:
            'The model draft needs an enabled provider with at least one model. Configure one in Settings → Providers.',
        modelOnce: 'The choice applies to this run only; it is not saved.',
        stop: 'Stop',
        start: 'Start',
        chooseAnother: 'Choose another book',
        acceptSelected: 'Accept selected',
        back: 'Back',
    },
"""

zh_ns = """    bookDistill: {
        steps: '提炼步骤',
        stepChoose: '选择',
        stepRun: '运行',
        stepReview: '检查',
        stopped: '这次运行已停止，没有写入任何内容。',
        runFailed: '运行失败',
        badExtension: '只能使用 .txt、.md 或 .epub 文件。',
        readFailed: '无法读取这本书',
        writeFailed: '无法写入草稿',
        wrote: '写入了 {entries}和 {characters}。',
        chaptersProgress: '{total} 章中的 {done} 章',
        title: '从书里提炼',
        reattach: '回到正在运行的书',
        uploadSection: '上传一本书',
        dropHere: '把书拖到这里，或者选择文件。',
        dropHint: '.txt、.md 或 .epub 文件，最大 20 MB。',
        reading: '读取中…',
        chooseFile: '选择文件',
        alreadyUploaded: '已上传',
        chapters: '章',
        deleteBook: '删除 {name}',
        elsewhere: '换个地方提炼',
        elsewhereHint:
            '把这套流程下载成一个 Claude Skill：同样的提示词和输出约定，可以在 Claude Code 里提炼一本书，无需运行服务器。',
        skill: 'Skill',
        skillHint: '把提示词和输出约定下载为 Claude Skill',
        about: ' · 约 {requests}，{tokens} prompt tokens',
        sectionsExplain:
            '「仅按章节」会为每一章直接生成一条世界书词条，不调用模型。不产生费用，而且立刻完成。',
        modelExplain:
            '模型草稿会读完整本书，合并找到的内容，并把每个反复出现的角色写成一张角色卡。每章一次请求，每个反复出现的实体再一次。',
        mode: '模式',
        modeSections: '仅按章节',
        modeSectionsHint: '免费、即时，每章一条词条',
        modeModel: '模型草稿',
        modeModelHint: '读完整本书，写出它找到的内容',
        model: '模型',
        providerDefault: '服务商默认',
        noProvider: '模型草稿需要一个已启用、且至少有一个模型的服务商。请在「设置 → 服务商」中配置。',
        modelOnce: '这个选择只对本次运行生效，不会被保存。',
        stop: '停止',
        start: '开始',
        chooseAnother: '换一本书',
        acceptSelected: '接受所选',
        back: '返回',
    },
"""


def insert(src, head, block):
    start = src.index(head)
    depth = 0
    opened = False
    for index in range(start, len(src)):
        character = src[index]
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
                return src[:index] + block + src[index:]
    raise SystemExit('no closing brace')


for path, head, block in ((EN, 'export const en = {', en_ns), (ZH, 'export const zhCNMessages:', zh_ns)):
    text = open(path, encoding='utf-8').read()
    open(path, 'w', encoding='utf-8', newline='\n').write(insert(text, head, block))

plural_en = (
    "    /** A book's chapter count, in the upload list and the run card. */\n"
    "    bookChapters: {\n        one: '{count} chapter',\n        other: '{count} chapters',\n    },\n"
    "    /** A distilled book's estimated cost: how many requests a model draft makes. */\n"
    "    distillRequests: {\n        one: '{count} request',\n        other: '{count} requests',\n    },\n"
    "    /** The review step's report: how many world info entries were written. */\n"
    "    distillEntries: {\n        one: '{count} entry',\n        other: '{count} entries',\n    },\n"
    "    /** The same report: how many characters were written. */\n"
    "    distillCharacters: {\n        one: '{count} character',\n        other: '{count} characters',\n    },"
)
plural_zh = (
    "    bookChapters: {\n        other: '{count} 章',\n    },\n"
    "    distillRequests: {\n        other: '{count} 次请求',\n    },\n"
    "    distillEntries: {\n        other: '{count} 条词条',\n    },\n"
    "    distillCharacters: {\n        other: '{count} 个角色',\n    },"
)
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """function Stepper({ step }: { step: Step }) {
    const steps: Array<[Step, string]> = [
        ['choose', 'Choose'],
        ['run', 'Run'],
        ['review', 'Review'],
    ];""",
        """function Stepper({ step }: { step: Step }) {
    const { t } = useI18n();
    const steps: Array<[Step, string]> = [
        ['choose', 'bookDistill.stepChoose'],
        ['run', 'bookDistill.stepRun'],
        ['review', 'bookDistill.stepReview'],
    ];""",
    ),
    (
        """                    <span className={index === active ? 'text-parchment' : 'text-muted'}>{label}</span>""",
        """                    <span className={index === active ? 'text-parchment' : 'text-muted'}>
                        {t(label as PathNames<Messages>)}
                    </span>""",
    ),
    (
        """        <ol aria-label="Distillation steps" className="flex items-center gap-2 text-xs">""",
        """        <ol aria-label={t('bookDistill.steps')} className="flex items-center gap-2 text-xs">""",
    ),
    (
        """                    <span
                        className={cn(
                            'flex size-5 items-center justify-center rounded-full text-caption tabular-nums',
                            index === active
                                ? 'bg-amber text-ink'
                                : index < active
                                  ? 'bg-sage/25 text-sage'
                                  : 'bg-surface-3 text-muted',
                        )}
                    >
                        {index + 1}
                    </span>""",
        """                    <span
                        className={cn(
                            'flex size-5 items-center justify-center rounded-full text-caption tabular-nums',
                            index === active
                                ? 'bg-amber text-ink'
                                : index < active
                                  ? 'bg-sage/25 text-sage'
                                  : 'bg-surface-3 text-muted',
                        )}
                    >
                        {index + 1}
                    </span>""",
    ),
    (
        """                pushToast('The run was stopped. Nothing was written.', 'info');""",
        """                pushToast(t('bookDistill.stopped'), 'info');""",
    ),
    (
        """                    pushToast(error instanceof Error ? error.message : 'The run failed', 'error');""",
        """                    pushToast(error instanceof Error ? error.message : t('bookDistill.runFailed'), 'error');""",
    ),
    (
        """        [book?.id, book?.name, mode, pushToast],""",
        """        [book?.id, book?.name, mode, pushToast, t],""",
    ),
    (
        """            pushToast('Books must be .txt, .md or .epub files.', 'info');""",
        """            pushToast(t('bookDistill.badExtension'), 'info');""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'The book could not be read', 'error');""",
        """            pushToast(error instanceof Error ? error.message : t('bookDistill.readFailed'), 'error');""",
    ),
    (
        """            pushToast(
                `Wrote ${draft.entries.filter((entry) => entry.accepted).length} entries and ${result.characterIds.length} characters.`,
                'success',
            );""",
        """            pushToast(
                t('bookDistill.wrote', {
                    entries: tp(
                        'distillEntries',
                        draft.entries.filter((entry) => entry.accepted).length,
                    ),
                    characters: tp('distillCharacters', result.characterIds.length),
                }),
                'success',
            );""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'The draft could not be written', 'error');""",
        """            pushToast(error instanceof Error ? error.message : t('bookDistill.writeFailed'), 'error');""",
    ),
    (
        """    const chunkSummary = run
        ? `${run.chunks.filter((chunk) => chunk.state === 'done').length} of ${run.chunks.length} chapters`
        : '';""",
        """    const chunkSummary = run
        ? t('bookDistill.chaptersProgress', {
              done: run.chunks.filter((chunk) => chunk.state === 'done').length,
              total: run.chunks.length,
          })
        : '';""",
    ),
    (
        """        <Modal open={open} onClose={onClose} title="Distil from a book" widthClassName="max-w-4xl">""",
        """        <Modal open={open} onClose={onClose} title={t('bookDistill.title')} widthClassName="max-w-4xl">""",
    ),
    (
        """                            <RotateCw className="size-3.5" />
                            Reattach to a running book""",
        """                            <RotateCw className="size-3.5" />
                            {t('bookDistill.reattach')}""",
    ),
    (
        """                            aria-label="Upload a book\"""",
        """                            aria-label={t('bookDistill.uploadSection')}""",
    ),
    (
        """                            <p className="text-sm text-parchment">Drop a book here, or choose one.</p>
                            <p className="field-hint">A `.txt`, `.md` or `.epub` file, up to 20 MB.</p>""",
        """                            <p className="text-sm text-parchment">{t('bookDistill.dropHere')}</p>
                            <p className="field-hint">{t('bookDistill.dropHint')}</p>""",
    ),
    (
        """                                {upload.isPending ? 'Reading…' : 'Choose a file'}""",
        """                                {t(upload.isPending ? 'bookDistill.reading' : 'bookDistill.chooseFile')}""",
    ),
    (
        """                                <h3 className="text-footnote uppercase tracking-[0.14em] text-muted">
                                    Already uploaded
                                </h3>""",
        """                                <h3 className="text-footnote uppercase tracking-[0.14em] text-muted">
                                    {t('bookDistill.alreadyUploaded')}
                                </h3>""",
    ),
    (
        """                                                <span className="ml-2 text-footnote text-muted">
                                                    {item.sections.length} chapter
                                                    {item.sections.length === 1 ? '' : 's'}
                                                </span>""",
        """                                                <span className="ml-2 text-footnote text-muted">
                                                    {tp('bookChapters', item.sections.length)}
                                                </span>""",
    ),
    (
        """                                                aria-label={`Delete ${item.name}`}""",
        """                                                aria-label={t('bookDistill.deleteBook', { name: item.name })}""",
    ),
    (
        """                                    <p className="text-xs font-medium text-parchment-dim">Distil somewhere else</p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        Download this pipeline as a Claude Skill: the same prompts and output contract,
                                        for a book distilled in Claude Code with no server run.
                                    </p>""",
        """                                    <p className="text-xs font-medium text-parchment-dim">
                                        {t('bookDistill.elsewhere')}
                                    </p>
                                    <p className="mt-0.5 text-footnote leading-relaxed text-muted">
                                        {t('bookDistill.elsewhereHint')}
                                    </p>""",
    ),
    (
        """                                    title="Download the prompts and output contract as a Claude Skill"
                                >
                                    <Download size={13} />
                                    Skill
                                </a>""",
        """                                    title={t('bookDistill.skillHint')}
                                >
                                    <Download size={13} />
                                    {t('bookDistill.skill')}
                                </a>""",
    ),
    (
        """                            <p className="mt-1 text-xs text-muted">
                                {book.sections.length} chapter{book.sections.length === 1 ? '' : 's'}
                                {estimate
                                    ? ` · about ${estimate.chunks} request${estimate.chunks === 1 ? '' : 's'} and ${estimate.promptTokens.toLocaleString()} prompt tokens`
                                    : ''}
                            </p>""",
        """                            <p className="mt-1 text-xs text-muted">
                                {tp('bookChapters', book.sections.length)}
                                {estimate
                                    ? t('bookDistill.about', {
                                          requests: tp('distillRequests', estimate.chunks),
                                          tokens: estimate.promptTokens.toLocaleString(),
                                      })
                                    : ''}
                            </p>""",
    ),
    (
        """                                {mode === 'sections'
                                    ? 'Sections only writes one world info entry per chapter, straight from the text, with no model call. It costs nothing and finishes immediately.'
                                    : 'A model draft reads every chapter, merges what it finds and writes each recurring character up as a card. It costs one request per chapter plus one per recurring entity.'}""",
        """                                {t(
                                    mode === 'sections'
                                        ? 'bookDistill.sectionsExplain'
                                        : 'bookDistill.modelExplain',
                                )}""",
    ),
    (
        """                            <legend className="label-text">Mode</legend>
                            {(
                                [
                                    ['sections', 'Sections only', 'Free, instant, one entry per chapter'],
                                    ['model', 'Model draft', 'Reads the book and writes up what it finds'],
                                ] as const
                            ).map(([value, label, hint]) => (""",
        """                            <legend className="label-text">{t('bookDistill.mode')}</legend>
                            {(
                                [
                                    [
                                        'sections',
                                        'bookDistill.modeSections',
                                        'bookDistill.modeSectionsHint',
                                    ],
                                    ['model', 'bookDistill.modeModel', 'bookDistill.modeModelHint'],
                                ] as const
                            ).map(([value, label, hint]) => (""",
    ),
    (
        """                                        <span className="block text-sm text-parchment">{label}</span>
                                        <span className="block text-footnote text-muted">{hint}</span>""",
        """                                        <span className="block text-sm text-parchment">{t(label)}</span>
                                        <span className="block text-footnote text-muted">{t(hint)}</span>""",
    ),
    (
        """                                    label="Model"
                                    disabled={!ready || models.length === 0}
                                    value={model}
                                    onChange={setModel}
                                    options={[
                                        { value: '', label: 'Provider default' },
                                        ...models.map((item) => ({ value: item, label: item })),
                                    ]}""",
        """                                    label={t('bookDistill.model')}
                                    disabled={!ready || models.length === 0}
                                    value={model}
                                    onChange={setModel}
                                    options={[
                                        { value: '', label: t('bookDistill.providerDefault') },
                                        ...models.map((item) => ({ value: item, label: item })),
                                    ]}""",
    ),
    (
        """                                    <p className="field-hint text-danger">
                                        The model draft needs an enabled provider with at least one model. Configure one
                                        in Settings → Providers.
                                    </p>
                                ) : (
                                    <p className="field-hint">The choice applies to this run only; it is not saved.</p>
                                )}""",
        """                                    <p className="field-hint text-danger">{t('bookDistill.noProvider')}</p>
                                ) : (
                                    <p className="field-hint">{t('bookDistill.modelOnce')}</p>
                                )}""",
    ),
    (
        """                                    <Square className="size-3.5" />
                                    Stop""",
        """                                    <Square className="size-3.5" />
                                    {t('bookDistill.stop')}""",
    ),
    (
        """                                    <Play className="size-4" />
                                    Start
                                </button>""",
        """                                    <Play className="size-4" />
                                    {t('bookDistill.start')}
                                </button>""",
    ),
    (
        """                                Choose another book""",
        """                                {t('bookDistill.chooseAnother')}""",
    ),
    (
        """                                {accept.isPending ? <Spinner size={15} /> : null}
                                Accept selected""",
        """                                {accept.isPending ? <Spinner size={15} /> : null}
                                {t('bookDistill.acceptSelected')}""",
    ),
    (
        """                            <button className="btn-ghost" onClick={() => setStep('run')} type="button">
                                Back
                            </button>""",
        """                            <button className="btn-ghost" onClick={() => setStep('run')} type="button">
                                {t('bookDistill.back')}
                            </button>""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "    const pushToast = useAppStore((state) => state.pushToast);",
    "    const pushToast = useAppStore((state) => state.pushToast);\n    const { t, tp } = useI18n();",
    1,
)
if "const { t, tp } = useI18n();" not in source:
    raise SystemExit('hook anchor not found')
source = source.replace(
    "import { cn } from '../lib/cn';",
    "import { useI18n } from '../i18n/I18nProvider';\nimport { cn } from '../lib/cn';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
