"""About tab: the prose lists and the password form."""

import sys

sys.path.insert(0, 'scripts')
from deck import add, ensure_hook, patch

B = 'apps/web/src/components/'

works_en = [
    'Import character cards (PNG V2/V3, JSON, CharX, .catcup), chats, lorebooks and OpenAI presets — or point at an existing installation’s user folder and copy everything at once.',
    'Chat with streaming replies, swipes, regenerate, continue, inline editing, branching and alternate greetings.',
    'Group chats with their own greetings, per-member avatars and natural, list, manual or pooled reply order.',
    'A per-chat director: standing rules, the character you play kept out of the model’s reach, and a short list of options after each reply — for a single chat and for a group.',
    'Summary memory: a rolling summary stored in the chat file, with automatic updates, an editable Memory panel and configurable prompt injection. Keep every summary stops it rewriting itself.',
    'A Telegram channel: bind a chat to a Telegram conversation, talk to the character from your phone, and import a Telegram export as a chat.',
    'Quick Replies (subset): version 2 quick reply sets with a button bar, import and export, and the /send, /sys, /echo, /trigger, /continue, /regenerate and /run commands.',
    'Text to speech: browser voices or an OpenAI-compatible /audio/speech endpoint, with per-character voices, a narrator voice, autoplay and a play button on every reply.',
    'Image generation through Automatic1111/Forge, a ComfyUI API workflow or an OpenAI-compatible /images/generations endpoint, with per-character and per-group galleries and images inserted into the chat as media messages.',
    'Lorebooks with the full world info scan pipeline, an editor for every entry field, an Also matches list per entry, and an opt-in lexical pass.',
    'OpenAI presets: import, activate, and change prompt order and injection positions.',
    'Regex scripts with import and export, applied to input, output, reasoning and lorebook content.',
    'Several personas, with one default and a per-chat choice; a persona can carry a card’s personality, scenario and example messages.',
    'Edit character cards and export them back to PNG or JSON, or as a CharX or .catcup package with its assets.',
    'A character library with tags, favorites, tag and favorite filters, five sort orders, and bulk favorite, tag and delete actions.',
    'Windows desktop app that installs without an administrator, carries its own runtime, lives in the tray and updates itself.',
    'An interface in English or 简体中文, chosen per profile.',
]

works_zh = [
    '导入角色卡（PNG V2/V3、JSON、CharX、.catcup）、聊天、世界书和 OpenAI 预设——也可以指向一个已有的安装目录，一次性全部复制过来。',
    '流式回复、滑动候选、重新生成、续写、就地编辑、分支和备用开场白。',
    '群组聊天：每个成员有自己的开场白和头像，支持自然、轮流、手动和混合四种发言顺序。',
    '每个聊天的导演：常驻规则、把你自己扮演的角色挡在模型视野之外，以及每次回复后的一小段选项——单聊和群聊都支持。',
    '摘要记忆：一份存在聊天文件里的滚动摘要，可自动更新、在「记忆」面板里编辑，注入位置可配置。「保留每一条摘要」会阻止它重写自己。',
    'Telegram 频道：把一个聊天绑定到 Telegram 对话，用手机和角色聊天，并把 Telegram 导出导入成一个聊天。',
    '快捷回复（子集）：版本 2 的快捷回复集，带按钮栏、导入导出，以及 /send、/sys、/echo、/trigger、/continue、/regenerate 和 /run 命令。',
    '语音朗读：浏览器语音或兼容 OpenAI 的 /audio/speech 接口，支持按角色设声音、旁白声音、自动朗读，以及每条回复上的播放按钮。',
    '图像生成：Automatic1111/Forge、ComfyUI API 工作流或兼容 OpenAI 的 /images/generations 接口，带按角色和按群组的画廊，图片可以作为媒体消息插入聊天。',
    '世界书：完整的世界信息扫描流程、涵盖每个字段的编辑器、每条词条的「同时匹配」列表，以及可选的词法检索。',
    'OpenAI 预设：导入、启用，修改提示词顺序和注入位置。',
    '正则脚本：可导入导出，作用于输入、输出、推理和世界书内容。',
    '多个身份：一个默认，每个聊天可以另选；身份可以携带角色卡的性格、场景和示例对话。',
    '编辑角色卡，并导出回 PNG 或 JSON，或连同素材一起导出为 CharX、.catcup 包。',
    '角色库：标签、收藏、按标签和收藏筛选、五种排序，以及批量收藏、打标签和删除。',
    'Windows 桌面应用：无需管理员权限安装，自带运行时，常驻托盘，可自我更新。',
    '界面支持 English 和简体中文，按档案选择。',
]

