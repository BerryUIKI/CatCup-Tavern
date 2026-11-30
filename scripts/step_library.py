"""CharacterLibrary: the rail, its bulk actions and the tag dialog."""

PATH = 'apps/web/src/components/CharacterLibrary.tsx'
EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    library: {
        emptyTags: 'No characters have all of these tags.',
        emptyFilters: 'No characters match these filters.',
        emptyFavorites: 'No favorites yet. Use the star on a character to keep it here.',
        nothingYet:
            'No characters yet. Create one here, or import a PNG, JSON or CharX card to open the first door.',
        newCharacter: 'New character',
        addSample: 'Add the sample character',
        sort: 'Sort characters',
        sortNameAsc: 'Name (A–Z)',
        sortNameDesc: 'Name (Z–A)',
        sortUpdated: 'Recently changed',
        sortCreated: 'Newest created',
        sortFavorite: 'Favorites first',
        showAll: 'Show all characters',
        showFavorites: 'Show favorites only',
        clearFilters: 'Clear filters',
        shownOf: '{shown} of {total}',
        selected: '{count} selected',
        selectNone: 'None',
        selectAll: 'All',
        done: 'Done',
        favorite: 'Favorite',
        unfavorite: 'Unfavorite',
        addTag: 'Add tag',
        removeTag: 'Remove tag',
        deleteSelected: 'Delete selected',
        favoriteBadge: 'Favorite',
        hasBook: 'Has a character book',
        noTags: 'No tags',
        addToFavorites: 'Add {name} to favorites',
        removeFromFavorites: 'Remove {name} from favorites',
        makeFavorites: 'Add to favorites',
        dropFavorites: 'Remove from favorites',
        takeOutOfShared: 'Take {name} out of the shared scope',
        makeReusable: 'Make {name} reusable in every profile',
        playAs: 'Play as {name}',
        playAsHint: 'Play as this character',
        edit: 'Edit {name}',
        addTagTitle: 'Add a tag',
        removeTagTitle: 'Remove a tag',
        tagBody: '{action} {target}.',
        tagAddAction: 'Add this tag to',
        tagRemoveAction: 'Remove this tag from',
        tagTargetOne: '{count} selected character',
        tagTargetMany: '{count} selected characters',
        tag: 'Tag',
        tagPlaceholder: 'e.g. fantasy',
        tagEmptyHint: 'No tag matches. Press Enter to add it as typed.',
        tagComma: 'Tags cannot contain commas.',
        tagCase: 'Case-insensitive; the spelling already on a card is kept.',
        deleteTitleOne: 'Delete {count} character?',
        deleteTitleMany: 'Delete {count} characters?',
        deleteBody:
            'Their card files and any CharX assets are removed. Chats stay on disk but no longer appear in the library, and this cannot be undone.',
        deleteOne: 'Delete character',
        deleteMany: 'Delete {count} characters',
    },
