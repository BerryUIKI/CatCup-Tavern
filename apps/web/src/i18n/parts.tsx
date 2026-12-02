import { Fragment, type ReactNode } from 'react';

/**
 * A translated sentence with interface elements inside it.
 *
 * Some messages carry a noun that has to *look* like what it names — a folder
 * name in a proportionate font, a menu path in bold, an endpoint in code — and
 * a deck holds text, not markup. Splitting the message at the call site turns a
 * sentence into a chain of `split`/`map`/`Fragment`, which is three lines of
 * layout in the middle of a paragraph and one `key` nobody gets right.
 *
 * A slot is written as a `{name}` placeholder, exactly like a value `t()`
 * interpolates; the difference is that the value here is a node rather than a
 * string. The placeholder names must be the ones in the deck, because that is
 * what the translation translates around:
 *
 *     // "Point at a folder that holds {characters}, {chats} and {worlds}."
 *     <RichMessage
 *         message={t('import.intro')}
 *         slots={{
 *             characters: <code>characters</code>,
 *             chats: <code>chats</code>,
 *             worlds: <code>worlds</code>,
 *         }}
 *     />
 *
 * A placeholder with no slot is left as written, the same rule `interpolate`
 * follows: a visible `{name}` is a bug someone can report, and dropping it
 * quietly would read as correct prose that says the wrong thing.
 */
export function RichMessage({ message, slots }: { message: string; slots: Record<string, ReactNode> }): ReactNode {
    const names = Object.keys(slots);
    if (names.length === 0) {
        return message;
    }

    // Longest first, so `{book}` cannot match the head of `{books}`.
    const pattern = new RegExp(`\\{(${names.sort((left, right) => right.length - left.length).join('|')})\\}`, 'g');
    const nodes: ReactNode[] = [];
    let last = 0;
    let match = pattern.exec(message);
    while (match !== null) {
        if (match.index > last) {
            nodes.push(message.slice(last, match.index));
        }
        // The placeholder token is unique within one message, which is what
        // makes it a correct key.
        nodes.push(<Fragment key={match[0]}>{slots[match[1]]}</Fragment>);
        last = match.index + match[0].length;
        match = pattern.exec(message);
    }
    if (last < message.length) {
        nodes.push(message.slice(last));
    }
    return <>{nodes}</>;
}
