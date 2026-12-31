import { randomUUID } from '@/app/_utils/randomUUID';
import { getOpenProfile, type IOpenProfile, setOpenProfile } from '@/app/_utils/profiles/openProfile';
import {
    closeProfileAsync, deleteUploadedDeckAsync, fetchDeckAsync, fetchDeckListAsync, type IDeckSummary, type IProfileDecks, ProfileError, uploadDeckAsync,
} from '@/app/_utils/profiles/profileApi';
import {
    completeBuilderDecksAsync, deleteDraft, type IBuilderDeck, isRecord, loadCurrentDraftId, loadBuilderDeck, loadBuilderDecks, putBuilderDeck, readBuilderDeck, readStored,
    setCurrentDraftId, writeStored,
} from './draftStorage';

/**
 * Keeps this browser's decks the same as those in the player's profile, so that they can go on with a deck on any device.
 *
 * The server numbers each deck's versions, and this browser remembers which version its copy came from. A copy that hasn't
 * been touched since is replaced by a newer version; one that has is uploaded, unless there is a newer version too. Then
 * both are kept, the one from here as a deck of its own: nothing a player did is ever overwritten.
 */
const SyncKey = 'deckBuilder.synced';

/** The version of a deck that this browser has, and what tells whether it was changed here since */
interface ISyncedDeck {
    version: number;
    updatedAt: number;

    /** The change last sent to the server, whose answer may have been missed */
    sentUpdatedAt?: number;
}

interface ISyncState {
    profileId: string;
    decks: Record<string, ISyncedDeck>;

    /** Decks deleted here that the server hasn't been told about, with the version that was deleted */
    deleted: Record<string, number>;
}

/** What happened to a deck in the storage that something showing it has to follow */
export type DeckChange =

    /** The deck now is what another device made of it */
    { type: 'replaced'; deckId: string; previousUpdatedAt: number | null } |

    /** It was changed on two devices: what was here goes on as a deck of its own, and the other's has its place */
    { type: 'moved'; deckId: string; newId: string; newName: string } |

    /** A pass is done */
    { type: 'synced' };

export interface ISyncResult {

    /** The names of decks that were changed on two devices, of which both are kept now */
    keptBoth: string[];

    /** What the friends have built */
    friends: IProfileDecks[];
}

const listeners = new Set<(change: DeckChange) => void>();

