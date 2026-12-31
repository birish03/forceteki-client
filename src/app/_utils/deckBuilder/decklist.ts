import type { IDeckCard } from '@/app/_utils/deckTypes';
import { type ICardLibrary, printingCode } from './cardLibrary';
import { createDraft, createDraftCard, deckCards, type IDeckDraft, type IDraftCard, mainDeckCards, placeCards, TidyBy, tidyTable } from './deckDraft';

/** What the deck builder reads of a decklist: SWUDB's JSON, which the other deck sites export too */
export interface IDecklist {
    metadata?: { name?: string };
    leader?: IDeckCard | null;
    secondleader?: IDeckCard | null;

    /** How some sites write `secondleader` */
    secondLeader?: IDeckCard | null;
    base?: IDeckCard | null;
    deck?: IDeckCard[];
    sideboard?: IDeckCard[];
}

/** A decklist as the deck builder writes it. A leader or base that hasn't been picked yet is null. */
export interface IPlayableDecklist {
    metadata: { name: string };
    leader: IDeckCard | null;
    secondleader: IDeckCard | null;
    base: IDeckCard | null;
    deck: IDeckCard[];
    sideboard: IDeckCard[];
}

/** The deck as SWUDB's JSON, which the lobby and the deck sites take. The cut cards and the drawer are left out. */
export const toDecklist = (draft: IDeckDraft, library: ICardLibrary): IPlayableDecklist => {
    const entryOf = (card: IDraftCard | null) => {
        const libraryCard = card && library.byId.get(card.cardId);
        return libraryCard ? { id: printingCode(libraryCard.setId), count: 1 } : null;
    };
    const counts = new Map<string, number>();
    for (const card of mainDeckCards(draft, library)) {
        const code = printingCode(card.setId);
        counts.set(code, (counts.get(code) ?? 0) + 1);
    }
    return {
        metadata: { name: draft.name },
        leader: entryOf(draft.leaders[0]),
        secondleader: entryOf(draft.leaders[1]),
        base: entryOf(draft.base),
        deck: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([id, count]) => ({ id, count })),
        sideboard: [],
    };
};

/** A new draft from a decklist, its cards sorted by cost and its sideboard in the drawer, and the cards in it the server doesn't know */
export const fromDecklist = (decklist: IDecklist, library: ICardLibrary, tableWidth: number): { draft: IDeckDraft; unknown: string[] } => {
    const table = { library, width: tableWidth };
    const unknown: string[] = [];
    const draftCardsOf = (entries: (IDeckCard | null | undefined)[]): IDraftCard[] => entries.flatMap((entry) => {
        if (typeof entry?.id !== 'string') {
            return [];
        }
        const [set, number] = entry.id.split('_');
        const card = library.byPrinting.get(printingCode({ set, number: Number(number) }));
        if (!card) {
            unknown.push(entry.id);
            return [];
        }
        const copies = Math.min(Math.max(1, Math.floor(Number(entry.count)) || 1), card.maxCopies ?? library.maxCardCopies);
        return Array.from({ length: copies }, () => createDraftCard(card.id));
    });

    let draft = createDraft(String(decklist.metadata?.name || 'Imported deck').slice(0, 60));
    draftCardsOf([decklist.leader, decklist.secondleader ?? decklist.secondLeader]).slice(0, 2).forEach((leader, index) => {
        draft = placeCards(draft, [leader], { type: 'leader', index: index as 0 | 1 }, table);
    });
    const [base] = draftCardsOf([decklist.base]);
    if (base) {
        draft = placeCards(draft, [base], { type: 'base' }, table);
    }
    // a list may name a card twice, and a card in both the deck and the sideboard is still one card
    const listOf = (list: unknown): IDeckCard[] =>
        [...new Map((Array.isArray(list) ? list as IDeckCard[] : []).filter(Boolean).map((entry) => [entry.id, entry])).values()];
    const cards = draftCardsOf(listOf(decklist.deck));
    if (cards.length > 0) {
        draft = placeCards(draft, cards, { type: 'spot', x: 0, y: 0 }, table);
    }
    const inDeck = new Set(deckCards(draft).map((card) => card.cardId));
    draft.drawer = draftCardsOf(listOf(decklist.sideboard)).filter((card) => !inDeck.has(card.cardId));
    return { draft: tidyTable(draft, TidyBy.Cost, table), unknown };
};
