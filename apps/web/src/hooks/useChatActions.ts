import { useCallback, useState } from 'react';

import { useAppStore } from '../store/app';

/**
 * Renaming and deleting the chat that is open.
 *
 * A single chat and a group chat do the same two things here, and the code for
 * them was identical line for line in both views. What differs is not the
 * action but what surrounds it: the two mutations return different shapes, and
 * the two views select a chat through different callbacks.
 *
 * So this hook takes both of those as arguments and keeps the rest. The shape
 * difference is absorbed by making the rename callback return
 * `{ chatId }` and nothing else — each view passes a one-line adapter, and the
 * hook never learns that one of them came wrapped in a group.
 *
 * What stays in the view, deliberately: the delete confirmation's title and
 * description (they differ by a word, and by which noun the delete destroys),
 * and the message-deletion handlers, which share the same confirmation state
 * but are not about chats at all.
 */

/** What a destructive action is waiting on. Message deletion shares this state. */
export type PendingDelete = { kind: 'message'; index: number } | { kind: 'chat' } | null;

export interface ChatActionOptions {
    /** The open chat. Every action below is a no-op without one. */
    chatId: string | null;
    /**
     * Rename the chat and report its new id.
     *
     * The return type is the whole point: `useRenameChat` resolves to the chat
     * itself while `useRenameGroupChat` resolves to `{ chat, group }`. Narrowing
     * to the id here is what lets the two views share this hook at all.
     */
    renameChat: (variables: { chatId: string; name: string }) => Promise<{ chatId: string }>;
    deleteChat: (chatId: string) => Promise<unknown>;
    /** Called with the new id once a rename succeeds, so the view can select it. */
    onRenamed: (chatId: string) => void;
    /** Whether a rename or delete is in flight, for disabling the controls. */
    busy: boolean;
}

export interface ChatActions {
    renameOpen: boolean;
    renameValue: string;
    setRenameValue: (value: string) => void;
    /** Open the rename dialog with the current chat's name filled in. */
    openRename: () => void;
    closeRename: () => void;
    /** Submit the name in the dialog. Does nothing when it is empty. */
    rename: () => void;
    /** Which destructive action is awaiting confirmation. */
    pendingDelete: PendingDelete;
    setPendingDelete: (pending: PendingDelete) => void;
    /** Delete the chat the confirmation is asking about. */
    deleteCurrentChat: () => void;
    /** The reason a control may be unavailable, for a tooltip. */
    disabledReason: string | undefined;
    /** A rename or delete is in flight. */
    busy: boolean;
}

export function useChatActions(options: ChatActionOptions): ChatActions {
    const { chatId, renameChat, deleteChat, onRenamed, busy } = options;
    const pushToast = useAppStore((state) => state.pushToast);

    const [renameOpen, setRenameOpen] = useState(false);
    const [renameValue, setRenameValue] = useState('');
    const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

    const openRename = useCallback(() => {
        if (!chatId) {
            return;
        }
        // The current name is the file's name, which is the whole point of the
        // dialog: the field starts at what the chat is called now.
        setRenameValue(chatId);
        setRenameOpen(true);
    }, [chatId]);

    const closeRename = useCallback(() => setRenameOpen(false), []);

    const rename = useCallback(() => {
        const name = renameValue.trim();
        if (!chatId || !name) {
            return;
        }
        void (async () => {
            try {
                const result = await renameChat({ chatId, name });
                setRenameOpen(false);
                // The file moved, so the id changed: the view has to follow it
                // or it would keep showing a chat that no longer exists.
                onRenamed(result.chatId);
                pushToast('Chat renamed.', 'success');
            } catch (error) {
                pushToast(error instanceof Error ? error.message : 'Could not rename the chat.', 'error');
            }
        })();
    }, [chatId, renameValue, renameChat, onRenamed, pushToast]);

    const deleteCurrentChat = useCallback(() => {
        if (!chatId) {
            return;
        }
        void (async () => {
            try {
                await deleteChat(chatId);
                setPendingDelete(null);
                pushToast('Chat deleted.', 'success');
            } catch (error) {
                // The dialog closes either way: the failure is reported in a
                // toast, and leaving it open would suggest it can be retried
                // when the chat is gone from the list the view is about to show.
                setPendingDelete(null);
                pushToast(error instanceof Error ? error.message : 'Could not delete the chat.', 'error');
            }
        })();
    }, [chatId, deleteChat, pushToast]);

    return {
        renameOpen,
        renameValue,
        setRenameValue,
        openRename,
        closeRename,
        rename,
        pendingDelete,
        setPendingDelete,
        deleteCurrentChat,
        disabledReason: !chatId ? 'Start a chat first.' : undefined,
        busy,
    };
}
