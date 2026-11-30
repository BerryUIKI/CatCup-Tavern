import {
    DEFAULT_BASE_URLS,
    expectsKey,
    type ModelInfo,
    PROVIDER_PROTOCOLS,
    PROVIDER_TEMPLATES,
    type ProviderDraftTestInput,
    type ProviderInput,
    type ProviderKind,
    type ProviderProtocol,
    type ProviderPublic,
    type ProviderTemplate,
    type ProviderTestResult,
    protocolFor,
    providerInitials,
    providerSummary,
    type SettingsResponse,
} from '@catcup/shared';
import {
    Check,
    ChevronDown,
    Copy,
    Eye,
    EyeOff,
    KeyRound,
    PlugZap,
    Plus,
    RefreshCw,
    Save,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';

import {
    useCreateProvider,
    useDeleteProvider,
    useTestProviderDraft,
    useUpdateProvider,
    useUpdateSettings,
} from '../hooks/data';
import type { PathNames } from '../i18n/core';
import type { Messages } from '../i18n/en';
import type { Translator } from '../i18n/I18nProvider';
import { useI18n } from '../i18n/I18nProvider';
import { RichMessage } from '../i18n/parts';
import { cn } from '../lib/cn';
import { useAppStore } from '../store/app';
import { Combobox } from './Combobox';
import { ConfirmDialog } from './ConfirmDialog';
import { Select } from './Select';
import { Spinner } from './Spinner';

/** The deck's own types, under a short name — this file names them often. */
type Translations = Translator;

export interface ProviderSettingsHandle {
    isDirty(): boolean;
    /** Persist the current form. Resolves false when validation or the API fails. */
    save(): Promise<boolean>;
    /** Throw away local edits and return to the saved provider. */
    discard(): void;
}

interface HeaderRow {
    id: string;
    name: string;
    value: string;
}

interface ProviderForm {
    name: string;
    kind: ProviderKind;
    baseUrl: string;
    /** Every model this provider serves, in display order. */
    models: string[];
    /** The model a chat uses when the character names none. */
    defaultModel: string;
    enabled: boolean;
    headers: HeaderRow[];
}

type Mode = 'existing' | 'new';
type PendingNav = { type: 'select'; id: string } | { type: 'create' } | null;

interface ProviderSettingsProps {
    settings: SettingsResponse;
    handleRef?: RefObject<ProviderSettingsHandle | null>;
}

/**
 * The sentinel the narrow-screen provider list uses for "not saved yet".
 *
 * A real provider id cannot collide with it, which is what lets one Select
 * carry both the list and the pending new provider.
 */
const NEW_PROVIDER_OPTION = '__new-provider__';

function errorMessage(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
}

function providerToForm(provider: ProviderPublic): ProviderForm {
    return {
        name: provider.name,
        kind: provider.kind,
        baseUrl: provider.baseUrl,
        models: [...provider.models],
        defaultModel: provider.defaultModel,
        enabled: provider.enabled,
        headers: Object.entries(provider.headers).map(([name, value]) => ({
            id: crypto.randomUUID(),
            name,
            value,
        })),
    };
}

function formHeaders(form: ProviderForm): Record<string, string> {
    const headers: Record<string, string> = {};
    for (const row of form.headers) {
        const name = row.name.trim();
        if (name) {
            headers[name] = row.value;
        }
    }
    return headers;
}

function headersEqual(left: Record<string, string>, right: Record<string, string>): boolean {
    const leftKeys = Object.keys(left).sort();
    const rightKeys = Object.keys(right).sort();
    if (leftKeys.length !== rightKeys.length) {
        return false;
    }
    return leftKeys.every((key, index) => key === rightKeys[index] && left[key] === right[key]);
}

function formToInput(form: ProviderForm): ProviderInput {
    return {
        kind: form.kind,
        name: form.name.trim(),
        baseUrl: form.baseUrl.trim(),
        models: form.models,
        defaultModel: form.defaultModel,
        enabled: form.enabled,
        headers: formHeaders(form),
    };
}

function formsEqual(left: ProviderForm, right: ProviderForm): boolean {
    return (
        left.name.trim() === right.name.trim() &&
        left.kind === right.kind &&
        left.baseUrl.trim() === right.baseUrl.trim() &&
        left.defaultModel === right.defaultModel &&
        left.models.length === right.models.length &&
        left.models.every((model, index) => model === right.models[index]) &&
        left.enabled === right.enabled &&
        headersEqual(formHeaders(left), formHeaders(right))
    );
}

function cloneProviderForm(form: ProviderForm): ProviderForm {
    return { ...form, headers: form.headers.map((row) => ({ ...row })) };
}

function validateForm(form: ProviderForm): string | null {
    if (!form.name.trim()) {
        return 'Give this provider a name.';
    }
    if (form.name.trim().length > 80) {
        return 'Keep the name to 80 characters.';
    }
    const baseUrl = form.baseUrl.trim();
    if (baseUrl) {
        if (!/^https?:\/\//i.test(baseUrl)) {
            return 'The base URL must start with http:// or https://.';
        }
        try {
            new URL(baseUrl);
        } catch {
            return 'Enter a complete base URL.';
        }
    } else if (!DEFAULT_BASE_URLS[form.kind]) {
        return 'This provider needs a base URL.';
    }
    return null;
}

function uniqueName(base: string, providers: ProviderPublic[]): string {
    const taken = new Set(providers.map((provider) => provider.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) {
        return base;
    }
    let suffix = 2;
    while (taken.has(`${base} ${suffix}`.toLowerCase())) {
        suffix += 1;
    }
    return `${base} ${suffix}`;
}

/** The deck key naming a service template, which is also its `id`. */
function templateLabelKey(id: string): PathNames<Messages> {
    return `providerSettings.templateLabel.${id}` as PathNames<Messages>;
}

function templateHintKey(id: string): PathNames<Messages> {
    return `providerSettings.templateHint.${id}` as PathNames<Messages>;
}

function protocolLabelKey(protocol: ProviderProtocol): PathNames<Messages> {
    return `providerSettings.protocolLabel.${protocol}` as PathNames<Messages>;
}

function protocolHintKey(protocol: ProviderProtocol): PathNames<Messages> {
    return `providerSettings.protocolHint.${protocol}`;
}

/** The name a new provider starts with: its template's, or a plain custom one. */
function defaultName(kind: ProviderKind, t: Translations['t']): string {
    const template = PROVIDER_TEMPLATES.find((candidate) => candidate.id === kind);
    return template ? t(templateLabelKey(template.id)) : t('providerSettings.customProvider');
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
}

/**
 * The kind to store when the protocol changes.
 *
 * A provider that still belongs to a service template keeps that template when
 * the protocol matches it, so switching between OpenAI protocol and Anthropic
 * protocol and back does not quietly turn an OpenRouter provider into a plain
 * OpenAI one. Anything else becomes the protocol's default kind — `custom` for
 * the OpenAI protocol, because a hand-configured endpoint is exactly that.
 */
function kindForProtocol(protocol: ProviderProtocol, current: ProviderKind): ProviderKind {
    const template = PROVIDER_TEMPLATES.find((candidate) => candidate.id === current);
    if (template && protocolFor(template.kind) === protocol) {
        return template.kind;
    }
    return protocol === 'openai' ? 'custom' : protocol;
}

function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
    return (
        <section className="border-t border-line-soft pt-5 first:border-t-0 first:pt-0">
            <div className="mb-4">
                <h4 className="text-sm font-medium text-parchment">{title}</h4>
                {description ? <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p> : null}
            </div>
            {children}
        </section>
    );
}

export function ProviderSettings({ settings, handleRef }: ProviderSettingsProps) {
    const pushToast = useAppStore((state) => state.pushToast);
    const { t, tp } = useI18n();
    const createProvider = useCreateProvider();
    const updateProvider = useUpdateProvider();
    const deleteProvider = useDeleteProvider();
    const updateSettings = useUpdateSettings();
    const testDraft = useTestProviderDraft();
    const idPrefix = useId();

    const initialProvider =
        settings.providers.find((provider) => provider.id === settings.activeProviderId) ??
        settings.providers.find((provider) => provider.enabled) ??
        settings.providers[0] ??
        null;

    const [mode, setMode] = useState<Mode>(initialProvider ? 'existing' : 'new');
    const [selectedId, setSelectedId] = useState<string | null>(initialProvider?.id ?? null);
    const [form, setForm] = useState<ProviderForm | null>(initialProvider ? providerToForm(initialProvider) : null);
    const [savedForm, setSavedForm] = useState<ProviderForm | null>(
        initialProvider ? providerToForm(initialProvider) : null,
    );
    const [apiKey, setApiKey] = useState('');
    /** The id being typed into the "add a model" field. */
    const [newModel, setNewModel] = useState('');
    const [removeKey, setRemoveKey] = useState(false);
    const [showKey, setShowKey] = useState(false);
    const [testResults, setTestResults] = useState<Record<string, ProviderTestResult>>({});
    const [models, setModels] = useState<Record<string, ModelInfo[]>>({});
    const [error, setError] = useState<string | null>(null);
    const [savedFlash, setSavedFlash] = useState(false);
    const [pendingNav, setPendingNav] = useState<PendingNav>(null);
    const [pendingBusy, setPendingBusy] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const previousSelectionRef = useRef<string | null>(initialProvider?.id ?? null);
    const savedTimerRef = useRef<number | null>(null);
    const savingRef = useRef(false);
    const testRequestRef = useRef(0);
    const selectionRef = useRef({ mode, selectedId });
    const saveShortcutRef = useRef<{ save: () => Promise<boolean>; busy: boolean }>({
        save: async () => false,
        busy: false,
    });

    useEffect(() => {
        selectionRef.current = { mode, selectedId };
    }, [mode, selectedId]);

    useEffect(
        () => () => {
            if (savedTimerRef.current !== null) {
                window.clearTimeout(savedTimerRef.current);
            }
        },
        [],
    );

    const selectedProvider =
        mode === 'existing' ? (settings.providers.find((provider) => provider.id === selectedId) ?? null) : null;
    const isActive = mode === 'existing' && selectedId !== null && settings.activeProviderId === selectedId;
    const resultKey = mode === 'new' ? 'draft' : (selectedId ?? 'draft');
    const currentResult = testResults[resultKey];
    const currentModels = models[resultKey] ?? [];
    const storedKey = Boolean(selectedProvider?.hasKey);
    const typedKey = apiKey.trim().length > 0;
    const willRemoveKey = removeKey && storedKey;
    const anyEnabled = settings.providers.some((provider) => provider.enabled);

    const dirty =
        mode === 'new'
            ? form !== null
            : form !== null && savedForm !== null
              ? !formsEqual(form, savedForm) || typedKey || removeKey
              : form !== null;

    const flashSaved = () => {
        if (savedTimerRef.current !== null) {
            window.clearTimeout(savedTimerRef.current);
        }
        setSavedFlash(true);
        savedTimerRef.current = window.setTimeout(() => {
            setSavedFlash(false);
            savedTimerRef.current = null;
        }, 1800);
    };

    const clearResultForKey = (key: string) => {
        testRequestRef.current += 1;
        setTestResults((current) => {
            if (!(key in current)) {
                return current;
            }
            const next = { ...current };
            delete next[key];
            return next;
        });
        setModels((current) => {
            if (!(key in current)) {
                return current;
            }
            const next = { ...current };
            delete next[key];
            return next;
        });
    };

    const clearTest = () => clearResultForKey(resultKey);

    const patchForm = (patch: Partial<ProviderForm>, options?: { invalidateTest?: boolean }) => {
        setForm((current) => (current ? { ...current, ...patch } : current));
        setError(null);
        setSavedFlash(false);
        if (options?.invalidateTest) {
            clearTest();
        }
    };

    /**
     * Switch the wire protocol.
     *
     * The stored `kind` follows: a provider that still belongs to a template
     * keeps it when the template speaks the chosen protocol, so an OpenRouter
     * provider switched to Anthropic and back does not lose its attribution
     * headers. The base URL is replaced only when it was empty or still the
     * old kind's default, so a hand-typed endpoint survives.
     */
    const changeProtocol = (protocol: ProviderProtocol) => {
        setForm((current) => {
            if (!current) {
                return current;
            }
            const kind = kindForProtocol(protocol, current.kind);
            const previousDefault = DEFAULT_BASE_URLS[current.kind];
            const shouldReplace = !current.baseUrl.trim() || current.baseUrl === previousDefault;
            return {
                ...current,
                kind,
                baseUrl: shouldReplace ? DEFAULT_BASE_URLS[kind] : current.baseUrl,
            };
        });
        setError(null);
        setSavedFlash(false);
        clearTest();
    };

    const selectProvider = (id: string) => {
        const provider = settings.providers.find((candidate) => candidate.id === id);
        if (!provider) {
            return;
        }
        const next = providerToForm(provider);
        setMode('existing');
        setSelectedId(provider.id);
        setForm(next);
        setSavedForm(next);
        setApiKey('');
        setRemoveKey(false);
        setShowKey(false);
        setError(null);
        previousSelectionRef.current = provider.id;
        selectionRef.current = { mode: 'existing', selectedId: provider.id };
        testRequestRef.current += 1;
    };

    const beginCreate = () => {
        previousSelectionRef.current = selectedId ?? previousSelectionRef.current;
        setMode('new');
        setSelectedId(null);
        setForm(null);
        setSavedForm(null);
        setApiKey('');
        setRemoveKey(false);
        setShowKey(false);
        setError(null);
        clearResultForKey('draft');
        selectionRef.current = { mode: 'new', selectedId: null };
    };

    /**
     * Start a provider from a template card, or from nothing.
     *
     * A template prefills name, kind and base URL; `null` is the custom entry,
     * which starts with an empty endpoint so the person types their own rather
     * than inheriting a vendor's.
     */
    const chooseTemplate = (template: ProviderTemplate | null) => {
        const kind: ProviderKind = template?.kind ?? 'custom';
        setForm({
            name: uniqueName(defaultName(kind, t), settings.providers),
            kind,
            baseUrl: template ? DEFAULT_BASE_URLS[kind] : '',
            models: [],
            defaultModel: '',
            enabled: true,
            headers: [],
        });
        setError(null);
        clearResultForKey('draft');
    };

    const cancelCreate = () => {
        const previous = previousSelectionRef.current
            ? settings.providers.find((provider) => provider.id === previousSelectionRef.current)
            : null;
        const fallback =
            previous ??
            settings.providers.find((provider) => provider.id === settings.activeProviderId) ??
            settings.providers.find((provider) => provider.enabled) ??
            settings.providers[0] ??
            null;

        if (fallback) {
            selectProvider(fallback.id);
            return;
        }

        setMode('new');
        setSelectedId(null);
        setForm(null);
        setSavedForm(null);
        setApiKey('');
        setRemoveKey(false);
        setShowKey(false);
        setError(null);
        selectionRef.current = { mode: 'new', selectedId: null };
    };

    const discard = () => {
        setError(null);
        setApiKey('');
        setRemoveKey(false);
        setShowKey(false);
        clearResultForKey(resultKey);
        if (mode === 'new') {
            cancelCreate();
            return;
        }
        if (savedForm) {
            setForm(cloneProviderForm(savedForm));
            return;
        }
        const provider = selectedProvider ?? settings.providers.find((item) => item.id === selectedId) ?? null;
        if (provider) {
            const next = providerToForm(provider);
            setForm(next);
            setSavedForm(next);
        }
    };

    const save = async (): Promise<boolean> => {
        if (!form || savingRef.current) {
            return false;
        }
        const problem = validateForm(form);
        if (problem) {
            setError(problem);
            return false;
        }
        if (mode === 'existing' && !dirty) {
            return true;
        }

        setError(null);
        const input: ProviderInput = {
            ...formToInput(form),
            ...(typedKey ? { apiKey: apiKey.trim() } : willRemoveKey ? { apiKey: '' } : {}),
        };
        const started = { mode, selectedId };
        savingRef.current = true;

        try {
            if (started.mode === 'new') {
                const created = await createProvider.mutateAsync(input);
                if (selectionRef.current.mode === 'new') {
                    const next = providerToForm(created);
                    setMode('existing');
                    setSelectedId(created.id);
                    setForm(next);
                    setSavedForm(next);
                    previousSelectionRef.current = created.id;
                    selectionRef.current = { mode: 'existing', selectedId: created.id };
                    setApiKey('');
                    setRemoveKey(false);
                    setShowKey(false);
                    flashSaved();
                }
                pushToast(t('providerSettings.added', { name: created.name }), 'success');
                return true;
            }

            if (!started.selectedId) {
                return false;
            }
            const updated = await updateProvider.mutateAsync({ id: started.selectedId, input });
            const stillSelected =
                selectionRef.current.mode === 'existing' && selectionRef.current.selectedId === started.selectedId;
            if (stillSelected) {
                const next = providerToForm(updated);
                setForm(next);
                setSavedForm(next);
                setApiKey('');
                setRemoveKey(false);
                setShowKey(false);
                flashSaved();
            }
            pushToast(t('providerSettings.saved'), 'success');
            return true;
        } catch (caught) {
            setError(errorMessage(caught, 'Could not save the provider.'));
            return false;
        } finally {
            savingRef.current = false;
        }
    };

    // Keep the keyboard shortcut pointed at the latest save closure and busy state.
    useEffect(() => {
        saveShortcutRef.current = {
            save,
            busy: createProvider.isPending || updateProvider.isPending || testDraft.isPending,
        };
    });

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') {
                return;
            }
            if (document.querySelector('[role="alertdialog"]')) {
                return;
            }
            event.preventDefault();
            if (!saveShortcutRef.current.busy) {
                void saveShortcutRef.current.save();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, []);

    const runTest = async (withModels: boolean, options: { silent?: boolean } = {}) => {
        if (!form) {
            return;
        }
        const problem = validateForm(form);
        if (problem) {
            setError(problem);
            return;
        }

        setError(null);
        const requestId = ++testRequestRef.current;
        const body: ProviderDraftTestInput = {
            provider: formToInput(form),
            ...(mode === 'existing' && selectedId && !typedKey && !willRemoveKey
                ? { savedProviderId: selectedId }
                : {}),
            ...(typedKey ? { apiKey: apiKey.trim() } : willRemoveKey ? { apiKey: '' } : {}),
        };

        try {
            const result = await testDraft.mutateAsync(body);
            if (testRequestRef.current !== requestId) {
                return;
            }
            // A background fetch only takes the model list from a success. An
            // endpoint that is not up yet must not paint a failure the user did
            // not ask for; the Fetch models button keeps reporting, because
            // there they did ask.
            if (options.silent) {
                if (result.ok) {
                    setModels((current) => ({ ...current, [resultKey]: result.models ?? [] }));
                }
                return;
            }
            setTestResults((current) => ({ ...current, [resultKey]: result }));
            if (withModels && result.ok) {
                setModels((current) => ({ ...current, [resultKey]: result.models ?? [] }));
            }
        } catch (caught) {
            if (testRequestRef.current !== requestId || options.silent) {
                return;
            }
            setTestResults((current) => ({
                ...current,
                [resultKey]: { ok: false, message: errorMessage(caught, 'Connection failed.') },
            }));
        }
    };

    // Fetching the model list once the form can address an endpoint is what a
    // person would do next, so it happens by itself. The button stays for a
    // retry and for the cases this deliberately skips.
    const runTestRef = useRef(runTest);
    runTestRef.current = runTest;
    const credentialsKey = `${form?.kind ?? ''}|${(form?.baseUrl ?? '').trim()}|${typedKey ? 'typed' : 'saved'}`;
    const autoFetchKeyRef = useRef<string | null>(null);

    // biome-ignore lint/correctness/useExhaustiveDependencies: keyed on the field values, not on the callback identity
    useEffect(() => {
        if (!form) {
            return;
        }
        const url = form.baseUrl.trim();
        if (!url || !/^https?:\/\/\S+$/i.test(url)) {
            return;
        }
        // A stored key can be reused here; without one and without a typed key
        // the request would only fail, so wait for the key.
        if (!typedKey && !storedKey) {
            return;
        }
        if (autoFetchKeyRef.current === credentialsKey) {
            return;
        }

        const timer = window.setTimeout(() => {
            autoFetchKeyRef.current = credentialsKey;
            void runTestRef.current(true, { silent: true });
        }, 600);
        return () => window.clearTimeout(timer);
    }, [credentialsKey, form, mode, typedKey, storedKey]);

    const requestSelect = (id: string) => {
        if (mode === 'existing' && id === selectedId) {
            return;
        }
        if (dirty) {
            setPendingNav({ type: 'select', id });
            return;
        }
        selectProvider(id);
    };

    const requestCreate = () => {
        if (mode === 'new') {
            return;
        }
        if (dirty) {
            setPendingNav({ type: 'create' });
            return;
        }
        beginCreate();
    };

    const applyPending = () => {
        const nav = pendingNav;
        setPendingNav(null);
        if (!nav) {
            return;
        }
        if (nav.type === 'select') {
            selectProvider(nav.id);
        } else {
            beginCreate();
        }
    };

    const saveAndApplyPending = async () => {
        setPendingBusy(true);
        const ok = await save();
        setPendingBusy(false);
        if (ok) {
            applyPending();
        } else {
            setPendingNav(null);
        }
    };

    const discardAndApplyPending = () => {
        discard();
        applyPending();
    };

    const activateProvider = async () => {
        if (!selectedId || dirty || !form?.enabled) {
            return;
        }
        setError(null);
        try {
            await updateSettings.mutateAsync({ activeProviderId: selectedId });
            pushToast(
                t('providerSettings.nowActive', { name: form.name.trim() || t('providerSettings.provider') }),
                'success',
            );
        } catch (caught) {
            setError(errorMessage(caught, 'Could not change the active provider.'));
        }
    };

    const duplicate = async () => {
        if (!form || mode === 'new') {
            return;
        }
        setError(null);
        try {
            const created = await createProvider.mutateAsync({
                ...formToInput(form),
                name: uniqueName(`${form.name.trim() || 'Provider'} copy`, settings.providers),
            });
            const next = providerToForm(created);
            setMode('existing');
            setSelectedId(created.id);
            setForm(next);
            setSavedForm(next);
            previousSelectionRef.current = created.id;
            selectionRef.current = { mode: 'existing', selectedId: created.id };
            testRequestRef.current += 1;
            setApiKey('');
            setRemoveKey(false);
            setShowKey(false);
            pushToast(t('providerSettings.addedNeedsKey', { name: created.name }), 'success');
        } catch (caught) {
            setError(errorMessage(caught, 'Could not duplicate the provider.'));
        }
    };

    /**
     * Append the id typed into the model field.
     *
     * Reachable from the Add button and from Enter in the field, and from
     * nowhere else: the field must not submit the panel's form, because that is
     * what used to save a half-filled provider.
     */
    const addModel = () => {
        const value = newModel.trim();
        if (!value || !form) {
            return;
        }
        patchForm({
            models: form.models.includes(value) ? form.models : [...form.models, value],
            defaultModel: form.defaultModel || value,
        });
        setNewModel('');
    };

    const removeProvider = async () => {
        if (!selectedId) {
            return;
        }
        setError(null);
        try {
            await deleteProvider.mutateAsync(selectedId);
            const remaining = settings.providers.filter((provider) => provider.id !== selectedId);
            const next = remaining.find((provider) => provider.enabled) ?? remaining[0] ?? null;
            setDeleteOpen(false);
            if (next) {
                selectProvider(next.id);
            } else {
                setMode('new');
                setSelectedId(null);
                setForm(null);
                setSavedForm(null);
                setApiKey('');
                setRemoveKey(false);
                setShowKey(false);
                previousSelectionRef.current = null;
                selectionRef.current = { mode: 'new', selectedId: null };
                testRequestRef.current += 1;
            }
            pushToast(t('providerSettings.deleted'), 'success');
        } catch (caught) {
            setError(errorMessage(caught, 'Could not delete the provider.'));
            setDeleteOpen(false);
        }
    };

    const updateHeader = (id: string, patch: Partial<HeaderRow>) => {
        setForm((current) =>
            current
                ? {
                      ...current,
                      headers: current.headers.map((row) => (row.id === id ? { ...row, ...patch } : row)),
                  }
                : current,
        );
        setError(null);
        clearTest();
    };

    useImperativeHandle(handleRef, () => ({
        isDirty: () => dirty,
        save,
        discard,
    }));

    const formId = `${idPrefix}-provider-form`;
    const keyId = `${idPrefix}-provider-key`;
    const switchId = `${idPrefix}-provider-enabled`;
    const headerCount = form ? form.headers.filter((row) => row.name.trim()).length : 0;
    const useDisabledReason = dirty
        ? t('providerSettings.useDisabledDirty')
        : !form?.enabled
          ? t('providerSettings.useDisabledOff')
          : t('providerSettings.useDisabledReady');

    const createBusy = createProvider.isPending;
    const updateBusy = updateProvider.isPending;
    const testBusy = testDraft.isPending;
    const saveBusy = createBusy || updateBusy;

    const renderPicker = () => (
        <div className="flex min-h-0 flex-1 flex-col">
            <header className="flex shrink-0 items-center gap-3 border-b border-line-soft px-4 py-3 md:px-5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber/25 bg-amber/10 text-footnote font-semibold tracking-wide text-amber">
                    +
                </span>
                <div className="min-w-0 flex-1">
                    <h4 className="truncate text-sm font-medium text-parchment">{t('providerSettings.addProvider')}</h4>
                    <p className="truncate text-footnote text-muted">{t('providerSettings.addProviderHint')}</p>
                </div>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-5">
                <p className="mb-2 text-caption uppercase tracking-[0.14em] text-muted">
                    {t('providerSettings.startFromScratch')}
                </p>
                <button
                    type="button"
                    onClick={() => chooseTemplate(null)}
                    className="flex w-full items-start gap-3 rounded-xl border border-amber/30 bg-amber/5 p-4 text-left transition hover:border-amber/60 hover:bg-amber/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-amber/40 bg-amber/10 text-amber">
                        <Plus size={16} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-parchment">
                            {t('providerSettings.customProvider')}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-muted">
                            {t('providerSettings.customProviderHint')}
                        </span>
                        <span className="mt-2 block truncate font-mono text-footnote text-parchment-dim">
                            https://your-endpoint.example/v1
                        </span>
                    </span>
                </button>

                <p className="mb-2 mt-5 text-caption uppercase tracking-[0.14em] text-muted">
                    {t('providerSettings.orStartFromService')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                    {PROVIDER_TEMPLATES.map((template) => (
                        <button
                            key={template.id}
                            type="button"
                            onClick={() => chooseTemplate(template)}
                            className="rounded-xl border border-line bg-surface/50 p-4 text-left transition hover:border-amber/50 hover:bg-surface-2/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
                        >
                            <span className="flex items-center gap-2">
                                <span className="flex size-8 items-center justify-center rounded-lg border border-line bg-ink-soft/70 text-caption font-semibold tracking-wide text-parchment-dim">
                                    {template.initials}
                                </span>
                                <span className="text-sm font-medium text-parchment">
                                    {t(templateLabelKey(template.id))}
                                </span>
                            </span>
                            <span className="mt-2 block text-xs leading-relaxed text-muted">
                                {t(templateHintKey(template.id))}
                            </span>
                            <span className="mt-2 block truncate font-mono text-footnote text-parchment-dim">
                                {DEFAULT_BASE_URLS[template.kind]}
                            </span>
                        </button>
                    ))}
                </div>
                <div className="mt-5 flex justify-end">
                    {settings.providers.length > 0 ? (
                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                            {t('common.cancel')}
                        </button>
                    ) : null}
                </div>
            </div>
        </div>
    );

    return (
        <div className="flex h-full min-h-0 flex-col">
            {!anyEnabled ? (
                <div className="shrink-0 border-b border-amber/30 bg-amber/10 px-4 py-2 text-xs leading-relaxed text-parchment-dim">
                    {t('providerSettings.noneEnabled')}
                </div>
            ) : null}

            <div className="flex min-h-0 flex-1">
                <div className="hidden w-60 shrink-0 flex-col border-r border-line-soft lg:flex">
                    <div className="min-h-0 flex-1 overflow-y-auto p-2">
                        {settings.providers.length === 0 ? (
                            <p className="px-2 py-6 text-center text-xs leading-relaxed text-muted">
                                {t('providerSettings.noProviders')}
                            </p>
                        ) : (
                            <ul className="space-y-1">
                                {settings.providers.map((provider) => {
                                    const active = provider.id === settings.activeProviderId;
                                    const keyMissing = expectsKey(provider.kind) && !provider.hasKey;
                                    const selected = mode === 'existing' && provider.id === selectedId;
                                    return (
                                        <li key={provider.id}>
                                            <button
                                                type="button"
                                                onClick={() => requestSelect(provider.id)}
                                                aria-current={selected ? 'true' : undefined}
                                                aria-label={providerRowLabel(provider, active, keyMissing, t)}
                                                className={cn(
                                                    'relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink',
                                                    selected
                                                        ? 'bg-surface-2 ring-1 ring-amber/30'
                                                        : 'hover:bg-surface/70',
                                                )}
                                            >
                                                {selected ? (
                                                    <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-amber" />
                                                ) : null}
                                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-ink-soft/70 text-caption font-semibold tracking-wide text-parchment-dim">
                                                    {providerInitials(provider.kind)}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex items-center gap-1.5">
                                                        <span
                                                            className={cn(
                                                                'truncate text-sm',
                                                                provider.enabled
                                                                    ? 'text-parchment'
                                                                    : 'text-parchment-dim',
                                                            )}
                                                        >
                                                            {provider.name}
                                                        </span>
                                                        {active ? (
                                                            <Check size={12} className="shrink-0 text-amber" />
                                                        ) : null}
                                                    </span>
                                                    <span className="block truncate text-footnote text-muted">
                                                        {providerSummary(provider.kind, provider.defaultModel)}
                                                    </span>
                                                </span>
                                                <span className="flex shrink-0 items-center gap-1">
                                                    {keyMissing ? (
                                                        <KeyRound
                                                            size={12}
                                                            className="text-amber/80"
                                                            aria-label={t('providerSettings.noKeySaved')}
                                                        />
                                                    ) : provider.hasKey ? (
                                                        <KeyRound
                                                            size={12}
                                                            className="text-sage/80"
                                                            aria-label={t('providerSettings.keyStoredBadge')}
                                                        />
                                                    ) : null}
                                                    {!provider.enabled ? (
                                                        <span className="rounded-full border border-line px-1.5 py-0.5 text-footnote text-muted">
                                                            {t('providerSettings.off')}
                                                        </span>
                                                    ) : null}
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                    <div className="shrink-0 border-t border-line-soft p-2">
                        <button
                            type="button"
                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-sm text-muted transition hover:border-amber/50 hover:text-parchment focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-not-allowed disabled:opacity-40"
                            onClick={requestCreate}
                            disabled={mode === 'new'}
                            title={mode === 'new' ? t('providerSettings.finishNewFirst') : undefined}
                        >
                            <Plus size={15} />
                            {t('providerSettings.addProvider')}
                        </button>
                    </div>
                </div>

                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <div className="shrink-0 border-b border-line-soft p-3 lg:hidden">
                        <div className="flex items-end gap-2">
                            <Select
                                id={`${idPrefix}-provider-select`}
                                label={t('providerSettings.provider')}
                                className="min-w-0 flex-1"
                                value={mode === 'new' ? NEW_PROVIDER_OPTION : (selectedId ?? '')}
                                options={[
                                    ...(mode === 'new'
                                        ? [
                                              {
                                                  value: NEW_PROVIDER_OPTION,
                                                  label: t('providerSettings.newProviderOption'),
                                              },
                                          ]
                                        : []),
                                    ...settings.providers.map((provider) => ({
                                        value: provider.id,
                                        label: providerOptionLabel(provider, settings.activeProviderId, t),
                                        description: providerSummary(provider.kind, provider.defaultModel),
                                    })),
                                ]}
                                onChange={(id) => {
                                    if (id !== NEW_PROVIDER_OPTION) {
                                        requestSelect(id);
                                    }
                                }}
                            />
                            <button
                                type="button"
                                className="btn-ghost mb-0.5 shrink-0"
                                onClick={requestCreate}
                                disabled={mode === 'new'}
                                aria-label={t('providerSettings.addProvider')}
                                title={t(
                                    mode === 'new' ? 'providerSettings.finishNewFirst' : 'providerSettings.addProvider',
                                )}
                            >
                                <Plus size={15} />
                                {t('providerSettings.add')}
                            </button>
                        </div>
                    </div>

                    {mode === 'new' && !form ? (
                        renderPicker()
                    ) : !form ? (
                        <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
                            {t('providerSettings.noProviderSelected')}
                        </div>
                    ) : (
                        <form
                            id={formId}
                            noValidate
                            className="flex min-h-0 flex-1 flex-col"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void save();
                            }}
                        >
                            <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line-soft px-4 py-3 md:px-5">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-line bg-ink-soft/70 text-footnote font-semibold tracking-wide text-parchment-dim">
                                    {providerInitials(form.kind)}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <h4 className="truncate text-sm font-medium text-parchment">
                                        {form.name.trim() || t('providerSettings.newProvider')}
                                    </h4>
                                    <p className="truncate text-footnote text-muted">
                                        {providerSummary(form.kind, form.defaultModel)}
                                        {form.models.length > 1 ? ` (+${form.models.length - 1})` : ''}
                                        {!form.enabled ? t('providerSettings.disabledSuffix') : ''}
                                        {isActive ? t('providerSettings.activeSuffix') : ''}
                                    </p>
                                </div>
                                {mode === 'existing' ? (
                                    isActive ? (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-amber/40 bg-amber/10 px-2 py-1 text-footnote text-amber">
                                            <Check size={12} />
                                            {t('providerSettings.activeProvider')}
                                        </span>
                                    ) : (
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!form.enabled ? (
                                                <span className="text-footnote text-muted">
                                                    {t('providerSettings.enableToUse')}
                                                </span>
                                            ) : dirty ? (
                                                <span className="text-footnote text-amber">
                                                    {t('providerSettings.saveToActivate')}
                                                </span>
                                            ) : null}
                                            <button
                                                type="button"
                                                className="btn-ghost"
                                                onClick={() => void activateProvider()}
                                                disabled={dirty || !form.enabled || updateSettings.isPending}
                                                title={useDisabledReason}
                                            >
                                                <Check size={15} />
                                                {t('providerSettings.useProvider')}
                                            </button>
                                        </div>
                                    )
                                ) : null}
                            </header>

                            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-5">
                                <div className="space-y-6">
                                    <FormSection
                                        title={t('providerSettings.sectionConnection')}
                                        description={t('providerSettings.sectionConnectionHint')}
                                    >
                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div>
                                                <label className="label-text" htmlFor={`${idPrefix}-provider-name`}>
                                                    {t('providerSettings.name')}
                                                </label>
                                                <input
                                                    id={`${idPrefix}-provider-name`}
                                                    className="input-shell"
                                                    value={form.name}
                                                    maxLength={80}
                                                    required
                                                    onChange={(event) => patchForm({ name: event.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <Select<ProviderProtocol>
                                                    id={`${idPrefix}-provider-protocol`}
                                                    label={t('providerSettings.protocol')}
                                                    value={protocolFor(form.kind)}
                                                    options={PROVIDER_PROTOCOLS.map((protocol) => ({
                                                        value: protocol,
                                                        label: t(protocolLabelKey(protocol)),
                                                        description: t(protocolHintKey(protocol)),
                                                    }))}
                                                    onChange={changeProtocol}
                                                />
                                            </div>
                                        </div>

                                        <div className="mt-4">
                                            <label className="label-text" htmlFor={`${idPrefix}-provider-base-url`}>
                                                {t('providerSettings.baseUrl')}
                                            </label>
                                            <input
                                                id={`${idPrefix}-provider-base-url`}
                                                className="input-shell"
                                                type="url"
                                                value={form.baseUrl}
                                                maxLength={500}
                                                spellCheck={false}
                                                placeholder={DEFAULT_BASE_URLS[form.kind] || 'https://example.com/v1'}
                                                onChange={(event) =>
                                                    patchForm({ baseUrl: event.target.value }, { invalidateTest: true })
                                                }
                                            />
                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                <p className="field-hint mt-0">
                                                    {DEFAULT_BASE_URLS[form.kind]
                                                        ? t('providerSettings.defaultUrl', {
                                                              url: DEFAULT_BASE_URLS[form.kind],
                                                          })
                                                        : t('providerSettings.customUrlRequired')}
                                                </p>
                                                {DEFAULT_BASE_URLS[form.kind] &&
                                                form.baseUrl !== DEFAULT_BASE_URLS[form.kind] ? (
                                                    <button
                                                        type="button"
                                                        className="inline-flex min-h-8 items-center text-footnote text-amber/80 transition hover:text-amber"
                                                        onClick={() =>
                                                            patchForm(
                                                                { baseUrl: DEFAULT_BASE_URLS[form.kind] },
                                                                { invalidateTest: true },
                                                            )
                                                        }
                                                    >
                                                        {t('providerSettings.useDefault')}
                                                    </button>
                                                ) : null}
                                            </div>
                                        </div>

                                        <div className="mt-4">
                                            <div className="flex items-center justify-between gap-2">
                                                <label
                                                    className="label-text mb-0"
                                                    htmlFor={`${idPrefix}-provider-new-model`}
                                                >
                                                    {t('providerSettings.models')}
                                                </label>
                                                <button
                                                    type="button"
                                                    className="btn-ghost shrink-0"
                                                    onClick={() => void runTest(true)}
                                                    disabled={testBusy || !form}
                                                    title={t('providerSettings.fetchModelsHint')}
                                                >
                                                    {testBusy ? <Spinner size={15} /> : <RefreshCw size={15} />}
                                                    {t('providerSettings.fetchModels')}
                                                </button>
                                            </div>

                                            {form.models.length === 0 ? (
                                                <p className="field-hint">{t('providerSettings.noModels')}</p>
                                            ) : (
                                                <ul className="mt-2 space-y-1.5">
                                                    {form.models.map((model) => {
                                                        const isDefault = model === form.defaultModel;
                                                        return (
                                                            <li
                                                                key={model}
                                                                className="flex items-center gap-2 rounded-lg border border-line-soft bg-ink-soft/60 px-2.5 py-1.5"
                                                            >
                                                                <button
                                                                    type="button"
                                                                    className={cn(
                                                                        'inline-flex min-h-7 items-center gap-1 rounded-full border px-2 text-caption transition',
                                                                        isDefault
                                                                            ? 'border-amber/40 bg-amber/10 text-amber'
                                                                            : 'border-line/70 text-muted hover:border-amber/40 hover:text-parchment-dim',
                                                                    )}
                                                                    onClick={() => patchForm({ defaultModel: model })}
                                                                    aria-pressed={isDefault}
                                                                    title={t(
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
                                                                    )}
                                                                </button>
                                                                <span className="min-w-0 flex-1 truncate font-mono text-xs text-parchment-dim">
                                                                    {model}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    className="icon-btn size-7 hover:text-danger"
                                                                    onClick={() =>
                                                                        patchForm({
                                                                            models: form.models.filter(
                                                                                (entry) => entry !== model,
                                                                            ),
                                                                            defaultModel:
                                                                                form.defaultModel === model
                                                                                    ? ''
                                                                                    : form.defaultModel,
                                                                        })
                                                                    }
                                                                    aria-label={t('providerSettings.removeModel', {
                                                                        model,
                                                                    })}
                                                                >
                                                                    <X size={13} />
                                                                </button>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            )}

                                            {/*
                                                A `div`, not a nested `form`. The panel is
                                                already one form, so a second one is invalid
                                                HTML: its submit bubbled into the panel's
                                                `save()`, and the browser was free to run a
                                                native submission that reloaded the SPA and
                                                looked exactly like the dialog closing.
                                                Enter still adds, through the Combobox.
                                            */}
                                            <div className="mt-2 flex gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <Combobox
                                                        id={`${idPrefix}-provider-new-model`}
                                                        value={newModel}
                                                        onChange={setNewModel}
                                                        onEnter={addModel}
                                                        options={currentModels.map((model) => ({
                                                            value: model.id,
                                                            label: model.name,
                                                        }))}
                                                        maxLength={200}
                                                        placeholder={t('providerSettings.modelPlaceholder')}
                                                        emptyHint={t('providerSettings.modelEmptyHint')}
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    className="btn-ghost shrink-0 self-start"
                                                    disabled={!newModel.trim()}
                                                    onClick={addModel}
                                                >
                                                    <Plus size={15} />
                                                    {t('providerSettings.add')}
                                                </button>
                                            </div>
                                            <p className="field-hint">
                                                {t('providerSettings.modelsHint')}
                                                {currentModels.length > 0
                                                    ? ` ${tp('providerSuggestions', currentModels.length)}.`
                                                    : ''}
                                            </p>
                                        </div>
                                    </FormSection>

                                    <FormSection
                                        title={t('providerSettings.sectionAuthentication')}
                                        description={t('providerSettings.sectionAuthenticationHint')}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="label-text mb-0" htmlFor={keyId}>
                                                {t('providerSettings.apiKey')}
                                            </label>
                                            <div className="flex items-center gap-2">
                                                {willRemoveKey ? (
                                                    <span className="rounded-full border border-amber/40 bg-amber/10 px-2 py-0.5 text-caption text-amber">
                                                        {t('providerSettings.removalPending')}
                                                    </span>
                                                ) : typedKey ? (
                                                    <span className="rounded-full border border-sage/40 bg-sage/10 px-2 py-0.5 text-caption text-sage">
                                                        {t('providerSettings.newKey')}
                                                    </span>
                                                ) : storedKey ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-sage/40 bg-sage/10 px-2 py-0.5 text-caption text-sage">
                                                        <KeyRound size={10} />
                                                        {t('providerSettings.keyStored')}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>
                                        <div className="relative mt-2">
                                            <input
                                                id={keyId}
                                                className="input-shell pr-11"
                                                type={showKey ? 'text' : 'password'}
                                                value={apiKey}
                                                autoComplete="off"
                                                spellCheck={false}
                                                placeholder={t(
                                                    storedKey
                                                        ? 'providerSettings.keyReplacePlaceholder'
                                                        : 'providerSettings.keyPlaceholder',
                                                )}
                                                onChange={(event) => {
                                                    setApiKey(event.target.value);
                                                    if (event.target.value.trim()) {
                                                        setRemoveKey(false);
                                                    }
                                                    setError(null);
                                                    clearTest();
                                                }}
                                            />
                                            <button
                                                type="button"
                                                className="icon-btn absolute right-1.5 top-1/2 size-8 -translate-y-1/2"
                                                onClick={() => setShowKey((current) => !current)}
                                                aria-label={t(
                                                    showKey ? 'providerSettings.hideKey' : 'providerSettings.showKey',
                                                )}
                                            >
                                                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                                            </button>
                                        </div>
                                        <div className="mt-1 flex flex-wrap items-center gap-2">
                                            {storedKey && !willRemoveKey ? (
                                                <button
                                                    type="button"
                                                    className="inline-flex min-h-8 items-center text-footnote text-muted transition hover:text-danger"
                                                    onClick={() => {
                                                        setRemoveKey(true);
                                                        setApiKey('');
                                                    }}
                                                >
                                                    {t('providerSettings.clearSavedKey')}
                                                </button>
                                            ) : null}
                                            {willRemoveKey ? (
                                                <>
                                                    <p className="m-0 text-footnote text-amber">
                                                        {t('providerSettings.willRemoveKey')}
                                                    </p>
                                                    <button
                                                        type="button"
                                                        className="inline-flex min-h-8 items-center text-footnote text-muted transition hover:text-parchment"
                                                        onClick={() => setRemoveKey(false)}
                                                    >
                                                        {t('providerSettings.undo')}
                                                    </button>
                                                </>
                                            ) : null}
                                        </div>
                                        <p className="field-hint">
                                            <RichMessage
                                                message={t('providerSettings.secretsHint')}
                                                slots={{ file: <code>data/secrets.json</code> }}
                                            />
                                        </p>
                                        {form.kind === 'ollama' ? (
                                            <p className="field-hint">{t('providerSettings.ollamaNoKey')}</p>
                                        ) : null}
                                    </FormSection>

                                    <details className="group rounded-xl border border-line-soft bg-ink-soft/40 px-4 py-3">
                                        <summary className="flex cursor-pointer select-none items-center gap-2 text-sm text-parchment-dim">
                                            <ChevronDown
                                                size={15}
                                                className="transition group-open:rotate-180"
                                                aria-hidden="true"
                                            />
                                            {t('providerSettings.advanced')}
                                            <span className="text-footnote text-muted">
                                                {tp('customHeaders', headerCount)}
                                            </span>
                                        </summary>
                                        <div className="mt-4 space-y-2">
                                            {form.headers.length === 0 ? (
                                                <p className="text-xs text-muted">{t('providerSettings.noHeaders')}</p>
                                            ) : null}
                                            {form.headers.map((row) => (
                                                <div
                                                    key={row.id}
                                                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2"
                                                >
                                                    <input
                                                        className="input-shell py-2 text-xs"
                                                        value={row.name}
                                                        placeholder={t('providerSettings.headerName')}
                                                        aria-label={t('providerSettings.headerName')}
                                                        spellCheck={false}
                                                        onChange={(event) =>
                                                            updateHeader(row.id, { name: event.target.value })
                                                        }
                                                    />
                                                    <input
                                                        className="input-shell py-2 text-xs"
                                                        value={row.value}
                                                        placeholder={t('providerSettings.headerValue')}
                                                        aria-label={t('providerSettings.headerValue')}
                                                        spellCheck={false}
                                                        onChange={(event) =>
                                                            updateHeader(row.id, { value: event.target.value })
                                                        }
                                                    />
                                                    <button
                                                        type="button"
                                                        className="icon-btn size-9 hover:text-danger"
                                                        onClick={() => {
                                                            setForm((current) =>
                                                                current
                                                                    ? {
                                                                          ...current,
                                                                          headers: current.headers.filter(
                                                                              (item) => item.id !== row.id,
                                                                          ),
                                                                      }
                                                                    : current,
                                                            );
                                                            setError(null);
                                                            clearTest();
                                                        }}
                                                        aria-label={t('providerSettings.removeHeader')}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                            <button
                                                type="button"
                                                className="btn-ghost mt-1 px-2.5 py-1.5 text-xs"
                                                onClick={() => {
                                                    setForm((current) =>
                                                        current
                                                            ? {
                                                                  ...current,
                                                                  headers: [
                                                                      ...current.headers,
                                                                      {
                                                                          id: crypto.randomUUID(),
                                                                          name: '',
                                                                          value: '',
                                                                      },
                                                                  ],
                                                              }
                                                            : current,
                                                    );
                                                    setError(null);
                                                    clearTest();
                                                }}
                                            >
                                                <Plus size={14} />
                                                {t('providerSettings.addHeader')}
                                            </button>
                                            <p className="field-hint">
                                                <RichMessage
                                                    message={t('providerSettings.headersHint')}
                                                    slots={{ header: <code>HTTP-Referer</code> }}
                                                />
                                            </p>
                                        </div>
                                    </details>

                                    <FormSection
                                        title={t('providerSettings.sectionState')}
                                        description={t('providerSettings.sectionStateHint')}
                                    >
                                        <div className="flex items-start gap-3">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={form.enabled}
                                                aria-labelledby={switchId}
                                                disabled={isActive}
                                                onClick={() => patchForm({ enabled: !form.enabled })}
                                                className={cn(
                                                    'relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink disabled:cursor-not-allowed disabled:opacity-50',
                                                    form.enabled
                                                        ? 'border-amber/50 bg-amber/80'
                                                        : 'border-line bg-ink-soft',
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        'inline-block size-4 rounded-full bg-parchment transition',
                                                        form.enabled ? 'translate-x-6' : 'translate-x-1',
                                                    )}
                                                />
                                            </button>
                                            <div className="min-w-0">
                                                <p id={switchId} className="text-sm font-medium text-parchment">
                                                    {t('providerSettings.enabled')}
                                                </p>
                                                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                                                    {t(
                                                        isActive
                                                            ? 'providerSettings.enabledActiveHint'
                                                            : 'providerSettings.enabledHint',
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    </FormSection>

                                    {mode === 'existing' ? (
                                        <FormSection
                                            title={t('providerSettings.sectionActions')}
                                            description={t('providerSettings.sectionActionsHint')}
                                        >
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    className="btn-ghost"
                                                    onClick={() => void duplicate()}
                                                    disabled={createBusy}
                                                >
                                                    {createBusy ? <Spinner size={15} /> : <Copy size={15} />}
                                                    {t('providerSettings.duplicate')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn-ghost hover:border-danger/50 hover:text-danger"
                                                    onClick={() => setDeleteOpen(true)}
                                                    disabled={
                                                        deleteProvider.isPending || settings.providers.length <= 1
                                                    }
                                                    title={t(
                                                        settings.providers.length <= 1
                                                            ? 'providerSettings.keepOne'
                                                            : 'providerSettings.deleteHint',
                                                    )}
                                                >
                                                    {deleteProvider.isPending ? (
                                                        <Spinner size={15} />
                                                    ) : (
                                                        <Trash2 size={15} />
                                                    )}
                                                    {t('providerSettings.delete')}
                                                </button>
                                            </div>
                                            {settings.providers.length <= 1 ? (
                                                <p className="field-hint">{t('providerSettings.keepOne')}</p>
                                            ) : null}
                                        </FormSection>
                                    ) : null}
                                </div>
                            </div>

                            {error ? (
                                <div
                                    className="max-h-24 shrink-0 overflow-y-auto border-t border-wine/40 bg-wine/10 px-4 py-2 text-sm leading-relaxed text-parchment md:px-5"
                                    role="alert"
                                >
                                    {error}
                                </div>
                            ) : null}

                            {currentResult ? (
                                <div
                                    className={cn(
                                        'flex shrink-0 items-start gap-2 border-t px-4 py-2 text-xs leading-relaxed md:px-5',
                                        currentResult.ok
                                            ? 'border-sage/40 bg-sage/10 text-parchment-dim'
                                            : 'border-wine/40 bg-wine/10 text-parchment-dim',
                                    )}
                                    role={currentResult.ok ? 'status' : 'alert'}
                                >
                                    <span
                                        className={cn(
                                            'mt-0.5 shrink-0',
                                            currentResult.ok ? 'text-sage' : 'text-danger',
                                        )}
                                    >
                                        {currentResult.ok ? <Check size={14} /> : <X size={14} />}
                                    </span>
                                    <span className="max-h-24 min-w-0 flex-1 overflow-y-auto">
                                        <span className="font-medium text-parchment">
                                            {t(
                                                currentResult.ok
                                                    ? 'providerSettings.connectionOk'
                                                    : 'providerSettings.connectionFailed',
                                            )}
                                        </span>
                                        {' — '}
                                        {currentResult.message}
                                    </span>
                                    <button
                                        type="button"
                                        className="icon-btn size-8 shrink-0"
                                        onClick={() =>
                                            setTestResults((current) => {
                                                const next = { ...current };
                                                delete next[resultKey];
                                                return next;
                                            })
                                        }
                                        aria-label={t('providerSettings.dismissResult')}
                                    >
                                        <X size={13} />
                                    </button>
                                </div>
                            ) : null}

                            <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line-soft px-4 py-3 md:px-5">
                                <div className="mr-auto flex items-center gap-2 text-xs text-muted">
                                    {mode === 'new' ? (
                                        <span>{t('providerSettings.notSavedYet')}</span>
                                    ) : dirty ? (
                                        <>
                                            <span className="size-1.5 rounded-full bg-amber" aria-hidden="true" />
                                            <span className="text-amber">{t('providerSettings.unsavedChanges')}</span>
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
                                    ) : null}
                                </div>
                                <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => void runTest(false)}
                                    disabled={testBusy || saveBusy || !form}
                                >
                                    {testBusy ? <Spinner size={15} /> : <PlugZap size={15} />}
                                    {t('providerSettings.testConnection')}
                                </button>
                                {mode === 'new' ? (
                                    <>
                                        <button type="button" className="btn-ghost" onClick={cancelCreate}>
                                            {t('common.cancel')}
                                        </button>
                                        <button type="submit" className="btn-primary" disabled={createBusy}>
                                            {createBusy ? <Spinner size={15} /> : <Plus size={15} />}
                                            {t('providerSettings.createProvider')}
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        type="submit"
                                        className="btn-primary"
                                        disabled={!dirty || updateBusy || testBusy}
                                    >
                                        {updateBusy ? <Spinner size={15} /> : <Save size={15} />}
                                        {t('providerSettings.saveChanges')}
                                    </button>
                                )}
                            </footer>
                        </form>
                    )}
                </div>
            </div>

            <ConfirmDialog
                open={pendingNav !== null}
                title={t('providerSettings.leaveTitle')}
                description={t('providerSettings.leaveBody')}
                confirmLabel={t('providerSettings.saveAndContinue')}
                alternateLabel={t('providerSettings.discardChanges')}
                cancelLabel={t('providerSettings.keepEditing')}
                onConfirm={() => void saveAndApplyPending()}
                onAlternate={discardAndApplyPending}
                onCancel={() => setPendingNav(null)}
                busy={pendingBusy}
                initialFocus="cancel"
            />

            <ConfirmDialog
                open={deleteOpen}
                title={t('providerSettings.deleteTitle', {
                    name: selectedProvider?.name || form?.name.trim() || t('providerSettings.thisProvider'),
                })}
                description={t('providerSettings.deleteBody')}
                confirmLabel={t('providerSettings.delete')}
                cancelLabel={t('providerSettings.keepProvider')}
                tone="danger"
                onConfirm={() => void removeProvider()}
                onCancel={() => setDeleteOpen(false)}
                busy={deleteProvider.isPending}
                initialFocus="cancel"
            />
        </div>
    );
}