"""

zh_ns = """    library: {
        emptyTags: '没有角色同时带有这些标签。',
        emptyFilters: '没有角色匹配这些筛选条件。',
        emptyFavorites: '还没有收藏。点角色上的星标就能把它留在这里。',
        nothingYet: '还没有角色。可以在这里新建，或者导入一张 PNG、JSON 或 CharX 角色卡，推开第一扇门。',
        newCharacter: '新建角色',
        addSample: '添加示例角色',
        sort: '角色排序',
        sortNameAsc: '名称（A–Z）',
        sortNameDesc: '名称（Z–A）',
        sortUpdated: '最近修改',
        sortCreated: '最近创建',
        sortFavorite: '收藏优先',
        showAll: '显示全部角色',
        showFavorites: '只显示收藏',
        clearFilters: '清除筛选',
        shownOf: '{shown} / {total}',
        selected: '已选 {count} 个',
        selectNone: '全不选',
        selectAll: '全选',
        done: '完成',
        favorite: '收藏',
        unfavorite: '取消收藏',
        addTag: '添加标签',
        removeTag: '移除标签',
        deleteSelected: '删除所选',
        favoriteBadge: '收藏',
        hasBook: '带有一本角色世界书',
        noTags: '没有标签',
        addToFavorites: '把 {name} 加入收藏',
        removeFromFavorites: '把 {name} 移出收藏',
        makeFavorites: '加入收藏',
        dropFavorites: '移出收藏',
        takeOutOfShared: '把 {name} 移出共享范围',
        makeReusable: '让 {name} 可在所有档案中复用',
        playAs: '扮演 {name}',
        playAsHint: '扮演这个角色',
        edit: '编辑 {name}',
        addTagTitle: '添加标签',
        removeTagTitle: '移除标签',
        tagBody: '{action}{target}。',
        tagAddAction: '把这个标签加给',
        tagRemoveAction: '把这个标签从',
        tagTargetOne: '{count} 个选中的角色',
        tagTargetMany: '{count} 个选中的角色',
        tag: '标签',
        tagPlaceholder: '例如：奇幻',
        tagEmptyHint: '没有匹配的标签。按 Enter 就按输入的添加。',
        tagComma: '标签里不能有逗号。',
        tagCase: '不区分大小写；角色卡上已有的写法会被保留。',
        deleteTitleOne: '删除 {count} 个角色？',
        deleteTitleMany: '删除 {count} 个角色？',
        deleteBody: '它们的角色卡文件以及 CharX 素材都会被删除。聊天仍留在磁盘上，但不会再出现在角色库里。此操作无法撤销。',
        deleteOne: '删除角色',
        deleteMany: '删除 {count} 个角色',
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
    "    /** The library's count line when no filter is on. */\n"
    "    libraryCharacters: {\n        one: '{count} character',\n        other: '{count} characters',\n    },"
)
plural_zh = "    libraryCharacters: {\n        other: '{count} 个角色',\n    },"
for path, close, block in ((EN, '\n} as const;', plural_en), (ZH, '\n};', plural_zh)):
    text = open(path, encoding='utf-8').read()
    at = text.rindex(close)
    open(path, 'w', encoding='utf-8', newline='\n').write(text[:at] + '\n' + block + text[at:])

