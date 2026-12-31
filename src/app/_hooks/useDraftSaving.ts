import { useCallback, useEffect, useRef, useState } from 'react';
import type { useDraftHistory } from '@/app/_hooks/useDraftHistory';
import { useOpenProfile } from '@/app/_hooks/useOpenProfile';
import type { ICardLibrary } from '@/app/_utils/deckBuilder/cardLibrary';
import { hasChangesToUpload, type ISyncResult, onDeckChange, syncDecksAsync, uploadChangesAsync } from '@/app/_utils/deckBuilder/deckSync';
import { loadBuilderDeck, readDraft, saveDraft } from '@/app/_utils/deckBuilder/draftStorage';
import { ProfileError } from '@/app/_utils/profiles/profileApi';

/** Where the player's changes are by now */
export enum SaveState {

    /** Only in this browser: no profile is open */
    InBrowser,

    /** On their way to the profile */
    Saving,

    /** In the profile, for any device */
    Saved,

    /** In this browser, until the server can be reached */
    Waiting,
}

/** How long after the last change a deck is uploaded */
const UploadDelayMs = 1500;

export const describeKeptBoth = (names: string[]): string =>
    `${names.join(', ')} ${names.length === 1 ? 'was' : 'were'} also changed on another device. Both versions are kept, each as a deck of its own.`;

/**
 * Saves the draft being worked on: in this browser at once, and in the player's profile a moment later. It also follows
 * what happens to the deck elsewhere, in another tab or on another device.
 */
export const useDraftSaving = (library: ICardLibrary, history: ReturnType<typeof useDraftHistory>, onMessage: (message: string) => void): SaveState => {
    const { draft, getDraft, open, adapt, canUndo, canRedo } = history;
    const profile = useOpenProfile();
    const [state, setState] = useState(SaveState.Saved);

    /** Decks with changes that haven't been uploaded: more than one when the player goes from deck to deck */
    const pending = useRef(new Set<string>());
    const timer = useRef<number>();

    const run = useCallback(async (work: () => Promise<(ISyncResult | null)[]>) => {
        setState(SaveState.Saving);
        try {
            const keptBoth = (await work()).flatMap((result) => result?.keptBoth ?? []);
            if (keptBoth.length > 0) {
                onMessage(describeKeptBoth(keptBoth));
            }
            setState(pending.current.size > 0 ? SaveState.Saving : SaveState.Saved);
        } catch (error) {
            console.error('Could not save to the profile yet', error);
            setState(SaveState.Waiting);
            if (error instanceof ProfileError && error.status < 500) {
                // the server answered, and waiting won't change what it said
                onMessage(error.message);
            }
        }
    }, [onMessage]);

    const upload = useCallback((isLeaving = false) => {
        window.clearTimeout(timer.current);
        const deckIds = [...pending.current];
        pending.current.clear();
        if (deckIds.length > 0) {
            void run(() => Promise.all(deckIds.map((deckId) => uploadChangesAsync(deckId, isLeaving))));
        }
    }, [run]);

    const isUntouched = !canUndo && !canRedo;
    const lastSeen = useRef(draft);
    useEffect(() => {
        // a deck that was only opened is as it was saved, and an empty new one isn't worth saving
        const isChanged = !isUntouched && lastSeen.current !== draft;
        lastSeen.current = draft;
        if (isChanged && !saveDraft(draft, library)) {
            onMessage('This browser isn\'t keeping your changes: its storage is full or turned off.');
        } else if (profile && hasChangesToUpload(draft.id)) {
            pending.current.add(draft.id);
            setState(SaveState.Saving);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(upload, UploadDelayMs);
        }
    }, [draft, isUntouched, library, profile, upload, onMessage]);

    useEffect(() => {
        if (!profile) {
            return;
        }
        const sync = () => void run(async () => [await syncDecksAsync()]);
        sync();

        const onVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                upload(true);
            } else {
                sync();
            }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.addEventListener('online', sync);
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            window.removeEventListener('online', sync);
            upload();
        };
    }, [profile, run, upload]);

    // the same deck, changed in another tab or by another device
    useEffect(() => {
        const showSaved = (message?: string) => {
            const saved = readDraft(loadBuilderDeck(getDraft().id), library);
            if (saved && saved.updatedAt !== getDraft().updatedAt) {
                open(saved);
                if (message) {
                    onMessage(message);
                }
            }
        };
        const onVisibilityChange = () => document.visibilityState === 'visible' && showSaved();
        document.addEventListener('visibilitychange', onVisibilityChange);
        const stopWatching = onDeckChange((change) => {
            const current = getDraft();
            if (change.type === 'synced' || change.deckId !== current.id) {
                return;
            }
            if (change.type === 'moved') {
                adapt((moved) => ({ ...moved, id: change.newId, name: change.newName }));
            } else if (change.previousUpdatedAt === current.updatedAt) {
                showSaved('This is the deck as you left it on your other device.');
            }
        });
        return () => {
            document.removeEventListener('visibilitychange', onVisibilityChange);
            stopWatching();
        };
    }, [library, getDraft, open, adapt, onMessage]);

    return profile ? state : SaveState.InBrowser;
};
