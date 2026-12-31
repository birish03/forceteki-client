import type { ICardLibrary } from './cardLibrary';
import { createDraft, type IDeckDraft, type IDraftCard, type IPile } from './deckDraft';

/** The decks being built are kept in this browser: a self-hosted server has no accounts to keep them in */
const DraftsKey = 'deckBuilder.drafts';
const CurrentDraftKey = 'deckBuilder.currentDraft';
const ViewKey = 'deckBuilder.view';
const DeckToPlayKey = 'deckBuilder.deckToPlay';

const read = (storage: () => Storage, key: string): unknown => {
    try {
        return JSON.parse(storage().getItem(key) ?? 'null');
    } catch {
        return null;
    }
};

/** Whether it was saved: a browser may have no storage, or none left */
const write = (storage: () => Storage, key: string, value: unknown): boolean => {
    try {
        storage().setItem(key, JSON.stringify(value));
        return true;
    } catch {
        return false;
    }
};

const local = () => localStorage;
const session = () => sessionStorage;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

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

/** Every saved draft, the last changed first */
export const loadDrafts = (library: ICardLibrary): IDeckDraft[] => {
    const stored = read(local, DraftsKey);
    return (isRecord(stored) ? Object.values(stored) : [])
        .map((draft) => readDraft(draft, library))
        .filter((draft): draft is IDeckDraft => draft !== null)
        .sort((a, b) => b.updatedAt - a.updatedAt);
};

/** Saves one draft beside the others, as they are now: another tab may have changed them */
export const saveDraft = (draft: IDeckDraft): boolean => {
    const stored = read(local, DraftsKey);
    return write(local, DraftsKey, { ...(isRecord(stored) ? stored : {}), [draft.id]: draft }) && write(local, CurrentDraftKey, draft.id);
};

export const deleteDraft = (draftId: string): void => {
    const stored = read(local, DraftsKey);
    if (isRecord(stored)) {
        write(local, DraftsKey, Object.fromEntries(Object.entries(stored).filter(([id]) => id !== draftId)));
    }
};

export const loadCurrentDraftId = (): string | null => {
    const stored = read(local, CurrentDraftKey);
    return typeof stored === 'string' ? stored : null;
};

/** How the player has the page set up: merged over the defaults, so an option added later has one */
export const loadView = <TView extends object>(defaults: TView): TView => {
    const stored = read(local, ViewKey);
    return isRecord(stored)
        ? { ...defaults, ...Object.fromEntries(Object.entries(stored).filter(([key, value]) => typeof value === typeof defaults[key as keyof TView])) }
        : defaults;
};

export const saveView = (view: object): void => {
    write(local, ViewKey, view);
};

/** Hands a deck to the home page's create-game form, in this tab only */
export const setDeckToPlay = (decklist: string): boolean => write(session, DeckToPlayKey, decklist);

export const getDeckToPlay = (): string | null => {
    const stored = read(session, DeckToPlayKey);
    return typeof stored === 'string' ? stored : null;
};

export const clearDeckToPlay = (): void => {
    try {
        sessionStorage.removeItem(DeckToPlayKey);
    } catch {
        // no storage, so there is nothing to clear
    }
};
