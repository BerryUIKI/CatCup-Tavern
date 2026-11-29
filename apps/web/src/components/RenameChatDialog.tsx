import { Modal } from './Modal';
import { Spinner } from './Spinner';
import { useI18n } from '../i18n/I18nProvider';

/**
 * The rename dialog, shared by a single chat and a group chat.
 *
 * It takes its `id` as a required prop rather than hard-coding one. The two
 * views used to carry their own copy, and the group's copy labelled
 * `htmlFor="chat-name"` while its input was `id="group-chat-name"` — so the
 * label pointed at nothing, clicking it did nothing, and the field had no
 * accessible name. Making the caller state the id once is what keeps the pair
 * from drifting apart again.
 *
 * Submitting is passed in, because pressing Enter and pressing Rename must be
 * the same action and the view already knows what that is.
 */
interface RenameChatDialogProps {
    open: boolean;
    /** The field's id, and what its label points at. Required: see above. */
    id: string;
    value: string;
    onChange: (value: string) => void;
    onCancel: () => void;
    onConfirm: () => void;
    /** A rename is in flight; the button shows a spinner and cannot be pressed twice. */
    pending: boolean;
}

export function RenameChatDialog({ open, id, value, onChange, onCancel, onConfirm, pending }: RenameChatDialogProps) {
    const { t } = useI18n();
    return (
        <Modal open={open} onClose={onCancel} title={t('chatActions.renameTitle')}>
            <div className="space-y-4 p-5">
                <div>
                    <label className="label-text" htmlFor={id}>
                        {t('shared.chatName')}
                    </label>
                    <input
                        id={id}
                        className="input-shell"
                        value={value}
                        onChange={(event) => onChange(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                onConfirm();
                            }
                        }}
                    />
                    <p className="mt-1 text-xs text-parchment-dim">
                        {t('shared.renameHint')}
                    </p>
                </div>
                <div className="flex justify-end gap-2">
                    <button type="button" className="btn-ghost" onClick={onCancel}>
                        {t('common.cancel')}
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={onConfirm}
                        disabled={!value.trim() || pending}
                    >
                        {pending ? <Spinner size={15} /> : null}
                        Rename
                    </button>
                </div>
            </div>
        </Modal>
    );
}