pairs = [
    (
        """const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
    { value: 'name', label: 'Name (A–Z)' },
    { value: 'name-desc', label: 'Name (Z–A)' },
    { value: 'updated', label: 'Recently changed' },
    { value: 'created', label: 'Newest created' },
    { value: 'favorite', label: 'Favorites first' },
];""",
        """const SORT_OPTIONS: Array<{ value: SortKey; label: PathNames<Messages> }> = [
    { value: 'name', label: 'library.sortNameAsc' },
    { value: 'name-desc', label: 'library.sortNameDesc' },
    { value: 'updated', label: 'library.sortUpdated' },
    { value: 'created', label: 'library.sortCreated' },
    { value: 'favorite', label: 'library.sortFavorite' },
];""",
    ),
    (
        """    const emptyMessage =
        favoritesOnly && tagFilters.size === 0 && !normalizedQuery
            ? 'No favorites yet. Use the star on a character to keep it here.'
            : tagFilters.size > 0 && !favoritesOnly && !normalizedQuery
              ? 'No characters have all of these tags.'
              : 'No characters match these filters.';""",
        """    const emptyMessage: PathNames<Messages> =
        favoritesOnly && tagFilters.size === 0 && !normalizedQuery
            ? 'library.emptyFavorites'
            : tagFilters.size > 0 && !favoritesOnly && !normalizedQuery
              ? 'library.emptyTags'
              : 'library.emptyFilters';""",
    ),
    (
        """            title: `Delete ${count} ${count === 1 ? 'character' : 'characters'}?`,
            description:
                'Their card files and any CharX assets are removed. Chats stay on disk but no longer appear in the library, and this cannot be undone.',
            confirmLabel: count === 1 ? 'Delete character' : `Delete ${count} characters`,""",
        """            title: t(count === 1 ? 'library.deleteTitleOne' : 'library.deleteTitleMany', { count }),
            description: t('library.deleteBody'),
            confirmLabel: t(count === 1 ? 'library.deleteOne' : 'library.deleteMany', { count }),""",
    ),
    (
        """                <p>No characters yet. Create one here, or import a PNG, JSON or CharX card to open the first door.</p>""",
        """                <p>{t('library.nothingYet')}</p>""",
    ),
    (
        """                        <UserPlus size={15} />
                        New character""",
        """                        <UserPlus size={15} />
                        {t('library.newCharacter')}""",
    ),
    (
        """                        Add the sample character""",
        """                        {t('library.addSample')}""",
    ),
    (
        """                        label="Sort characters"
                        hideLabel
                        size="sm"
                        className="min-w-0 flex-1"
                        value={sort}
                        options={SORT_OPTIONS}""",
        """                        label={t('library.sort')}
                        hideLabel
                        size="sm"
                        className="min-w-0 flex-1"
                        value={sort}
                        options={SORT_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))}""",
    ),
    (
        """                        aria-label={favoritesOnly ? 'Show all characters' : 'Show favorites only'}
                        title={favoritesOnly ? 'Show all characters' : 'Show favorites only'}""",
        """                        aria-label={t(favoritesOnly ? 'library.showAll' : 'library.showFavorites')}
                        title={t(favoritesOnly ? 'library.showAll' : 'library.showFavorites')}""",
    ),
    (
        """                        {hasFilters
                            ? `${sorted.length} of ${characters.length}`
                            : `${characters.length} ${characters.length === 1 ? 'character' : 'characters'}`}""",
        """                        {hasFilters
                            ? t('library.shownOf', { shown: sorted.length, total: characters.length })
                            : tp('libraryCharacters', characters.length)}""",
    ),
    (
        """                        <button type="button" onClick={clearFilters} className="text-amber/80 hover:text-amber">
                            Clear filters
                        </button>""",
        """                        <button type="button" onClick={clearFilters} className="text-amber/80 hover:text-amber">
                            {t('library.clearFilters')}
                        </button>""",
    ),
    (
        """                            <span className="font-medium text-parchment-dim">{selectedIds.size} selected</span>""",
        """                            <span className="font-medium text-parchment-dim">
                                {t('library.selected', { count: selectedIds.size })}
                            </span>""",
    ),
    (
        """                                    {allSelected ? 'None' : 'All'}""",
        """                                    {t(allSelected ? 'library.selectNone' : 'library.selectAll')}""",
    ),
    (
        """                                    Done
                                </button>""",
        """                                    {t('library.done')}
                                </button>""",
    ),
    (
        """                                <Star size={12} aria-hidden="true" />
                                Favorite
                            </button>""",
        """                                <Star size={12} aria-hidden="true" />
                                {t('library.favorite')}
                            </button>""",
    ),
    (
        """                                <StarOff size={12} aria-hidden="true" />
                                Unfavorite
                            </button>""",
        """                                <StarOff size={12} aria-hidden="true" />
                                {t('library.unfavorite')}
                            </button>""",
    ),
    (
        """                                <Tag size={12} aria-hidden="true" />
                                Add tag
                            </button>""",
        """                                <Tag size={12} aria-hidden="true" />
                                {t('library.addTag')}
                            </button>""",
    ),
    (
        """                                <Tag size={12} aria-hidden="true" />
                                Remove tag
                            </button>""",
        """                                <Tag size={12} aria-hidden="true" />
                                {t('library.removeTag')}
                            </button>""",
    ),
    (
        """                                <Trash2 size={12} aria-hidden="true" />
                                Delete selected
                            </button>""",
        """                                <Trash2 size={12} aria-hidden="true" />
                                {t('library.deleteSelected')}
                            </button>""",
    ),
    (
        """                    <p>{emptyMessage}</p>""",
        """                    <p>{t(emptyMessage)}</p>""",
    ),
    (
        """                    <button type="button" className="btn-ghost mx-auto mt-3" onClick={clearFilters}>
                        Clear filters
                    </button>""",
        """                    <button type="button" className="btn-ghost mx-auto mt-3" onClick={clearFilters}>
                        {t('library.clearFilters')}
                    </button>""",
    ),
    (
        """                                                    aria-label="Favorite\"""",
        """                                                    aria-label={t('library.favoriteBadge')}""",
    ),
    (
        """                                                    aria-label="Has a character book\"""",
        """                                                    aria-label={t('library.hasBook')}""",
    ),
    (
        """                                                : character.creator || 'No tags'}""",
        """                                                : character.creator || t('library.noTags')}""",
    ),
    (
        """                                            aria-label={
                                                character.fav
                                                    ? `Remove ${character.name} from favorites`
                                                    : `Add ${character.name} to favorites`
                                            }
                                            aria-pressed={character.fav}
                                            title={character.fav ? 'Remove from favorites' : 'Add to favorites'}""",
        """                                            aria-label={t(
                                                character.fav
                                                    ? 'library.removeFromFavorites'
                                                    : 'library.addToFavorites',
                                                { name: character.name },
                                            )}
                                            aria-pressed={character.fav}
                                            title={t(
                                                character.fav
                                                    ? 'library.dropFavorites'
                                                    : 'library.makeFavorites',
                                            )}""",
    ),
    (
        """                                                aria-label={
                                                    character.scope === 'shared'
                                                        ? `Take ${character.name} out of the shared scope`
                                                        : `Make ${character.name} reusable in every profile`
                                                }
                                                title={
                                                    character.scope === 'shared'
                                                        ? 'Take into this profile'
                                                        : 'Reusable in every profile'
                                                }""",
        """                                                aria-label={t(
                                                    character.scope === 'shared'
                                                        ? 'library.takeOutOfShared'
                                                        : 'library.makeReusable',
                                                    { name: character.name },
                                                )}
                                                title={t(
                                                    character.scope === 'shared'
                                                        ? 'shared.takeIntoThisProfile'
                                                        : 'shared.reusableInEveryProfile',
                                                )}""",
    ),
    (
        """                                                aria-label={`Play as ${character.name}`}
                                                title="Play as this character\"""",
        """                                                aria-label={t('library.playAs', { name: character.name })}
                                                title={t('library.playAsHint')}""",
    ),
    (
        """                                            aria-label={`Edit ${character.name}`}""",
        """                                            aria-label={t('library.edit', { name: character.name })}""",
    ),
    (
        """                title={tagAction === 'add' ? 'Add a tag' : 'Remove a tag'}""",
        """                title={t(tagAction === 'add' ? 'library.addTagTitle' : 'library.removeTagTitle')}""",
    ),
    (
        """                    <p className="text-sm leading-relaxed text-muted">
                        {tagAction === 'add' ? 'Add this tag to' : 'Remove this tag from'} {selectedIds.size}{' '}
                        {selectedIds.size === 1 ? 'selected character' : 'selected characters'}.
                    </p>""",
        """                    <p className="text-sm leading-relaxed text-muted">
                        {t('library.tagBody', {
                            action: t(
                                tagAction === 'add'
                                    ? 'library.tagAddAction'
                                    : 'library.tagRemoveAction',
                            ),
                            target: t(
                                selectedIds.size === 1
                                    ? 'library.tagTargetOne'
                                    : 'library.tagTargetMany',
                                { count: selectedIds.size },
                            ),
                        })}
                    </p>""",
    ),
    (
        """                        <span className="label-text">Tag</span>""",
        """                        <span className="label-text">{t('library.tag')}</span>""",
    ),
    (
        """                            placeholder="e.g. fantasy"
                            maxLength={200}
                            emptyHint="No tag matches. Press Enter to add it as typed.\"""",
        """                            placeholder={t('library.tagPlaceholder')}
                            maxLength={200}
                            emptyHint={t('library.tagEmptyHint')}""",
    ),
    (
        """                            {tagInvalid
                                ? 'Tags cannot contain commas.'
                                : 'Case-insensitive; the spelling already on a card is kept.'}""",
        """                            {t(tagInvalid ? 'library.tagComma' : 'library.tagCase')}""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={() => setTagDialogOpen(false)}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={() => setTagDialogOpen(false)}>
                            {t('common.cancel')}
                        </button>""",
    ),
    (
        """                            {tagAction === 'add' ? 'Add tag' : 'Remove tag'}
                        </button>""",
        """                            {t(tagAction === 'add' ? 'library.addTag' : 'library.removeTag')}
                        </button>""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)

source = source.replace(
    "}: CharacterLibraryProps) {\n    const [sort, setSort] = useState<SortKey>(() => {",
    "}: CharacterLibraryProps) {\n    const { t, tp } = useI18n();\n"
    "    const [sort, setSort] = useState<SortKey>(() => {",
    1,
)
if 'const { t, tp } = useI18n();' not in source:
    raise SystemExit('hook anchor not found')
source = source.replace(
    "import { cn } from '../lib/cn';",
    "import type { PathNames } from '../i18n/core';\n"
    "import type { Messages } from '../i18n/en';\n"
    "import { useI18n } from '../i18n/I18nProvider';\n"
    "import { cn } from '../lib/cn';",
    1,
)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
