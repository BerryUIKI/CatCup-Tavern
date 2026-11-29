import type { DeepMirror, PluralMirror } from './core';
import type { Messages, Plurals } from './en';

/**
 * 简体中文 — the second interface language, and the first translation.
 *
 * Typed as a mirror of the English deck rather than written freely: a missing
 * key is a compile error here, which is what keeps a slice from shipping half
 * translated. Wording follows `docs/DESIGN.md`'s content style — the user's side,
 * short, no apology — adapted to a Chinese interface register rather than
 * translated word for word.
 *
 * Plurals are a single `other` form, because Chinese has one: `{count} 位成员`
 * reads the same for one member and twelve.
 */
export const zhCNMessages: DeepMirror<Messages> = {
    common: {
        cancel: '取消',
        retry: '重试',
        active: '使用中',
        use: '使用',
        dismissNotification: '关闭通知',
    },
    app: {
        unreachableTitle: '无法连接到酒馆服务器。',
        unknownError: '未知错误',
        tryAgain: '重试',
    },
    auth: {
        subtitle: '一个安静的房间，用来讲故事、认识角色，慢慢聊。',
        localFirst: '本地优先。API 密钥只保存在服务器上。',
        showPassword: '显示密码',
        hidePassword: '隐藏密码',
        accessPassword: '访问密码',
        setupTitle: '欢迎光临',
        setupSubtitle: '为这家酒馆设置访问密码。在这里以及局域网内的任何设备上，你都会用到它。',
        confirmPassword: '确认密码',
        placeholderTooShort: '至少 8 个字符',
        placeholderRepeat: '再输入一次密码',
        passwordTooShort: '请至少使用 8 个字符。',
        passwordMismatch: '两次输入的密码不一致。',
        creating: '正在创建…',
        createPassword: '创建密码',
        setupFailed: '设置失败。',
        setupNote: '首次设置必须在运行服务器的这台电脑上完成。如果你打算在局域网中使用，请先在这里设置密码。',
        loginTitle: '欢迎回来',
        loginSubtitle: '输入访问密码以继续。此设备将保持登录 30 天。',
        placeholderPassword: '密码',
        opening: '正在进入…',
        enterTavern: '进入酒馆',
        passwordRequired: '请输入访问密码。',
        loginFailed: '登录失败。',
        openSessionNote:
            '这个桌面版通常无需密码即可打开。如果密码是在别处设置的，请在这里登录；或者重新启动应用，直接打开。',
    },
    sidebar: {
        library: '书库',
        tagline: '故事，趁热上桌。',
        closeLibrary: '关闭书库',
        charactersTab: '角色',
        groupsTab: '群组',
        searchCharacters: '搜索角色',
        searchGroups: '搜索群组',
        importing: '正在导入…',
        import: '导入',
        new: '新建',
        importFromAnotherApp: '从其他应用导入',
        distillFromBook: '从书籍中提炼',
        newGroup: '新建群组',
        noGroups: '还没有群组。把两个或更多角色放进同一个房间。',
        noGroupsMatch: '没有匹配此搜索的群组。',
        someMembersMuted: '有成员已静音',
        editGroup: '编辑 {name}',
        activation: {
            natural: '自然',
            list: '轮流',
            manual: '手动',
            pooled: '混合',
        },
        activeProvider: '当前提供方',
        providerReady: '提供方就绪',
        apiKeyMayBeRequired: '可能需要 API 密钥',
        notConfigured: '未配置',
        noProviderConfigured: '未配置提供方',
        settings: '设置',
        signOut: '退出登录',
    },
    profile: {
        switchProfile: '切换档案',
        profile: '档案',
        noProfile: '无档案',
        manageProfiles: '管理档案…',
        profiles: '档案',
        counts: '{characters} · {chats} · {books}',
    },
    settings: {
        title: '设置',
        sectionSelect: '设置分区',
        sectionsNav: '设置分区',
        refreshFailed: '设置无法刷新。你未保存的修改仍然在这里。',
        leaveTitle: '离开前保存修改？',
        leaveDescription: '你的设置修改尚未保存。请先保存再继续，或者放弃这些修改。',
        leaveSave: '保存并继续',
        leaveDiscard: '放弃修改',
        leaveKeepEditing: '继续编辑',
        groups: {
            model: '模型',
            prompt: '提示词',
            chat: '聊天',
            media: '媒体',
            about: '关于',
        },
        sections: {
            profiles: {
                label: '档案',
                description: '每个档案拥有自己的角色、世界书、预设和设置；提供方列表由所有档案共享。',
            },
            providers: {
                label: '提供方',
                description: '选择 CatCup 连接的模型服务，并在依赖它之前先测试一次。',
            },
            generation: {
                label: '生成',
                description: '所有聊天默认使用的采样参数，除非某个预设覆盖了它们。',
            },
            prompts: {
                label: '提示词',
                description: '当前启用的提示词预设、它的顺序和拼装格式。',
            },
            worldinfo: {
                label: '世界信息',
                description: '每个聊天都会扫描的世界书，以及保存在这台设备上的书。',
            },
            regex: {
                label: '正则',
                description: '在显示时、在提示词中、或两者同时改写消息的脚本。',
            },
            memory: {
                label: '记忆',
                description: '一份滚动更新的摘要，注入提示词，并随聊天一起保存。',
            },
            im: {
                label: '即时通讯',
                description: '从 Telegram 与角色对话，并在回复生成完毕时收到通知。',
            },
            persona: {
                label: '身份',
                description: '你以谁的身份说话，以及可以随时切换的身份列表。',
            },
            quickreplies: {
                label: '快捷回复',
                description: '插入文本或触发生成的按钮与斜杠命令。',
            },
            tts: {
                label: '语音',
                description: '用浏览器语音或兼容的服务把回复读出来。',
            },
            images: {
                label: '图像',
                description: '通过本地或托管的图像后端生成插图。',
            },
            appearance: {
                label: '外观',
                description: '这个档案使用的界面语言，以及它显示的皮肤。',
            },
            about: {
                label: '关于',
                description: '版本、存储位置，以及 CatCup 用到的开源许可。',
            },
        },
    },
    appearance: {
        languageHeading: '语言',
        languageField: '界面语言',
        languageHint: '随这个档案一起保存。它改变的是应用自己的文字——菜单、按钮、提示——而不是模型写出的内容。',
        languageChanged: '界面语言已切换为{language}。',
        languageFailed: '无法切换界面语言。',
    },
    chatActions: {
        reasoning: '深度思考',
        you: '你',
        narrator: '系统',
    },
};

export const zhCNPlurals: PluralMirror<Plurals> = {
    groupMembers: {
        other: '{count} 位成员',
    },
    profileCharacters: {
        other: '{count} 个角色',
    },
    profileChats: {
        other: '{count} 个聊天',
    },
    profileBooks: {
        other: '{count} 本书',
    },
};