fails_en = [
    'STscript, the full Quick Replies engine (auto-execution, context menus, per-character sets) and typed slash commands.',
    'Lorebook and prompt extensions written for another client — none of them load.',
    'Vector/embedding memory for long chats; the summary is the only long-term memory.',
    'Group chats answer one member per turn with that member’s own card; append modes and multi-member reply batches are not implemented.',
    'Regex scripts are global only: per-character and per-preset scopes are not implemented.',
    'Personas have no avatars, no per-persona injection settings and no attached lorebook.',
    'Story mode: chapters, scenes and a story graph are designed but not built.',
    'Phone-sized layouts.',
    'A signed installer — SmartScreen warns once on a downloaded copy.',
]

fails_zh = [
    'STscript、完整的快捷回复引擎（自动执行、右键菜单、按角色的快捷回复集）和带类型的斜杠命令。',
    '为其他客户端写的世界书和提示词扩展——它们都加载不了。',
    '长聊天的向量/嵌入记忆；摘要是唯一的长程记忆。',
    '群组聊天每轮只由一位成员用他自己的角色卡作答；追加模式和多人同批回复尚未实现。',
    '正则脚本只有全局作用域：按角色和按预设的作用域尚未实现。',
    '身份没有头像、没有按身份的注入设置，也不能附带世界书。',
    '故事模式：章节、场景和故事图谱已经设计，但还没有实现。',
    '手机尺寸的布局。',
    '签名的安装包——下载的副本会让 SmartScreen 提示一次。',
]

add(
    'about',
    [
        ('intro',
         'A local-first roleplay client that reads and writes the formats the rest of the ecosystem uses. '
         'This is early-access software: it does what is listed on the left well, and it does not pretend to do '
         'the rest.'),
        ('works', 'What works'),
        ('doesNotWork', 'What does not work yet'),
        ('version', 'Version'),
        ('unknown', 'unknown'),
        ('passwordHeading', 'Access password'),
        ('current', 'Current password'),
        ('newPassword', 'New password'),
        ('repeatPassword', 'Repeat the new password'),
        ('tooShort', 'At least 8 characters'),
        ('savePassword', 'Save password'),
        ('passwordSaved', 'Password saved.'),
        ('passwordFailed', 'Could not change the password.'),
        ('mismatch', 'The new passwords do not match.'),
        ('short', 'Use at least 8 characters.'),
    ],
    [
        ('intro',
         '一个本地优先的角色扮演客户端，读写的是整个生态共用的格式。这是早期版本：左边列出的事情它做得好，'
         '没列出的事情它不假装能做。'),
        ('works', '已经可以'),
        ('doesNotWork', '还不能'),
        ('version', '版本'),
        ('unknown', '未知'),
        ('passwordHeading', '访问密码'),
        ('current', '当前密码'),
        ('newPassword', '新密码'),
        ('repeatPassword', '再输入一次新密码'),
        ('tooShort', '至少 8 个字符'),
        ('savePassword', '保存密码'),
        ('passwordSaved', '密码已保存。'),
        ('passwordFailed', '无法修改密码。'),
        ('mismatch', '两次输入的新密码不一致。'),
        ('short', '请至少使用 8 个字符。'),
    ],
)

print('deck written')
