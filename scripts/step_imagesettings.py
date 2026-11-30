"""ImageSettings: the image backend panel."""

import deck

PATH = 'apps/web/src/components/ImageSettings.tsx'

deck.patch(
    deck.EN,
    [
        (
            "        hidesSharedOne: 'hides a shared one',\n    },",
            """        hidesSharedOne: 'hides a shared one',
        unsaved: 'Unsaved changes.',
        saved: 'Saved.',
        saveAndTest: 'Save & test',
    },""",
        ),
    ],
)
deck.patch(
    deck.ZH,
    [
        (
            "        hidesSharedOne: '被遮住了同名共享项',\n    },",
            """        hidesSharedOne: '被遮住了同名共享项',
        unsaved: '有未保存的改动。',
        saved: '已保存。',
        saveAndTest: '保存并测试',
    },""",
        ),
    ],
)

deck.add(
    'imageSettings',
    [
        ('backendAnswered', 'The image backend answered.'),
        ('saved', 'Image generation settings saved.'),
        ('backendFailed', 'Could not reach the image backend.'),
        ('saveFailed', 'Could not save the settings.'),
        (
            'intro',
            'Generate illustrations from the chat with Automatic1111/Forge, a ComfyUI workflow or any OpenAI-compatible {endpoint} endpoint. Images are stored in the character or group gallery and can be inserted into the chat.',
        ),
        ('enable', 'Enable image generation'),
        ('backend', 'Backend'),
        ('backendA1111', 'Automatic1111 / Forge (local)'),
        ('backendComfy', 'ComfyUI (local workflow)'),
        ('backendOpenAi', 'OpenAI-compatible endpoint'),
        ('baseUrl', 'Base URL'),
        ('baseUrlOpenAi', 'The API root, usually ending in /v1.'),
        ('baseUrlComfy', 'The ComfyUI root, without /prompt.'),
        ('baseUrlA1111', 'The A1111 or Forge root, without /sdapi/v1.'),
        ('model', 'Model'),
        ('modelOptional', 'Optional label'),
        ('modelOpenAi', 'Required by the endpoint.'),
        (
            'modelComfy',
            'Replaces %model% in the workflow; leave empty if the workflow names its own checkpoint.',
        ),
        ('modelA1111', 'A1111 uses the checkpoint selected in its own interface.'),
        ('apiKey', 'API key'),
        ('keyStored', 'A key is stored — type to replace'),
        ('keyBearer', 'Bearer token'),
        ('keyOptional', 'Optional'),
        ('keyOpenAi', 'Sent as a bearer token. Only api.openai.com requires one.'),
        ('keyBasic', 'Sent as HTTP Basic credentials, as user:password.'),
        ('removeKey', 'Remove the stored key'),
        ('width', 'Width'),
        ('height', 'Height'),
        ('steps', 'Steps'),
        ('cfgScale', 'CFG scale'),
        ('sampler', 'Sampler'),
        ('scheduler', 'Scheduler'),
        ('samplerFreeform', 'A sampler the backend does not list can still be typed.'),
        ('schedulerFreeform', 'A scheduler the backend does not list can still be typed.'),
        ('seed', 'Seed'),
        ('seedHint', '-1 picks a random seed.'),
        ('workflow', 'API workflow (JSON)'),
        (
            'workflowHint',
            'Export the workflow from ComfyUI with {action} and paste it here. Placeholders are replaced before the graph is sent: %prompt%, %negative_prompt%, %seed%, %width%, %height%, %steps%, %scale%, %sampler%, %scheduler% and %model%.',
        ),
        ('workflowSaveAction', 'Save (API Format)'),
        ('placeholdersInUse', 'Placeholders in use: {names}'),
        ('noPlaceholders', 'No placeholders found; this workflow uses its own fixed values.'),
        ('promptPrefix', 'Prompt prefix'),
        ('promptPrefixHint', 'Added before every prompt, after the comma-separated tags.'),
        ('negativePrompt', 'Negative prompt'),
        ('draftInstruction', 'Draft-from-chat instruction'),
        (
            'draftInstructionHint',
            'Sent to the active chat provider when you press “Draft from chat”; it should ask for only visible details.',
        ),
        ('portraitInstruction', 'Portrait instruction'),
        (
            'portraitInstructionHint',
            'Sent when you draft a portrait from a character card — the card’s description and personality, with no chat involved. It should ask for appearance and bearing, not a scene.',
        ),
        ('contextMessages', 'Context messages'),
        ('contextMessagesHint', 'How many recent messages are sent to the chat model when drafting.'),
    ],
    [
        ('backendAnswered', '图像后端已响应。'),
        ('saved', '图像生成设置已保存。'),
        ('backendFailed', '无法连接到图像后端。'),
        ('saveFailed', '无法保存设置。'),
        (
            'intro',
            '用 Automatic1111/Forge、ComfyUI 工作流，或任何兼容 OpenAI 的 {endpoint} 接口从聊天中生成插图。图片会存进角色或群组的画廊，也可以插入聊天。',
        ),
        ('enable', '启用图像生成'),
        ('backend', '后端'),
        ('backendA1111', 'Automatic1111 / Forge（本地）'),
        ('backendComfy', 'ComfyUI（本地工作流）'),
        ('backendOpenAi', '兼容 OpenAI 的接口'),
        ('baseUrl', '基础 URL'),
        ('baseUrlOpenAi', 'API 根地址，通常以 /v1 结尾。'),
        ('baseUrlComfy', 'ComfyUI 的根地址，不带 /prompt。'),
        ('baseUrlA1111', 'A1111 或 Forge 的根地址，不带 /sdapi/v1。'),
        ('model', '模型'),
        ('modelOptional', '可选备注'),
        ('modelOpenAi', '该接口要求填写。'),
        ('modelComfy', '会替换工作流里的 %model%；如果工作流自己指定了检查点，就留空。'),
        ('modelA1111', 'A1111 使用它自己界面里选中的检查点。'),
        ('apiKey', 'API 密钥'),
        ('keyStored', '已存有密钥——输入即可替换'),
        ('keyBearer', 'Bearer token'),
        ('keyOptional', '可选'),
        ('keyOpenAi', '作为 bearer token 发送。只有 api.openai.com 要求提供。'),
        ('keyBasic', '作为 HTTP Basic 凭据发送，形式为 user:password。'),
        ('removeKey', '删除已保存的密钥'),
        ('width', '宽度'),
        ('height', '高度'),
        ('steps', '步数'),
        ('cfgScale', 'CFG 强度'),
        ('sampler', '采样器'),
        ('scheduler', '调度器'),
        ('samplerFreeform', '后端没有列出的采样器也可以直接输入。'),
        ('schedulerFreeform', '后端没有列出的调度器也可以直接输入。'),
        ('seed', '随机种子'),
        ('seedHint', '-1 表示随机选取种子。'),
        ('workflow', 'API 工作流（JSON）'),
        (
            'workflowHint',
            '在 ComfyUI 里用{action}导出工作流，然后粘贴到这里。发送前会替换其中的占位符：%prompt%、%negative_prompt%、%seed%、%width%、%height%、%steps%、%scale%、%sampler%、%scheduler% 和 %model%。',
        ),
        ('workflowSaveAction', '「保存（API 格式）」'),
        ('placeholdersInUse', '正在使用的占位符：{names}'),
        ('noPlaceholders', '没有找到占位符；这个工作流使用它自己固定的值。'),
        ('promptPrefix', '提示词前缀'),
        ('promptPrefixHint', '加在每段提示词之前，逗号分隔的标签之后。'),
        ('negativePrompt', '反向提示词'),
        ('draftInstruction', '起草指令'),
        (
            'draftInstructionHint',
            '按下「从聊天起草」时发给当前的聊天服务商；它应该只要求写出看得见的细节。',
        ),
        ('portraitInstruction', '头像指令'),
        (
            'portraitInstructionHint',
            '从角色卡起草头像时发送——只带上卡里的描述和性格，不涉及任何聊天。它应该要求写外貌和神态，而不是一个场景。',
        ),
        ('contextMessages', '上下文消息数'),
        ('contextMessagesHint', '起草时发送给聊天模型的最近消息条数。'),
    ],
)

