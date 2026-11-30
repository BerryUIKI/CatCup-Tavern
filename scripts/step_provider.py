"""ProviderSettings: the provider list, the form and its two confirmations."""

PATH = 'apps/web/src/components/ProviderSettings.tsx'

pairs = [
    (
        """import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';""",
        """import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';""",
    ),
    (
        """function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {""",
        """function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {""",
    ),
    (
        """            pushToast('Provider saved.', 'success');""",
        """            pushToast(t('providerSettings.saved'), 'success');""",
    ),
    (
        """            pushToast('Provider deleted.', 'success');""",
        """            pushToast(t('providerSettings.deleted'), 'success');""",
    ),
    (
        """                    <h4 className="truncate text-sm font-medium text-parchment">Add provider</h4>
                    <p className="truncate text-footnote text-muted">
                        Start from nothing, or from a service that fills in its endpoint.
                    </p>""",
        """                    <h4 className="truncate text-sm font-medium text-parchment">{t('providerSettings.addProvider')}</h4>
                    <p className="truncate text-footnote text-muted">{t('providerSettings.addProviderHint')}</p>""",
    ),
    (
        """                <p className="mb-2 text-caption uppercase tracking-[0.14em] text-muted">Start from scratch</p>""",
        """                <p className="mb-2 text-caption uppercase tracking-[0.14em] text-muted">
                    {t('providerSettings.startFromScratch')}
                </p>""",
    ),
    (
        """                        <span className="block text-sm font-medium text-parchment">Custom provider</span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted">
                            Choose its protocol, enter the request URL and API key yourself. A private gateway, a
                            self-hosted server, or a reseller.
                        </span>""",
        """                        <span className="block text-sm font-medium text-parchment">
                            {t('providerSettings.customProvider')}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted">
                            {t('providerSettings.customProviderHint')}
                        </span>""",
    ),
    (
        """                <p className="mb-2 mt-5 text-caption uppercase tracking-[0.14em] text-muted">Or start from a service</p>""",
        """                <p className="mb-2 mt-5 text-caption uppercase tracking-[0.14em] text-muted">
                    {t('providerSettings.orStartFromService')}
                </p>""",
    ),
    (
        """                                <span className="text-sm font-medium text-parchment">{template.label}</span>
                            </span>
                            <span className="mt-2 block text-xs leading-relaxed text-muted">{template.hint}</span>""",
        """                                <span className="text-sm font-medium text-parchment">
                                    {t(`providerSettings.templateLabel.${template.id}` as Translations)}
                                </span>
                            </span>
                            <span className="mt-2 block text-xs leading-relaxed text-muted">
                                {t(`providerSettings.templateHint.${template.id}` as Translations)}
                            </span>""",
    ),
    (
        """                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                            Cancel
                        </button>""",
        """                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                            {t('common.cancel')}
                        </button>""",
    ),
    (
        """                    No provider is enabled. Chats will not generate until one is enabled and saved.""",
        """                    {t('providerSettings.noneEnabled')}""",
    ),
    (
        """                            <p className="px-2 py-6 text-center text-xs leading-relaxed text-muted">
                                No providers yet.
                            </p>""",
        """                            <p className="px-2 py-6 text-center text-xs leading-relaxed text-muted">
                                {t('providerSettings.noProviders')}
                            </p>""",
    ),
    (
        """                                                aria-label={`${provider.name}, ${providerSummary(provider.kind, '')}${
                                                    active ? ', active' : ''
                                                }${!provider.enabled ? ', disabled' : ''}${
                                                    keyMissing ? ', no API key saved' : ''
                                                }`}""",
        """                                                aria-label={providerRowLabel(provider, active, keyMissing, t)}""",
    ),
    (
        """                                                            aria-label="No API key saved\"""",
        """                                                            aria-label={t('providerSettings.noKeySaved')}""",
    ),
    (
        """                                                            aria-label="API key stored\"""",
        """                                                            aria-label={t('providerSettings.keyStoredBadge')}""",
    ),
    (
        """                                                        <span className="rounded-full border border-line px-1.5 py-0.5 text-footnote text-muted">
                                                            Off
                                                        </span>""",
        """                                                        <span className="rounded-full border border-line px-1.5 py-0.5 text-footnote text-muted">
                                                            {t('providerSettings.off')}
                                                        </span>""",
    ),
    (
        """                            title={mode === 'new' ? 'Finish or cancel the new provider first' : undefined}
                        >
                            <Plus size={15} />
                            Add provider
                        </button>""",
        """                            title={
                                mode === 'new' ? t('providerSettings.finishNewFirst') : undefined
                            }
                        >
                            <Plus size={15} />
                            {t('providerSettings.addProvider')}
                        </button>""",
    ),
    (
        """                                label="Provider"
                                className="min-w-0 flex-1"
                                value={mode === 'new' ? NEW_PROVIDER_OPTION : (selectedId ?? '')}
                                options={[
                                    ...(mode === 'new' ? [{ value: NEW_PROVIDER_OPTION, label: 'New provider…' }] : []),
                                    ...settings.providers.map((provider) => ({
                                        value: provider.id,
                                        label: `${provider.name}${
                                            provider.id === settings.activeProviderId ? ' (active)' : ''
                                        }${!provider.enabled ? ' (disabled)' : ''}${
                                            expectsKey(provider.kind) && !provider.hasKey ? ' (no key)' : ''
                                        }`,
                                        description: providerSummary(provider.kind, provider.defaultModel),
                                    })),
                                ]}""",
        """                                label={t('providerSettings.provider')}
                                className="min-w-0 flex-1"
                                value={mode === 'new' ? NEW_PROVIDER_OPTION : (selectedId ?? '')}
                                options={[
                                    ...(mode === 'new'
                                        ? [{ value: NEW_PROVIDER_OPTION, label: t('providerSettings.newProviderOption') }]
                                        : []),
                                    ...settings.providers.map((provider) => ({
                                        value: provider.id,
                                        label: providerOptionLabel(provider, settings.activeProviderId, t),
                                        description: providerSummary(provider.kind, provider.defaultModel),
                                    })),
                                ]}""",
    ),
    (
        """                                aria-label="Add provider"
                                title={mode === 'new' ? 'Finish or cancel the new provider first' : 'Add provider'}
                            >
                                <Plus size={15} />
                                Add
                            </button>""",
        """                                aria-label={t('providerSettings.addProvider')}
                                title={t(
                                    mode === 'new' ? 'providerSettings.finishNewFirst' : 'providerSettings.addProvider',
                                )}
                            >
                                <Plus size={15} />
                                {t('providerSettings.add')}
                            </button>""",
    ),
    (
        """                        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
                            No provider selected.
                        </div>""",
        """                        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
                            {t('providerSettings.noProviderSelected')}
                        </div>""",
    ),
    (
        """                                    <h4 className="truncate text-sm font-medium text-parchment">
                                        {form.name.trim() || 'New provider'}
                                    </h4>
                                    <p className="truncate text-footnote text-muted">
                                        {providerSummary(form.kind, form.defaultModel)}
                                        {form.models.length > 1 ? ` (+${form.models.length - 1})` : ''}
                                        {!form.enabled ? ' · Disabled' : ''}
                                        {isActive ? ' · Active' : ''}
                                    </p>""",
        """                                    <h4 className="truncate text-sm font-medium text-parchment">
                                        {form.name.trim() || t('providerSettings.newProvider')}
                                    </h4>
                                    <p className="truncate text-footnote text-muted">
                                        {providerSummary(form.kind, form.defaultModel)}
                                        {form.models.length > 1 ? ` (+${form.models.length - 1})` : ''}
                                        {!form.enabled ? t('providerSettings.disabledSuffix') : ''}
                                        {isActive ? t('providerSettings.activeSuffix') : ''}
                                    </p>""",
    ),
    (
        """                                            <Check size={12} />
                                            Active provider
                                        </span>""",
        """                                            <Check size={12} />
                                            {t('providerSettings.activeProvider')}
                                        </span>""",
    ),
    (
        """                                                <span className="text-footnote text-muted">
                                                    Enable this provider to use it.
                                                </span>
                                            ) : dirty ? (
                                                <span className="text-footnote text-amber">
                                                    Save changes to activate.
                                                </span>
                                            ) : null}""",
        """                                                <span className="text-footnote text-muted">
                                                    {t('providerSettings.enableToUse')}
                                                </span>
                                            ) : dirty ? (
                                                <span className="text-footnote text-amber">
                                                    {t('providerSettings.saveToActivate')}
                                                </span>
                                            ) : null}""",
    ),
    (
        """                                                <Check size={15} />
                                                Use provider
                                            </button>""",
        """                                                <Check size={15} />
                                                {t('providerSettings.useProvider')}
                                            </button>""",
    ),
    (
        """                                    <FormSection
                                        title="Connection"
                                        description="Where CatCup sends chat requests and which model it asks for."
                                    >""",
        """                                    <FormSection
                                        title={t('providerSettings.sectionConnection')}
                                        description={t('providerSettings.sectionConnectionHint')}
                                    >""",
    ),
    (
        """                                                <label className="label-text" htmlFor={`${idPrefix}-provider-name`}>
                                                    Name
                                                </label>""",
        """                                                <label className="label-text" htmlFor={`${idPrefix}-provider-name`}>
                                                    {t('providerSettings.name')}
                                                </label>""",
    ),
    (
        """                                                    label="Request protocol"
                                                    value={protocolFor(form.kind)}
                                                    options={PROVIDER_PROTOCOLS.map((protocol) => ({
                                                        value: protocol,
                                                        label: PROTOCOL_LABELS[protocol],
                                                        description: PROTOCOL_HINTS[protocol],
                                                    }))}""",
        """                                                    label={t('providerSettings.protocol')}
                                                    value={protocolFor(form.kind)}
                                                    options={PROVIDER_PROTOCOLS.map((protocol) => ({
                                                        value: protocol,
                                                        label: t(`providerSettings.protocolLabel.${protocol}` as Translations),
                                                        description: t(
                                                            `providerSettings.protocolHint.${protocol}` as Translations,
                                                        ),
                                                    }))}""",
    ),
    (
        """                                            <label className="label-text" htmlFor={`${idPrefix}-provider-base-url`}>
                                                Base URL
                                            </label>""",
        """                                            <label className="label-text" htmlFor={`${idPrefix}-provider-base-url`}>
                                                {t('providerSettings.baseUrl')}
                                            </label>""",
    ),
    (
        """                                                <p className="field-hint mt-0">
                                                    {DEFAULT_BASE_URLS[form.kind]
                                                        ? `Default: ${DEFAULT_BASE_URLS[form.kind]}`
                                                        : 'Required for a custom endpoint.'}
                                                </p>""",
        """                                                <p className="field-hint mt-0">
                                                    {DEFAULT_BASE_URLS[form.kind]
                                                        ? t('providerSettings.defaultUrl', {
                                                              url: DEFAULT_BASE_URLS[form.kind],
                                                          })
                                                        : t('providerSettings.customUrlRequired')}
                                                </p>""",
    ),
    (
        """                                                        Use default
                                                    </button>""",
        """                                                        {t('providerSettings.useDefault')}
                                                    </button>""",
    ),
    (
        """                                                    Models
                                                </label>""",
        """                                                    {t('providerSettings.models')}
                                                </label>""",
    ),
    (
        """                                                    title="Ask the provider for its model list; this also tests the connection"
                                                >
                                                    {testBusy ? <Spinner size={15} /> : <RefreshCw size={15} />}
                                                    Fetch models""",
        """                                                    title={t('providerSettings.fetchModelsHint')}
                                                >
                                                    {testBusy ? <Spinner size={15} /> : <RefreshCw size={15} />}
                                                    {t('providerSettings.fetchModels')}""",
    ),
    (
        """                                                <p className="field-hint">
                                                    No models yet. Fetch them from the endpoint, or add one below.
                                                </p>""",
        """                                                <p className="field-hint">{t('providerSettings.noModels')}</p>""",
    ),
    (
        """                                                                    title={
                                                                        isDefault
                                                                            ? 'The default model for chats with no character choice'
                                                                            : 'Make this the default model'
                                                                    }
                                                                >
                                                                    {isDefault ? <Star size={10} /> : null}
                                                                    {isDefault ? 'Default' : 'Set default'}""",
        """                                                                    title={t(
                                                                        isDefault
                                                                            ? 'providerSettings.defaultModelHint'
                                                                            : 'providerSettings.makeDefaultModel',
                                                                    )}
                                                                >
                                                                    {isDefault ? <Star size={10} /> : null}
                                                                    {t(
                                                                        isDefault
                                                                            ? 'providerSettings.defaultModel'
                                                                            : 'providerSettings.setDefault',
                                                                    )}""",
    ),
    (
        """                                                                    aria-label={`Remove ${model}`}""",
        """                                                                    aria-label={t('providerSettings.removeModel', { model })}""",
    ),
    (
        """                                                        placeholder="Add a model id, e.g. gpt-5"
                                                        emptyHint="No suggestion matches. Press Enter or Add to use this id as typed.\"""",
        """                                                        placeholder={t('providerSettings.modelPlaceholder')}
                                                        emptyHint={t('providerSettings.modelEmptyHint')}""",
    ),
    (
        """                                                    <Plus size={15} />
                                                    Add
                                                </button>""",
        """                                                    <Plus size={15} />
                                                    {t('providerSettings.add')}
                                                </button>""",
    ),
    (
        """                                            <p className="field-hint">
                                                A character may ask for any listed model; one it asks for that is not
                                                listed falls back to the default.
                                                {currentModels.length > 0
                                                    ? ` ${currentModels.length} suggestion(s) loaded.`
                                                    : ''}
                                            </p>""",
        """                                            <p className="field-hint">
                                                {t('providerSettings.modelsHint')}
                                                {currentModels.length > 0
                                                    ? ` ${tp('providerSuggestions', currentModels.length)}.`
                                                    : ''}
                                            </p>""",
    ),
    (
        """                                    <FormSection
                                        title="Authentication"
                                        description="The key is write-only: the browser only learns whether one is stored."
                                    >""",
        """                                    <FormSection
                                        title={t('providerSettings.sectionAuthentication')}
                                        description={t('providerSettings.sectionAuthenticationHint')}
                                    >""",
    ),
    (
        """                                            <label className="label-text mb-0" htmlFor={keyId}>
                                                API key
                                            </label>""",
        """                                            <label className="label-text mb-0" htmlFor={keyId}>
                                                {t('providerSettings.apiKey')}
                                            </label>""",
    ),
    (
        """                                                    <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-caption text-amber">
                                                        Removal pending
                                                    </span>""",
        """                                                    <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-caption text-amber">
                                                        {t('providerSettings.removalPending')}
                                                    </span>""",
    ),
    (
        """                                                    <span className="rounded-full border border-sage/40 bg-sage/10 px-2 py-0.5 text-caption text-sage">
                                                        New key
                                                    </span>""",
        """                                                    <span className="rounded-full border border-sage/40 bg-sage/10 px-2 py-0.5 text-caption text-sage">
                                                        {t('providerSettings.newKey')}
                                                    </span>""",
    ),
    (
        """                                                        <KeyRound size={10} />
                                                        Key stored
                                                    </span>""",
        """                                                        <KeyRound size={10} />
                                                        {t('providerSettings.keyStored')}
                                                    </span>""",
    ),
    (
        """                                                placeholder={
                                                    storedKey
                                                        ? 'Saved — enter a new key to replace it'
                                                        : 'API key (if required)'
                                                }""",
        """                                                placeholder={t(
                                                    storedKey
                                                        ? 'providerSettings.keyReplacePlaceholder'
                                                        : 'providerSettings.keyPlaceholder',
                                                )}""",
    ),
    (
        """                                                aria-label={showKey ? 'Hide API key' : 'Show API key'}""",
        """                                                aria-label={t(
                                                    showKey
                                                        ? 'providerSettings.hideKey'
                                                        : 'providerSettings.showKey',
                                                )}""",
    ),
    (
        """                                                    Clear saved key
                                                </button>""",
        """                                                    {t('providerSettings.clearSavedKey')}
                                                </button>""",
    ),
    (
        """                                                    <p className="m-0 text-footnote text-amber">
                                                        The saved key will be removed when you save.
                                                    </p>""",
        """                                                    <p className="m-0 text-footnote text-amber">
                                                        {t('providerSettings.willRemoveKey')}
                                                    </p>""",
    ),
    (
        """                                                        Undo
                                                    </button>""",
        """                                                        {t('providerSettings.undo')}
                                                    </button>""",
    ),
    (
        """                                        <p className="field-hint">
                                            Stored in <code>data/secrets.json</code> on the server. The browser only
                                            receives a &ldquo;has key&rdquo; flag.
                                        </p>""",
        """                                        <p className="field-hint">
                                            <RichMessage
                                                message={t('providerSettings.secretsHint')}
                                                slots={{ file: <code>data/secrets.json</code> }}
                                            />
                                        </p>""",
    ),
    (
        """                                            <p className="field-hint">Ollama usually needs no key; leave this blank.</p>""",
        """                                            <p className="field-hint">{t('providerSettings.ollamaNoKey')}</p>""",
    ),
    (
        """                                            Advanced
                                            <span className="text-footnote text-muted">
                                                {headerCount} custom header{headerCount === 1 ? '' : 's'}
                                            </span>""",
        """                                            {t('providerSettings.advanced')}
                                            <span className="text-footnote text-muted">
                                                {tp('customHeaders', headerCount)}
                                            </span>""",
    ),
    (
        """                                                <p className="text-xs text-muted">No custom headers.</p>""",
        """                                                <p className="text-xs text-muted">{t('providerSettings.noHeaders')}</p>""",
    ),
    (
        """                                                        placeholder="Header name"
                                                        aria-label="Header name\"""",
        """                                                        placeholder={t('providerSettings.headerName')}
                                                        aria-label={t('providerSettings.headerName')}""",
    ),
    (
        """                                                        placeholder="Value"
                                                        aria-label="Header value\"""",
        """                                                        placeholder={t('providerSettings.headerValue')}
                                                        aria-label={t('providerSettings.headerValue')}""",
    ),
    (
        """                                                        aria-label="Remove header\"""",
        """                                                        aria-label={t('providerSettings.removeHeader')}""",
    ),
    (
        """                                                <Plus size={14} />
                                                Add header
                                            </button>""",
        """                                                <Plus size={14} />
                                                {t('providerSettings.addHeader')}
                                            </button>""",
    ),
    (
        """                                            <p className="field-hint">
                                                Sent with every request. Some providers need headers such as{' '}
                                                <code>HTTP-Referer</code>.
                                            </p>""",
        """                                            <p className="field-hint">
                                                <RichMessage
                                                    message={t('providerSettings.headersHint')}
                                                    slots={{ header: <code>HTTP-Referer</code> }}
                                                />
                                            </p>""",
    ),
    (
        """                                    <FormSection
                                        title="Provider state"
                                        description="Disabled providers are skipped when CatCup picks a model."
                                    >""",
        """                                    <FormSection
                                        title={t('providerSettings.sectionState')}
                                        description={t('providerSettings.sectionStateHint')}
                                    >""",
    ),
    (
        """                                                <p id={switchId} className="text-sm font-medium text-parchment">
                                                    Enabled
                                                </p>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                                                    {isActive
                                                        ? 'The active provider stays enabled. Choose another provider first if you want to disable it.'
                                                        : 'Enabled providers can be selected for chats and fallback.'}
                                                </p>""",
        """                                                <p id={switchId} className="text-sm font-medium text-parchment">
                                                    {t('providerSettings.enabled')}
                                                </p>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                                                    {t(
                                                        isActive
                                                            ? 'providerSettings.enabledActiveHint'
                                                            : 'providerSettings.enabledHint',
                                                    )}
                                                </p>""",
    ),
    (
        """                                        <FormSection
                                            title="Provider actions"
                                            description="Duplicate this configuration, or remove it and its saved key."
                                        >""",
        """                                        <FormSection
                                            title={t('providerSettings.sectionActions')}
                                            description={t('providerSettings.sectionActionsHint')}
                                        >""",
    ),
    (
        """                                                    Duplicate provider
                                                </button>""",
        """                                                    {t('providerSettings.duplicate')}
                                                </button>""",
    ),
    (
        """                                                    title={
                                                        settings.providers.length <= 1
                                                            ? 'Keep at least one provider'
                                                            : 'Delete this provider and its saved key'
                                                    }""",
        """                                                    title={t(
                                                        settings.providers.length <= 1
                                                            ? 'providerSettings.keepOne'
                                                            : 'providerSettings.deleteHint',
                                                    )}""",
    ),
    (
        """                                                    Delete provider
                                                </button>""",
        """                                                    {t('providerSettings.delete')}
                                                </button>""",
    ),
    (
        """                                                <p className="field-hint">Keep at least one provider.</p>""",
        """                                                <p className="field-hint">{t('providerSettings.keepOne')}</p>""",
    ),
    (
        """                                        <span className="font-medium text-parchment">
                                            {currentResult.ok ? 'Connection OK' : 'Connection failed'}
                                        </span>""",
        """                                        <span className="font-medium text-parchment">
                                            {t(
                                                currentResult.ok
                                                    ? 'providerSettings.connectionOk'
                                                    : 'providerSettings.connectionFailed',
                                            )}
                                        </span>""",
    ),
    (
        """                                        aria-label="Dismiss connection result\"""",
        """                                        aria-label={t('providerSettings.dismissResult')}""",
    ),
    (
        """                                    {mode === 'new' ? (
                                        <span>Not saved yet</span>
                                    ) : dirty ? (
                                        <>
                                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                                            <span className="text-amber">Unsaved changes</span>
                                            <button
                                                type="button"
                                                className="inline-flex min-h-8 items-center text-muted transition hover:text-parchment"
                                                onClick={discard}
                                            >
                                                Discard
                                            </button>
                                        </>
                                    ) : savedFlash ? (
                                        <>
                                            <Check size={13} className="text-sage" />
                                            <span className="text-sage">Saved</span>
                                        </>
                                    ) : null}""",
        """                                    {mode === 'new' ? (
                                        <span>{t('providerSettings.notSavedYet')}</span>
                                    ) : dirty ? (
                                        <>
                                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                                            <span className="text-amber">
                                                {t('providerSettings.unsavedChanges')}
                                            </span>
                                            <button
                                                type="button"
                                                className="inline-flex min-h-8 items-center text-muted transition hover:text-parchment"
                                                onClick={discard}
                                            >
                                                {t('providerSettings.discard')}
                                            </button>
                                        </>
                                    ) : savedFlash ? (
                                        <>
                                            <Check size={13} className="text-sage" />
                                            <span className="text-sage">{t('providerSettings.savedBadge')}</span>
                                        </>
                                    ) : null}""",
    ),
    (
        """                                    Test connection
                                </button>""",
        """                                    {t('providerSettings.testConnection')}
                                </button>""",
    ),
    (
        """                                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                                            Cancel
                                        </button>
                                        <button type="submit" className="btn-primary" disabled={createBusy}>
                                            {createBusy ? <Spinner size={15} /> : <Plus size={15} />}
                                            Create provider
                                        </button>""",
        """                                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                                            {t('common.cancel')}
                                        </button>
                                        <button type="submit" className="btn-primary" disabled={createBusy}>
                                            {createBusy ? <Spinner size={15} /> : <Plus size={15} />}
                                            {t('providerSettings.createProvider')}
                                        </button>""",
    ),
    (
        """                                        {updateBusy ? <Spinner size={15} /> : <Save size={15} />}
                                        Save changes
                                    </button>""",
        """                                        {updateBusy ? <Spinner size={15} /> : <Save size={15} />}
                                        {t('providerSettings.saveChanges')}
                                    </button>""",
    ),
    (
        """                title="Save changes first?"
                description="Your provider changes have not been saved. Save them before continuing, or discard the edits."
                confirmLabel="Save and continue"
                alternateLabel="Discard changes"
                cancelLabel="Keep editing\"""",
        """                title={t('providerSettings.leaveTitle')}
                description={t('providerSettings.leaveBody')}
                confirmLabel={t('providerSettings.saveAndContinue')}
                alternateLabel={t('providerSettings.discardChanges')}
                cancelLabel={t('providerSettings.keepEditing')}""",
    ),
    (
        """                title={`Delete ${selectedProvider?.name || form?.name.trim() || 'this provider'}?`}
                description="Its configuration and saved API key are removed. Chats that use it will fail until another provider is active."
                confirmLabel="Delete provider"
                cancelLabel="Keep provider\"""",
        """                title={t('providerSettings.deleteTitle', {
                    name: selectedProvider?.name || form?.name.trim() || t('providerSettings.thisProvider'),
                })}
                description={t('providerSettings.deleteBody')}
                confirmLabel={t('providerSettings.delete')}
                cancelLabel={t('providerSettings.keepProvider')}""",
    ),
    (
        """    const useDisabledReason = dirty
        ? 'Save your changes before switching the active provider.'
        : !form?.enabled
          ? 'Enable this provider before using it.'
          : 'Make this the provider new messages use.';""",
        """    const useDisabledReason = dirty
        ? t('providerSettings.useDisabledDirty')
        : !form?.enabled
          ? t('providerSettings.useDisabledOff')
          : t('providerSettings.useDisabledReady');""",
    ),
    (
        """function defaultName(kind: ProviderKind): string {
    return PROVIDER_TEMPLATES.find((template) => template.id === kind)?.label ?? 'Custom provider';
}""",
        """function defaultName(kind: ProviderKind, t: Translations['t']): string {
    const template = PROVIDER_TEMPLATES.find((candidate) => candidate.id === kind);
    return template
        ? t(`providerSettings.templateLabel.${template.id}` as Translations)
        : t('providerSettings.customProvider');
}

/** The accessible name of a row in the provider list. */
function providerRowLabel(
    provider: ProviderPublic,
    active: boolean,
    keyMissing: boolean,
    t: Translations['t'],
): string {
    const parts = [provider.name, providerSummary(provider.kind, '')];
    if (active) {
        parts.push(t('providerSettings.activeProvider'));
    }
    if (!provider.enabled) {
        parts.push(t('providerSettings.off'));
    }
    if (keyMissing) {
        parts.push(t('providerSettings.noKeySaved'));
    }
    return parts.join(', ');
}

/** The label of a provider in the narrow-screen select, with its state in brackets. */
function providerOptionLabel(provider: ProviderPublic, activeId: string | null, t: Translations['t']): string {
    const state: string[] = [];
    if (provider.id === activeId) {
        state.push(t('providerSettings.activeProvider'));
    }
    if (!provider.enabled) {
        state.push(t('providerSettings.off'));
    }
    if (expectsKey(provider.kind) && !provider.hasKey) {
        state.push(t('providerSettings.noKeySaved'));
    }
    return state.length > 0 ? `${provider.name} (${state.join(', ')})` : provider.name;
}""",
    ),
]

source = open(PATH, encoding='utf-8').read()
for old, new in pairs:
    if old not in source:
        raise SystemExit('not found: ' + old[:80])
    source = source.replace(old, new, 1)
open(PATH, 'w', encoding='utf-8', newline='\n').write(source)
print('ok')
