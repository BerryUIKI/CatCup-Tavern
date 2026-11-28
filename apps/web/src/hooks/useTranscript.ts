import { type RefObject, useCallback, useEffect, useRef } from 'react';

/**
 * What a conversation view does with the transcript it is showing.
 *
 * A single chat and a group chat are two components with a great deal in common:
 * both scroll a transcript to its newest line as it arrives, and both stop the
 * previous chat's audio when the person switches to another. Those two
 * behaviours are identical line for line — the same dependencies, the same
 * `biome-ignore` on each — so they live here rather than twice.
 *
 * This is deliberately only behaviour. The views still own their layout, their
 * message rendering and their speaker logic, which is where they genuinely
 * differ; a shared component would have to grow a prop for each of those and
 * would end up as the union of two different things.
 */

/** A ref for the scrolling element, and a way to put it at the bottom. */
export interface TranscriptScroll<T extends HTMLElement = HTMLDivElement> {
    ref: RefObject<T | null>;
    /** `smooth` animates, which is for a reply that finished rather than one arriving. */
    scrollToBottom: (smooth?: boolean) => void;
}

export function useTranscriptScroll<T extends HTMLElement = HTMLDivElement>(): TranscriptScroll<T> {
    const ref = useRef<T>(null);
    const scrollToBottom = useCallback((smooth = false) => {
        const element = ref.current;
        if (!element) {
            return;
        }
        element.scrollTo({
            top: element.scrollHeight,
            behavior: smooth ? 'smooth' : 'auto',
        });
    }, []);
    return { ref, scrollToBottom };
}

/** What the transcript's position should follow. */
export interface FollowTranscript {
    /** Which chat is open; changing it jumps to the newest line without animating. */
    chatId: string | null;
    /** How many stored messages the view is rendering. */
    messageCount: number;
    /** The user's echo, shown before the server has stored it. */
    optimisticUser: string | null | undefined;
    /** The reply as it streams in. */
    assistantText: string;
    /** The reasoning text as it streams in. */
    reasoningText: string;
    /** Whether a reply is streaming at all. */
    streaming: boolean;
}

/**
 * Keep a transcript pinned to its newest line.
 *
 * Two effects rather than one dependency list, because the two triggers mean
 * different things: a different chat is a jump, while streamed text is a
 * follow. Merging them would scroll instantly on the first token of a reply
 * that is already being animated to the bottom.
 *
 * The dependencies are spelled out as values rather than as the objects that
 * carry them, so a parent re-render that changes nothing does not re-scroll —
 * and the ignore comments say so, because the linter cannot see that.
 */
export function useFollowTranscript(scrollToBottom: (smooth?: boolean) => void, follow: FollowTranscript): void {
    const { chatId, messageCount, optimisticUser, assistantText, reasoningText, streaming } = follow;

    // biome-ignore lint/correctness/useExhaustiveDependencies: switching chats should jump to the latest message
    useEffect(() => {
        scrollToBottom();
    }, [chatId, scrollToBottom]);

    // biome-ignore lint/correctness/useExhaustiveDependencies: streaming output intentionally re-triggers the scroll
    useEffect(() => {
        scrollToBottom();
    }, [messageCount, optimisticUser, assistantText, reasoningText, streaming, scrollToBottom]);
}

/**
 * Stop whatever is being spoken when the person moves to another chat.
 *
 * A reply continues to play after its chat is closed otherwise, and the voice
 * then belongs to a conversation nobody is looking at. `stop` is read through
 * the effect rather than listed as a dependency: it is a stable callback from
 * the speech hook, and depending on the object that carries it would re-run the
 * effect on every render and cut the audio off mid-sentence.
 */
export function useStopSpeechOnChatChange(chatId: string | null, stop: () => void): void {
    // biome-ignore lint/correctness/useExhaustiveDependencies: stop the old chat's audio on a chat switch
    useEffect(() => {
        stop();
    }, [chatId]);
}
