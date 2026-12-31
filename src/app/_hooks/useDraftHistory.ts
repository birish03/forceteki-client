import { useCallback, useRef, useState } from 'react';
import type { IDeckDraft } from '@/app/_utils/deckBuilder/deckDraft';

const MaxSteps = 100;

interface IHistory {
    past: IDeckDraft[];
    present: IDeckDraft;
    future: IDeckDraft[];
}

/** The draft being worked on, with undo and redo. Changes made one right after another each build on the last. */
export const useDraftHistory = (initial: () => IDeckDraft) => {
    const [history, setHistory] = useState<IHistory>(() => ({ past: [], present: initial(), future: [] }));
    const latest = useRef(history);

    const update = useCallback((next: IHistory) => {
        latest.current = next;
        setHistory(next);
    }, []);

    const change = useCallback((changeDraft: (draft: IDeckDraft) => IDeckDraft) => {
        const { past, present } = latest.current;
        const next = changeDraft(present);
        if (next !== present) {
            update({ past: [...past, present].slice(-MaxSteps), present: { ...next, updatedAt: Date.now() }, future: [] });
        }
    }, [update]);

    const undo = useCallback(() => {
        const { past, present, future } = latest.current;
        if (past.length > 0) {
            update({ past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] });
        }
    }, [update]);

    const redo = useCallback(() => {
        const { past, present, future } = latest.current;
        if (future.length > 0) {
            update({ past: [...past, present], present: future[0], future: future.slice(1) });
        }
    }, [update]);

    /** Opens another draft, with a history of its own */
    const open = useCallback((draft: IDeckDraft) => update({ past: [], present: draft, future: [] }), [update]);

    /** Changes something that isn't the player's doing, such as the deck's id, now and in all of its history */
    const adapt = useCallback((adaptDraft: (draft: IDeckDraft) => IDeckDraft) => {
        const { past, present, future } = latest.current;
        update({ past: past.map(adaptDraft), present: adaptDraft(present), future: future.map(adaptDraft) });
    }, [update]);

    /** The draft as it is now, for an event handler: a render may still be on its way */
    const getDraft = useCallback(() => latest.current.present, []);

    return { draft: history.present, getDraft, change, undo, redo, open, adapt, canUndo: history.past.length > 0, canRedo: history.future.length > 0 };
};