deck.patch(
    PATH,
    [
        (
            """import { Save, WandSparkles } from 'lucide-react';
import { useState } from 'react';

import { useSettings, useUpdateSettings } from '../hooks/data';
import { api } from '../lib/api';""",
            """import { Save, WandSparkles } from 'lucide-react';
import { Fragment, useState } from 'react';

import { useI18n } from '../i18n/I18nProvider';
import { useSettings, useUpdateSettings } from '../hooks/data';
import { api } from '../lib/api';
import { useErrorToast } from '../lib/toast';""",
        ),
        (
            """export function ImageSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const settingsQuery = useSettings();""",
            """export function ImageSettings({ registerDraft }: { registerDraft?: RegisterSettingsDraft }) {
    const { t } = useI18n();
    const pushErrorToast = useErrorToast();
    const settingsQuery = useSettings();""",
        ),
        (
            """function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

""",
            '',
        ),
        (
            """                pushToast('The image backend answered.', 'success');""",
            """                pushToast(t('imageSettings.backendAnswered'), 'success');""",
        ),
        (
            """                pushToast('Image generation settings saved.', 'success');""",
            """                pushToast(t('imageSettings.saved'), 'success');""",
        ),
        (
            """            pushToast(
                errorMessage(error, test ? 'Could not reach the image backend.' : 'Could not save the settings.'),
                'error',
            );
            return false;""",
            """            pushErrorToast(test ? 'imageSettings.backendFailed' : 'imageSettings.saveFailed', error);
            return false;""",
        ),
        (
            """            <p className="text-sm leading-relaxed text-muted">
                Generate illustrations from the chat with Automatic1111/Forge, a ComfyUI workflow or any
                OpenAI-compatible <code>/images/generations</code> endpoint. Images are stored in the character or group
                gallery and can be inserted into the chat.
            </p>""",
            """            <p className="text-sm leading-relaxed text-muted">
                {t('imageSettings.intro')
                    .split('{endpoint}')
                    .map((part, index) =>
                        index === 0 ? (
                            part
                        ) : (
                            <Fragment key={index}>
                                <code>/images/generations</code>
                                {part}
                            </Fragment>
                        ),
                    )}
            </p>""",
        ),
        (
            """                Enable image generation""",
            """                {t('imageSettings.enable')}""",
        ),
        (
            """                        label="Backend"
                        value={form.backend}
                        onChange={changeBackend}
                        options={[
                            { value: 'automatic1111', label: 'Automatic1111 / Forge (local)' },
                            { value: 'comfyui', label: 'ComfyUI (local workflow)' },
                            { value: 'openai-compatible', label: 'OpenAI-compatible endpoint' },
                        ]}""",
            """                        label={t('imageSettings.backend')}
                        value={form.backend}
                        onChange={changeBackend}
                        options={[
                            { value: 'automatic1111', label: t('imageSettings.backendA1111') },
                            { value: 'comfyui', label: t('imageSettings.backendComfy') },
                            { value: 'openai-compatible', label: t('imageSettings.backendOpenAi') },
                        ]}""",
        ),
        (
            """                        Base URL
                    </label>""",
            """                        {t('imageSettings.baseUrl')}
                    </label>""",
        ),
        (
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {isOpenAi
                            ? 'The API root, usually ending in /v1.'
                            : isComfy
                              ? 'The ComfyUI root, without /prompt.'
                              : 'The A1111 or Forge root, without /sdapi/v1.'}
                    </p>""",
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {t(
                            isOpenAi
                                ? 'imageSettings.baseUrlOpenAi'
                                : isComfy
                                  ? 'imageSettings.baseUrlComfy'
                                  : 'imageSettings.baseUrlA1111',
                        )}
                    </p>""",
        ),
        (
            """                        Model
                    </label>""",
            """                        {t('imageSettings.model')}
                    </label>""",
        ),
        (
            """                        placeholder={isOpenAi ? 'gpt-image-1' : isComfy ? 'checkpoint.safetensors' : 'Optional label'}
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {isOpenAi
                            ? 'Required by the endpoint.'
                            : isComfy
                              ? 'Replaces %model% in the workflow; leave empty if the workflow names its own checkpoint.'
                              : 'A1111 uses the checkpoint selected in its own interface.'}
                    </p>""",
            """                        placeholder={
                            isOpenAi ? 'gpt-image-1' : isComfy ? 'checkpoint.safetensors' : t('imageSettings.modelOptional')
                        }
                    />
                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {t(
                            isOpenAi
                                ? 'imageSettings.modelOpenAi'
                                : isComfy
                                  ? 'imageSettings.modelComfy'
                                  : 'imageSettings.modelA1111',
                        )}
                    </p>""",
        ),
        (
            """                        API key
                    </label>""",
            """                        {t('imageSettings.apiKey')}
                    </label>""",
        ),
        (
            """                        placeholder={
                            hasKey ? 'A key is stored — type to replace' : isOpenAi ? 'Bearer token' : 'Optional'
                        }""",
            """                        placeholder={t(
                            hasKey
                                ? 'imageSettings.keyStored'
                                : isOpenAi
                                  ? 'imageSettings.keyBearer'
                                  : 'imageSettings.keyOptional',
                        )}""",
        ),
        (
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {isOpenAi
                            ? 'Sent as a bearer token. Only api.openai.com requires one.'
                            : 'Sent as HTTP Basic credentials, as user:password.'}
                    </p>{' '}""",
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {t(isOpenAi ? 'imageSettings.keyOpenAi' : 'imageSettings.keyBasic')}
                    </p>{' '}""",
        ),
        (
            """                            Remove the stored key""",
            """                            {t('imageSettings.removeKey')}""",
        ),
        (
            """                    label="Width\"""",
            """                    label={t('imageSettings.width')}""",
        ),
        (
            """                    label="Height\"""",
            """                    label={t('imageSettings.height')}""",
        ),
        (
            """                        label="Steps\"""",
            """                        label={t('imageSettings.steps')}""",
        ),
        (
            """                        label="CFG scale\"""",
            """                        label={t('imageSettings.cfgScale')}""",
        ),
        (
            """                        <span className="label-text">Sampler</span>""",
            """                        <span className="label-text">{t('imageSettings.sampler')}</span>""",
        ),
        (
            """                            emptyHint="A sampler the backend does not list can still be typed.\"""",
            """                            emptyHint={t('imageSettings.samplerFreeform')}""",
        ),
        (
            """                        <span className="label-text">Scheduler</span>""",
            """                        <span className="label-text">{t('imageSettings.scheduler')}</span>""",
        ),
        (
            """                                emptyHint="A scheduler the backend does not list can still be typed.\"""",
            """                                emptyHint={t('imageSettings.schedulerFreeform')}""",
        ),
        (
            """                        label="Seed\"""",
            """                        label={t('imageSettings.seed')}""",
        ),
        (
            """                        hint="-1 picks a random seed.\"""",
            """                        hint={t('imageSettings.seedHint')}""",
        ),
        (
            """                        API workflow (JSON)
                    </label>""",
            """                        {t('imageSettings.workflow')}
                    </label>""",
        ),
        (
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        Export the workflow from ComfyUI with <strong>Save (API Format)</strong> and paste it here.
                        Placeholders are replaced before the graph is sent: %prompt%, %negative_prompt%, %seed%,
                        %width%, %height%, %steps%, %scale%, %sampler%, %scheduler% and %model%.
                    </p>""",
            """                    <p className="mt-1 text-footnote leading-relaxed text-muted">
                        {t('imageSettings.workflowHint')
                            .split('{action}')
                            .map((part, index) =>
                                index === 0 ? (
                                    part
                                ) : (
                                    <Fragment key={index}>
                                        <strong>{t('imageSettings.workflowSaveAction')}</strong>
                                        {part}
                                    </Fragment>
                                ),
                            )}
                    </p>""",
        ),
        (
            """                        {comfyPlaceholders.length > 0
                            ? `Placeholders in use: ${comfyPlaceholders.map((name) => `%${name}%`).join(', ')}`
                            : 'No placeholders found; this workflow uses its own fixed values.'}""",
            """                        {comfyPlaceholders.length > 0
                            ? t('imageSettings.placeholdersInUse', {
                                  names: comfyPlaceholders.map((name) => `%${name}%`).join(', '),
                              })
                            : t('imageSettings.noPlaceholders')}""",
        ),
        (
            """                    Prompt prefix
                </label>""",
            """                    {t('imageSettings.promptPrefix')}
                </label>""",
        ),
        (
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    Added before every prompt, after the comma-separated tags.
                </p>""",
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    {t('imageSettings.promptPrefixHint')}
                </p>""",
        ),
        (
            """                        Negative prompt
                    </label>""",
            """                        {t('imageSettings.negativePrompt')}
                    </label>""",
        ),
        (
            """                    Draft-from-chat instruction
                </label>""",
            """                    {t('imageSettings.draftInstruction')}
                </label>""",
        ),
        (
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    Sent to the active chat provider when you press “Draft from chat”; it should ask for only visible
                    details.
                </p>""",
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    {t('imageSettings.draftInstructionHint')}
                </p>""",
        ),
        (
            """                    Portrait instruction
                </label>""",
            """                    {t('imageSettings.portraitInstruction')}
                </label>""",
        ),
        (
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    Sent when you draft a portrait from a character card — the card's description and personality, with
                    no chat involved. It should ask for appearance and bearing, not a scene.
                </p>""",
            """                <p className="mt-1 text-footnote leading-relaxed text-muted">
                    {t('imageSettings.portraitInstructionHint')}
                </p>""",
        ),
        (
            """                label="Context messages\"""",
            """                label={t('imageSettings.contextMessages')}""",
        ),
        (
            """                hint="How many recent messages are sent to the chat model when drafting.\"""",
            """                hint={t('imageSettings.contextMessagesHint')}""",
        ),
        (
            """                <p className="mr-auto text-footnote text-muted">{dirty || keyDirty ? 'Unsaved changes.' : 'Saved.'}</p>""",
            """                <p className="mr-auto text-footnote text-muted">
                    {t(dirty || keyDirty ? 'shared.unsaved' : 'shared.saved')}
                </p>""",
        ),
        (
            """                    {testing ? <Spinner size={15} /> : <WandSparkles size={15} />}
                    Save &amp; test""",
            """                    {testing ? <Spinner size={15} /> : <WandSparkles size={15} />}
                    {t('shared.saveAndTest')}""",
        ),
        (
            """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    Save""",
            """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('common.save')}""",
        ),
    ],
)
