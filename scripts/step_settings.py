"""SettingsDialog: the Generation, Prompts and World info panels."""

PATH = 'apps/web/src/components/SettingsDialog.tsx'

pairs = [
    (
        """            pushToast('Generation settings saved.', 'success');""",
        """            pushToast(t('settingsPanels.generationSaved'), 'success');""",
    ),
    (
        """            pushToast(error instanceof Error ? error.message : 'Could not save generation settings.', 'error');""",
        """            pushErrorToast('settingsPanels.generationSaveFailed', error);""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                Defaults for every chat. Per-character presets will layer on top of these later.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">{t('settingsPanels.generationIntro')}</p>""",
    ),
    (
        """                        label="Temperature"
                        hint="Higher values are more creative and unpredictable.\"""",
        """                        label={t('settingsPanels.temperature')}
                        hint={t('settingsPanels.temperatureHint')}""",
    ),
    (
        """                        label="Top P"
                        hint="Limits sampling to the most likely tokens.\"""",
        """                        label={t('settingsPanels.topP')}
                        hint={t('settingsPanels.topPHint')}""",
    ),
    (
        """                        label="Max tokens"
                        hint="Upper bound for each reply.\"""",
        """                        label={t('settingsPanels.maxTokens')}
                        hint={t('settingsPanels.maxTokensHint')}""",
    ),
    (
        """                        label="Context size"
                        hint="Token budget used when trimming chat history.\"""",
        """                        label={t('settingsPanels.contextSize')}
                        hint={t('settingsPanels.contextSizeHint')}""",
    ),
    (
        """                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                            Unsaved changes
                        </span>""",
        """                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                            {t('providerSettings.unsavedChanges')}
                        </span>""",
    ),
    (
        """                            Discard
                        </button>""",
        """                            {t('providerSettings.discard')}
                        </button>""",
    ),
    (
        """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    Save generation settings""",
        """                    {updateSettings.isPending ? <Spinner size={15} /> : <Save size={15} />}
                    {t('settingsPanels.saveGeneration')}""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                An imported OpenAI preset supplies the prompt list, its order, the assembly formats and the sampling
                parameters. With no preset selected, the built-in defaults are used.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">{t('settingsPanels.promptsIntro')}</p>""",
    ),
    (
        """                    label="Active preset"
                    value={settings?.activePresetId ?? ''}
                    disabled={updateSettings.isPending}
                    options={[
                        { value: '', label: 'Built-in defaults' },
                        ...presets.map((preset) => ({
                            value: preset.id,
                            label: `${preset.id} (${preset.promptCount} prompts)${preset.scope === 'shared' ? ' — Shared' : ''}`,
                        })),
                    ]}""",
        """                    label={t('settingsPanels.activePreset')}
                    value={settings?.activePresetId ?? ''}
                    disabled={updateSettings.isPending}
                    options={[
                        { value: '', label: t('settingsPanels.builtInDefaults') },
                        ...presets.map((preset) => ({
                            value: preset.id,
                            label: t('settingsPanels.presetOption', {
                                id: preset.id,
                                prompts: tp('presetPrompts', preset.promptCount),
                                shared: preset.scope === 'shared' ? t('settingsPanels.presetSharedSuffix') : '',
                            }),
                        })),
                    ]}""",
    ),
    (
        """                    {settings?.activePresetId
                        ? `Active: ${settings.activePresetId}`
                        : 'No preset selected. Preset files in data/presets take effect once activated.'}""",
        """                    {settings?.activePresetId
                        ? t('settingsPanels.activePresetLine', { id: settings.activePresetId })
                        : t('settingsPanels.noPresetSelected')}""",
    ),
    (
        """                            <Download size={15} />
                            Export
                        </a>""",
        """                            <Download size={15} />
                            {t('settingsPanels.export')}
                        </a>""",
    ),
    (
        """                            {deletePreset.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            Delete
                        </button>""",
        """                            {deletePreset.isPending ? <Spinner size={15} /> : <Trash2 size={15} />}
                            {t('common.delete')}
                        </button>""",
    ),
    (
        """            <p className="text-sm leading-relaxed text-muted">
                Books stored in <code className="text-parchment-dim">data/worlds</code>. Enabled books are scanned for
                every chat; a character&apos;s own book, from its card, is added automatically.
            </p>""",
        """            <p className="text-sm leading-relaxed text-muted">
                <RichMessage
                    message={t('settingsPanels.worldsIntro')}
                    slots={{ folder: <code className="text-parchment-dim">data/worlds</code> }}
                />
            </p>""",
    ),
    (
        """                    {importWorld.isPending ? <Spinner size={15} /> : <Upload size={15} />}
                    Import JSON""",
        """                    {importWorld.isPending ? <Spinner size={15} /> : <Upload size={15} />}
                    {t('settingsPanels.importJson')}""",
    ),
    (
        """                <p className="text-sm text-muted">No books yet. Import a world info JSON file to get started.</p>""",
        """                <p className="text-sm text-muted">{t('settingsPanels.noBooks')}</p>""",
    ),
    (
        """                                <span className="shrink-0 text-xs text-muted">{world.entryCount} entries</span>""",
        """                                <span className="shrink-0 text-xs text-muted">
                                    {tp('worldEntries', world.entryCount)}
                                </span>""",
    ),
    (
        """                                title={
                                    world.scope === 'shared' ? 'Take into this profile' : 'Reusable in every profile'
                                }
                                aria-label={
                                    world.scope === 'shared'
                                        ? `Take ${world.id} into this profile`
                                        : `Make ${world.id} reusable in every profile`
                                }""",
        """                                title={t(
                                    world.scope === 'shared'
                                        ? 'shared.takeIntoThisProfile'
                                        : 'shared.reusableInEveryProfile',
                                )}
                                aria-label={t(
                                    world.scope === 'shared'
                                        ? 'providerSettings.takeIntoProfile'
                                        : 'providerSettings.makeReusable',
                                    { name: world.id },
                                )}""",
    ),
    (
        """                                download
                                title="Export"
                                aria-label={`Export ${world.id}`}""",
        """                                download
                                title={t('settingsPanels.export')}
                                aria-label={t('settingsPanels.exportNamed', { name: world.id })}""",
    ),
    (
        """                                onClick={() => setEditingBookId(world.id)}
                                title="Edit entries"
                                aria-label={`Edit ${world.id}`}""",
        """                                onClick={() => setEditingBookId(world.id)}
                                title={t('settingsPanels.editEntries')}
                                aria-label={t('settingsPanels.editNamed', { name: world.id })}""",
    ),
    (
        """                                onClick={() => void handleDeleteWorld(world.id)}
                                title="Delete"
                                aria-label={`Delete ${world.id}`}""",
        """                                onClick={() => void handleDeleteWorld(world.id)}
                                title={t('common.delete')}
                                aria-label={t('settingsPanels.deleteNamed', { name: world.id })}""",
    ),
    (
        """                        <p className="font-display text-lg text-parchment">Settings could not be loaded</p>""",
        """                        <p className="font-display text-lg text-parchment">{t('settingsPanels.loadFailed')}</p>""",
    ),
    (
        """                            {settingsQuery.error instanceof Error
                                ? settingsQuery.error.message
                                : 'The server did not return the settings.'}""",
        """                            {settingsQuery.error instanceof Error
                                ? settingsQuery.error.message
                                : t('settingsPanels.noSettingsReturned')}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
