EN = 'apps/web/src/i18n/en.ts'
ZH = 'apps/web/src/i18n/zh-CN.ts'

en_ns = """    profileSettings: {
        actionFailed: 'The profile action failed.',
        created: 'Created {name}.',
        renamed: 'Profile renamed.',
        switched: 'Switched to {name}.',
        restored: 'Restored {name}.',
        archivedToast: 'Archived {name}.',
        deletedToast: 'Deleted {name}.',
        archived: 'Archived',
        archivedHeading: 'Archived',
        restore: 'Restore',
        delete: 'Delete',
        makeActive: 'Make active',
        rename: 'Rename',
        renameTitle: 'Rename profile',
        renameProfile: 'Rename {name}',
        archive: 'Archive',
        archiveProfile: 'Archive {name}',
        cannotArchiveActive: 'The active profile cannot be archived',
        intro: 'A profile is its own cast, lorebooks, presets and settings. The provider list is shared.',
        newProfile: 'New profile',
        name: 'Name',
        namePlaceholder: 'e.g. Novel',
        copyFrom: 'Copy configuration from {name}',
        theActiveProfile: 'the active profile',
        copyFromHint: 'Settings, regex and personas only — the cast, chats, lorebooks and presets start empty.',
        create: 'Create',
        thisProfile: 'this profile',
        deleteTitle: 'Delete {name} permanently?',
        deleteBody: 'The folder and everything in it is removed from disk. This cannot be undone.',
        archiveTitle: 'Archive {name}?',
        archiveBody: 'Its {summary} move to the archive. Nothing is deleted, and Restore brings them back.',
        deleteForever: 'Delete permanently',
    },
"""
zh_ns = """    profileSettings: {
        actionFailed: '档案操作失败。',
        created: '已创建 {name}。',
        renamed: '档案已重命名。',
        switched: '已切换到 {name}。',
        restored: '已恢复 {name}。',
        archivedToast: '已归档 {name}。',
        deletedToast: '已删除 {name}。',
        archived: '已归档',
        archivedHeading: '已归档',
        restore: '恢复',
        delete: '删除',
        makeActive: '设为当前',
        rename: '重命名',
        renameTitle: '重命名档案',
        renameProfile: '重命名 {name}',
        archive: '归档',
        archiveProfile: '归档 {name}',
        cannotArchiveActive: '当前档案不能归档',
        intro: '每个档案有自己的角色、世界书、预设和设置。服务商列表是共用的。',
        newProfile: '新建档案',
        name: '名称',
        namePlaceholder: '例如：小说',
        copyFrom: '从 {name} 复制配置',
        theActiveProfile: '当前档案',
        copyFromHint: '只复制设置、正则和身份——角色、聊天、世界书和预设都从空白开始。',
        create: '创建',
        thisProfile: '这个档案',
        deleteTitle: '永久删除 {name}？',
        deleteBody: '整个文件夹以及其中的一切都会从磁盘上删除。此操作无法撤销。',
        archiveTitle: '归档 {name}？',
        archiveBody: '其中的 {summary} 会移入归档。不会删除任何内容，恢复即可取回。',
        deleteForever: '永久删除',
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


for path, head, block in (
    (EN, 'export const en = {', en_ns),
    (ZH, 'export const zhCNMessages:', zh_ns),
):
    text = open(path, encoding='utf-8').read()
    open(path, 'w', encoding='utf-8', newline='\n').write(insert(text, head, block))

# `profilePresets` joins the plural deck: the counts line now lists all four.
for path, anchor, entry in (
    (
        EN,
        "\n} as const;\n\nexport type Messages",
        "    /** `profile.counts`: how many presets a profile holds. */\n"
        "    profilePresets: {\n        one: '{count} preset',\n        other: '{count} presets',\n    },",
    ),
    (
        ZH,
        "\n};\n\nexport const zhCNPlurals",
        "    profilePresets: {\n        other: '{count} 个预设',\n    },",
    ),
):
    text = open(path, encoding='utf-8').read()
    if path is ZH:
        # the plural deck closes at the end of the file
        at = text.rindex('\n};')
        text = text[:at] + '\n' + entry + text[at:]
    else:
        at = text.rindex('\n} as const;')
        text = text[:at] + '\n' + entry + text[at:]
    open(path, 'w', encoding='utf-8', newline='\n').write(text)

print('ok')