export const onDeckChange = (listener: (change: DeckChange) => void): (() => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
const announce = (change: DeckChange) => listeners.forEach((listener) => listener(change));

const readState = (profileId: string): ISyncState => {
    const stored = readStored(SyncKey);
    return isRecord(stored) && stored.profileId === profileId && isRecord(stored.decks) && isRecord(stored.deleted)
        ? stored as unknown as ISyncState
        : { profileId, decks: {}, deleted: {} };
};
const changeState = (profileId: string, change: (state: ISyncState) => void) => {
    const state = readState(profileId);
    change(state);
    writeStored(SyncKey, state);
};

const setSynced = (profile: IOpenProfile, deckId: string, synced: ISyncedDeck) => changeState(profile.id, (state) => {
    state.decks[deckId] = synced;
});

/** One pass at a time, in every tab of this browser */
let lastPass: Promise<unknown> = Promise.resolve();
const inTurnAsync = <TResult>(work: () => Promise<TResult>): Promise<TResult> => {
    const locked = () => (navigator.locks ? navigator.locks.request(SyncKey, work) as Promise<TResult> : work());
    const pass = lastPass.then(locked, locked);
    lastPass = pass.catch(() => undefined);
    return pass;
};

const isChangedHere = (deck: IBuilderDeck, synced: ISyncedDeck | undefined) => synced?.updatedAt !== deck.updatedAt;

const uploadAsync = async (profile: IOpenProfile, deck: IBuilderDeck, baseVersion: number, keepalive = false) => {
    changeState(profile.id, (state) => {
        state.decks[deck.id] = { ...(state.decks[deck.id] ?? { version: 0, updatedAt: -1 }), sentUpdatedAt: deck.updatedAt };
    });
    const version = await uploadDeckAsync(profile.token, deck, baseVersion, keepalive);
    changeState(profile.id, (state) => {
        if (deck.id in state.deleted) {
            // deleted here while it was on its way
            state.deleted[deck.id] = version;
        } else {
            state.decks[deck.id] = { version, updatedAt: deck.updatedAt };
        }
    });
};

/** Puts the server's version of a deck in this browser. A copy changed here goes on as a deck of its own, which is returned. */
const downloadAsync = async (profile: IOpenProfile, deckId: string): Promise<IBuilderDeck | null> => {
    const { deck, version } = await fetchDeckAsync(profile.token, profile.id, deckId);
    const downloaded = readBuilderDeck(deck);
    if (!downloaded || downloaded.id !== deckId) {
        return null;
    }

    // from here to the end nothing waits, so whoever is working on the deck can't change it in between
    const here = loadBuilderDeck(deckId);
    let kept: IBuilderDeck | null = null;
    if (here && here.updatedAt !== downloaded.updatedAt && isChangedHere(here, readState(profile.id).decks[deckId])) {
        const newId = randomUUID();
        const changed = new Date(here.updatedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        const newName = `${here.name.slice(0, 34)} (changed ${changed})`.slice(0, 60);
        kept = { ...here, id: newId, name: newName, decklist: { ...here.decklist, metadata: { name: newName } } };
        if (!putBuilderDeck(kept)) {
            throw new Error('No room in this browser to keep both decks');
        }
        if (loadCurrentDraftId() === deckId) {
            setCurrentDraftId(newId);
        }
        announce({ type: 'moved', deckId, newId, newName });
    }
    if (!putBuilderDeck(downloaded)) {
        throw new Error('No room in this browser for the deck');
    }
    setSynced(profile, deckId, { version, updatedAt: downloaded.updatedAt });
    if (!kept) {
        announce({ type: 'replaced', deckId, previousUpdatedAt: here?.updatedAt ?? null });
    }
    return kept;
};

const syncOnceAsync = async (profile: IOpenProfile): Promise<ISyncResult> => {
    await completeBuilderDecksAsync();
    const { ownId, profiles } = await fetchDeckListAsync(profile.token);
    const onServer = new Map<string, IDeckSummary>(profiles.find(({ id }) => id === ownId)?.decks.map((deck) => [deck.id, deck]));
    const keptBoth: string[] = [];

    // a deck the server refuses doesn't hold up the others
    let refusal: ProfileError | null = null;
    const attemptAsync = async (work: () => Promise<void>) => {
        try {
            await work();
        } catch (error) {
            if (!(error instanceof ProfileError) || error.status === 401) {
                throw error;
            }
            refusal ??= error;
        }
    };

    for (const [deckId, version] of Object.entries(readState(profile.id).deleted)) {
        if (onServer.get(deckId)?.version === version) {
            await deleteUploadedDeckAsync(profile.token, deckId, version);
            onServer.delete(deckId);
        }
        // one that was changed elsewhere since comes back instead
        changeState(profile.id, (state) => {
            delete state.deleted[deckId];
        });
    }

    for (const { id } of loadBuilderDecks()) {
        // as it is by now: the player may be working on it
        const deck = loadBuilderDeck(id);
        if (!deck) {
            continue;
        }
        const saved = onServer.get(id);
        let synced: ISyncedDeck | undefined = readState(profile.id).decks[deck.id];
        if (saved && synced && saved.version !== synced.version && saved.updatedAt === synced.sentUpdatedAt) {
            // what the server has came from here, though the page was gone before its answer
            synced = { version: saved.version, updatedAt: saved.updatedAt };
            setSynced(profile, deck.id, synced);
        }
        if (!saved && synced && !isChangedHere(deck, synced)) {
            // deleted on another device
            deleteDraft(deck.id);
        } else if (!saved) {
            await attemptAsync(() => uploadAsync(profile, deck, 0));
        } else if (saved.version === synced?.version) {
            if (isChangedHere(deck, synced)) {
                await attemptAsync(() => uploadAsync(profile, deck, saved.version));
            }
        } else {
            await attemptAsync(async () => {
                const kept = await downloadAsync(profile, deck.id);
                if (kept) {
                    keptBoth.push(deck.name);
                    await uploadAsync(profile, kept, 0);
                }
            });
        }
        onServer.delete(deck.id);
    }
    for (const deckId of onServer.keys()) {
        await attemptAsync(async () => void await downloadAsync(profile, deckId));
    }

    // versions of decks that are gone
    const left = new Set(loadBuilderDecks().map((deck) => deck.id));
    changeState(profile.id, (state) => {
        state.decks = Object.fromEntries(Object.entries(state.decks).filter(([deckId]) => left.has(deckId)));
    });
    if (refusal) {
        throw refusal;
    }
    return { keptBoth, friends: profiles.filter(({ id }) => id !== ownId) };
};

/** Brings this browser's decks and the profile's together. Null without a profile. Throws when the server can't be reached. */
export const syncDecksAsync = (): Promise<ISyncResult | null> => inTurnAsync(async () => {
    const profile = getOpenProfile();
    if (!profile) {
        return null;
    }
    try {
        return await syncOnceAsync(profile).catch(async (error) => {
            if (error instanceof ProfileError && error.status === 409) {
                // another device saved something while this was going on
                return await syncOnceAsync(profile);
            }
            throw error;
        });
    } finally {
        announce({ type: 'synced' });
    }
});

/** Whether a deck here isn't in the open profile as it is */
export const hasChangesToUpload = (deckId: string): boolean => {
    const profile = getOpenProfile();
    const deck = loadBuilderDeck(deckId);
    return profile !== null && deck !== null && isChangedHere(deck, readState(profile.id).decks[deckId]);
};

/** Uploads one deck after a change to it, without looking at the others. The result is that of a whole pass, if it took one. */
export const uploadChangesAsync = async (deckId: string, isLeaving = false): Promise<ISyncResult | null> => {
    const uploadIfChangedAsync = async () => {
        const profile = getOpenProfile();
        const deck = loadBuilderDeck(deckId);
        const synced = profile && readState(profile.id).decks[deckId];
        if (profile && deck && isChangedHere(deck, synced ?? undefined)) {
            await uploadAsync(profile, deck, synced?.version ?? 0, isLeaving);
        }
        return null;
    };
    try {
        // a page that is about to go can't wait its turn
        return isLeaving ? await uploadIfChangedAsync() : await inTurnAsync(uploadIfChangedAsync);
    } catch (error) {
        if (error instanceof ProfileError && error.status === 409) {
            return await syncDecksAsync();
        }
        throw error;
    }
};

/** Deletes a deck here, and in the profile with the next pass */
export const deleteDeck = (deckId: string): void => {
    const profile = getOpenProfile();
    if (profile) {
        changeState(profile.id, (state) => {
            if (state.decks[deckId]) {
                state.deleted[deckId] = state.decks[deckId].version;
                delete state.decks[deckId];
            }
        });
    }
    deleteDraft(deckId);
};

/** Shows a profile's decks in this browser from now on. Decks that were here already go into it. */
export const openProfileAsync = async (profile: IOpenProfile): Promise<ISyncResult | null> => {
    const stored = readStored(SyncKey);
    if (isRecord(stored) && typeof stored.profileId === 'string' && stored.profileId !== profile.id) {
        // what is left of another profile that was open here stays in that one
        const { decks } = readState(stored.profileId);
        loadBuilderDecks().filter((deck) => decks[deck.id] && !isChangedHere(deck, decks[deck.id])).forEach((deck) => deleteDraft(deck.id));
    }
    writeStored(SyncKey, readState(profile.id));
    setOpenProfile(profile);
    return await syncDecksAsync().catch((error) => {
        // the next pass brings the decks over
        console.error('Could not sync the decks yet', error);
        return null;
    });
};

/** Closes the profile in this browser, and takes its decks out of it: they are safe in the profile. Throws if they aren't yet. */
export const closeOpenProfileAsync = async (): Promise<void> => {
    await syncDecksAsync().catch((error) => {
        // a deck the server refuses stays in this browser
        if (!(error instanceof ProfileError)) {
            throw error;
        }
    });
    const profile = getOpenProfile();
    if (profile) {
        await closeProfileAsync(profile.token);
        const { decks } = readState(profile.id);
        loadBuilderDecks().filter((deck) => decks[deck.id] && !isChangedHere(deck, decks[deck.id])).forEach((deck) => deleteDraft(deck.id));
        writeStored(SyncKey, null);
        setOpenProfile(null);
        announce({ type: 'synced' });
    }
};

/** A copy of a friend's deck, saved among the player's own */
export const copyFriendsDeckAsync = async (friend: { id: string; name: string }, deckId: string): Promise<IBuilderDeck> => {
    const profile = getOpenProfile();
    if (!profile) {
        throw new Error('Open your profile to copy a friend\'s deck');
    }
    const deck = readBuilderDeck((await fetchDeckAsync(profile.token, friend.id, deckId)).deck);
    if (!deck) {
        throw new Error('That deck can\'t be read');
    }
    const name = `${deck.name.slice(0, 34)} (from ${friend.name})`;
    const copy: IBuilderDeck = { ...deck, id: randomUUID(), name, updatedAt: Date.now(), decklist: { ...deck.decklist, metadata: { name } } };
    if (!putBuilderDeck(copy)) {
        throw new Error('This browser has no room for another deck');
    }
    return copy;
};
