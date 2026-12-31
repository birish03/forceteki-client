import type { IDeckCard } from '@/app/_utils/deckTypes';
import { fetchCardLibraryAsync, type ICardLibrary } from './cardLibrary';
import { createDraft, type IDeckDraft, type IDraftCard, type IPile } from './deckDraft';
import { type IPlayableDecklist, toDecklist } from './decklist';
import { deckStatusOf } from './deckRules';

/**
 * The decks being built are kept in this browser, where they open at once and without the server. `deckSync.ts` keeps them
 * the same as in the player's profile, if they have one.
 */
const DraftsKey = 'deckBuilder.drafts';
const CurrentDraftKey = 'deckBuilder.currentDraft';
const ViewKey = 'deckBuilder.view';

/** In place of the current deck's id: the deck builder opens with a new deck */
const NewDraft = 'new';

/** A deck as it is saved: the draft, with what it is played as, so that listing and playing it takes no card library */
export interface IBuilderDeck extends IDeckDraft {
    decklist: IPlayableDecklist;

    /** Whether it can be played, by the rules when it was saved */
    isReady: boolean;
}

export const readStored = (key: string): unknown => {
    try {
        return JSON.parse(localStorage.getItem(key) ?? 'null');
    } catch {
        return null;
    }
};

/** Whether it was saved: a browser may have no storage, or none left */
export const writeStored = (key: string, value: unknown): boolean => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
};

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** A stored draft with everything in place, whatever an older version or another tab left there; null if it isn't one */
export const readDraft = (value: unknown, library: ICardLibrary): IDeckDraft | null => {
    if (!isRecord(value) || typeof value.id !== 'string') {
        return null;
    }
    const seen = new Set<string>();
    const cardOf = (card: unknown): IDraftCard | null => {
        if (!isRecord(card) || typeof card.key !== 'string' || typeof card.cardId !== 'string' || seen.has(card.key) || !library.byId.has(card.cardId)) {
            return null;
        }
        seen.add(card.key);
        return { key: card.key, cardId: card.cardId };
    };
    const cardsOf = (cards: unknown): IDraftCard[] =>
        (Array.isArray(cards) ? cards : []).map(cardOf).filter((card): card is IDraftCard => card !== null);
    const leaders: unknown[] = Array.isArray(value.leaders) ? value.leaders : [];

    return {
        ...createDraft(typeof value.name === 'string' && value.name ? value.name : 'Untitled deck'),
        id: value.id,
        updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : 0,
        leaders: [cardOf(leaders[0]), cardOf(leaders[1])],
        base: cardOf(value.base),
        piles: (Array.isArray(value.piles) ? value.piles : []).filter(isRecord).map((pile): IPile => ({
            id: String(pile.id),
            name: typeof pile.name === 'string' ? pile.name : '',
            x: Number(pile.x) || 0,
            y: Number(pile.y) || 0,
            cards: cardsOf(pile.cards),
        })).filter((pile) => pile.cards.length > 0),
        cut: cardsOf(value.cut),
        drawer: cardsOf(value.drawer),
        highlighted: Array.isArray(value.highlighted) ? value.highlighted.filter((cardId) => typeof cardId === 'string') : [],
        arts: isRecord(value.arts)
            ? Object.fromEntries(Object.entries(value.arts).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
            : {},
    };
};

const readRecords = (): Record<string, unknown> => {
    const stored = readStored(DraftsKey);
    return isRecord(stored) ? stored : {};
};

/** Every saved draft, the last changed first */
export const loadDrafts = (library: ICardLibrary): IDeckDraft[] => Object.values(readRecords())
    .map((draft) => readDraft(draft, library))
    .filter((draft): draft is IDeckDraft => draft !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);

/** What lists and games read of a saved deck, checked, as it may come from another player; null if it isn't a whole one */
export const readBuilderDeck = (value: unknown): IBuilderDeck | null => {
    if (!isRecord(value) || typeof value.id !== 'string' || typeof value.name !== 'string' || typeof value.updatedAt !== 'number' || !isRecord(value.decklist)) {
        return null;
    }
    const entryOf = (entry: unknown): IDeckCard | null =>
        (isRecord(entry) && typeof entry.id === 'string' ? { id: entry.id, count: Number(entry.count) || 1 } : null);
    const { leader, secondleader, base, deck } = value.decklist;
    return {
        ...value as unknown as IDeckDraft,
        decklist: {
            metadata: { name: value.name },
            leader: entryOf(leader),
            secondleader: entryOf(secondleader),
            base: entryOf(base),
            deck: (Array.isArray(deck) ? deck : []).map(entryOf).filter((entry): entry is IDeckCard => entry !== null),
            sideboard: [],
        },
        isReady: value.isReady === true,
    };
};

/** Every saved deck for a list, the last changed first */
export const loadBuilderDecks = (): IBuilderDeck[] => Object.values(readRecords())
    .map(readBuilderDeck)
    .filter((deck): deck is IBuilderDeck => deck !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);

/** One saved deck, as it is in the storage now */
export const loadBuilderDeck = (deckId: string): IBuilderDeck | null => readBuilderDeck(readRecords()[deckId]);

/** Puts one deck beside the others, as they are now: another tab may have changed them */
export const putBuilderDeck = (deck: IBuilderDeck): boolean => writeStored(DraftsKey, { ...readRecords(), [deck.id]: deck });

const builderDeckOf = (draft: IDeckDraft, library: ICardLibrary): IBuilderDeck => ({
    ...draft,
    decklist: toDecklist(draft, library),
    isReady: deckStatusOf(draft, library).problems.length === 0,
});

/** Saves the draft being worked on */
export const saveDraft = (draft: IDeckDraft, library: ICardLibrary): boolean => putBuilderDeck(builderDeckOf(draft, library)) && setCurrentDraftId(draft.id);

export const deleteDraft = (draftId: string): void => {
    writeStored(DraftsKey, Object.fromEntries(Object.entries(readRecords()).filter(([id]) => id !== draftId)));
};

/** Decks saved before they were listed anywhere have no decklist yet: works those out, which takes the card library */
export const completeBuilderDecksAsync = async (): Promise<void> => {
    const isIncomplete = (record: unknown) => isRecord(record) && readBuilderDeck(record) === null;
    if (!Object.values(readRecords()).some(isIncomplete)) {
        return;
    }
    const library = await fetchCardLibraryAsync();
    Object.values(readRecords()).filter(isIncomplete).forEach((record) => {
        const draft = readDraft(record, library);
        if (draft) {
            putBuilderDeck(builderDeckOf(draft, library));
        }
    });
};

export const loadCurrentDraftId = (): string | null => {
    const stored = readStored(CurrentDraftKey);
    return typeof stored === 'string' ? stored : null;
};

/** The deck the deck builder opens with; null for a new one */
export const setCurrentDraftId = (draftId: string | null): boolean => writeStored(CurrentDraftKey, draftId ?? NewDraft);

/** The draft to open the deck builder with: the one last open, a new one if that was asked for, or else the last changed */
export const loadCurrentDraft = (library: ICardLibrary, newDeckName: string): IDeckDraft => {
    const currentId = loadCurrentDraftId();
    const drafts = loadDrafts(library);
    return (currentId === NewDraft ? undefined : drafts.find((candidate) => candidate.id === currentId) ?? drafts[0]) ?? createDraft(newDeckName);
};

/** How the player has the page set up: merged over the defaults, so an option added later has one */
export const loadView = <TView extends object>(defaults: TView): TView => {
    const stored = readStored(ViewKey);
    return isRecord(stored)
        ? { ...defaults, ...Object.fromEntries(Object.entries(stored).filter(([key, value]) => typeof value === typeof defaults[key as keyof TView])) }
        : defaults;
};

export const saveView = (view: object): void => {
    writeStored(ViewKey, view);
};
