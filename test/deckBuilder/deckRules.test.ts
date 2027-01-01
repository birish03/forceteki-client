import { beforeEach, describe, expect, it } from 'vitest';
import { validateDeckJSON } from '@/app/_utils/checkJson';
import { libraryCardImageURL } from '@/app/_utils/deckBuilder/cardLibrary';
import { parseCardQuery } from '@/app/_utils/deckBuilder/cardQuery';
import { NoFilters, searchCards } from '@/app/_utils/deckBuilder/cardSearch';
import { createDraft, deckCards, defaultTargetFor, type IDeckDraft, pullCard } from '@/app/_utils/deckBuilder/deckDraft';
import { fromDecklist, toDecklist } from '@/app/_utils/deckBuilder/decklist';
import { deckStatusOf, uncoveredAspects } from '@/app/_utils/deckBuilder/deckRules';
import { deleteDraft, loadDrafts, readDraft, saveDraft } from '@/app/_utils/deckBuilder/draftStorage';
import { CardImageLocale } from '@/app/_utils/s3Utils';
import { testLibrary } from './testLibrary';

const library = testLibrary();
const pulling = (...cardIds: string[]): IDeckDraft => cardIds.reduce((draft, cardId) =>
    pullCard(draft, cardId, defaultTargetFor(draft, library.byId.get(cardId)!), { library, width: 800 })?.draft ?? draft, createDraft('Test deck'));

describe('Checking a deck', () => {
    it('says what the deck still needs, without counting leaders and bases as cards', () => {
        const status = deckStatusOf(pulling('hero', 'chirrut', 'event'), library);

        expect(status.count).toBe(2);
        expect(status.problems).toEqual(['Pick a second leader', 'Pick a base', 'Add 78 more cards']);
        expect(status.costCurve).toEqual([0, 0, 1, 1, 0, 0, 0, 0, 0]);
    });

    it('refuses a Heroism leader with a Villainy leader, and follows a base that changes the deck size', () => {
        const status = deckStatusOf(pulling('hero', 'villain', 'bigBase'), library);

        expect(status.minimum).toBe(90);
        expect(status.problems).toContain('A Heroism leader can\'t team up with a Villainy leader');
    });

    it('needs an aspect twice for a card that has it twice', () => {
        const double = library.byId.get('double')!;
        expect(uncoveredAspects(double, ['vigilance', 'heroism'])).toEqual(['vigilance']);
        expect(uncoveredAspects(double, ['vigilance', 'vigilance'])).toEqual([]);
    });
});

describe('Searching the cards', () => {
    const context = { provided: ['vigilance', 'heroism', 'command', 'heroism', 'vigilance'], highlighted: new Set(['event']), pulled: new Set(['chirrut']) };
    const search = (filters: Partial<typeof NoFilters>) =>
        searchCards(library, parseCardQuery(filters.text ?? '', library), { ...NoFilters, ...filters }, context).map((card) => card.id);

    it('finds a card without its accents, by its text, or by its number', () => {
        expect(search({ text: 'chirrut imwe' })).toEqual(['chirrut']);
        expect(search({ text: 'damage unit' })).toEqual(['event']);
        expect(search({ text: 'SHD_003' })).toEqual(['reprint']);
    });

    it('narrows to what the filters say', () => {
        expect(search({ types: ['unit'], inAspect: true })).toEqual(['swarm', 'chirrut', 'reprint', 'double']);
        expect(search({ types: ['unit'], hidePulled: true, costs: [2, 4] })).toEqual(['reprint']);
        expect(search({ highlighted: true })).toEqual(['event']);
        expect(search({ aspects: ['none'] })).toEqual(['reprint']);
        expect(search({ set: 'SHD' })).toEqual(['reprint']);
    });
});

describe('The library', () => {
    it('has a binder slot for every number of a set, reprints included', () => {
        const [sor, shd] = library.sets;
        expect(sor.slots.map((slot) => slot.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(sor.slots[8].card?.id).toBe('reprint');
        expect(shd.slots.map((slot) => slot.card?.id ?? null)).toEqual([null, null, 'reprint']);
    });

    it('links the standard art, a chosen art, and a leader\'s two sides', () => {
        const locale = CardImageLocale.English;
        const link = (cardId: string, options = {}) => libraryCardImageURL(library, library.byId.get(cardId)!, { locale, ...options });

        expect(link('double')).toContain('/cards/SOR/en/standard/large/007.webp');
        expect(link('double', { artId: '777' })).toBe('/card-art/v1/standard/777.webp');
        expect(link('double', { artId: 'gone' })).toContain('/007.webp');
        expect(link('hero')).toContain('/001-base.webp');
        expect(link('hero', { unitSide: true })).toContain('/001.webp');
        expect(link('reprint', { printing: { set: 'SOR', number: 9 } })).toContain('/cards/SOR/en/standard/large/009.webp');
    });
});

describe('Decklists', () => {
    it('writes a decklist the lobby\'s form accepts, and reads it back as the same deck', () => {
        const inDrawer = { key: 'set aside', cardId: 'event' };
        const draft = { ...pulling('hero', 'hero2', 'base', 'chirrut', 'reprint', 'swarm', 'swarm'), drawer: [inDrawer] };
        const decklist = toDecklist(draft, library);

        expect(decklist).toMatchObject({ leader: { id: 'SOR_001' }, secondleader: { id: 'SOR_002' }, base: { id: 'SOR_004' } });
        expect(decklist.deck).toEqual([{ id: 'SHD_003', count: 1 }, { id: 'SOR_006', count: 1 }, { id: 'SOR_010', count: 2 }]);
        expect(validateDeckJSON(JSON.stringify(decklist))).not.toBeNull();

        const { draft: read, unknown } = fromDecklist(decklist, library, 800);
        expect(unknown).toEqual([]);
        expect(deckCards(read).map((card) => card.cardId).sort()).toEqual(deckCards(draft).map((card) => card.cardId).sort());
    });

    it('reads any printing of a card, and names the cards it doesn\'t know', () => {
        const { draft, unknown } = fromDecklist({ deck: [{ id: 'SOR_9', count: 3 }, { id: 'XYZ_001', count: 1 }], sideboard: [{ id: 'SOR_006', count: 1 }, { id: 'SHD_003', count: 1 }] }, library, 800);

        expect(deckCards(draft).map((card) => card.cardId)).toEqual(['reprint']);
        // a sideboard goes in the drawer, without what is in the deck already
        expect(draft.drawer.map((card) => card.cardId)).toEqual(['chirrut']);
        expect(unknown).toEqual(['XYZ_001']);
    });
});

describe('Saved decks', () => {
    beforeEach(() => localStorage.clear());

    it('come back as they were, the last changed first, until deleted', () => {
        const older = { ...pulling('hero', 'chirrut'), updatedAt: 1 };
        const newer = { ...pulling('villain'), updatedAt: 2 };
        saveDraft(newer, library);
        saveDraft(older, library);

        expect(loadDrafts(library)).toEqual([newer, older]);
        deleteDraft(newer.id);
        expect(loadDrafts(library)).toEqual([older]);
    });

    it('lose only what can\'t be read', () => {
        // as saved before there was a drawer
        const stored = { ...pulling('chirrut', 'event'), drawer: undefined, highlighted: null, cut: [{ key: 'x', cardId: 'no such card' }] };
        const draft = readDraft(stored, library);

        expect(deckCards(draft!)).toHaveLength(2);
        expect(draft?.highlighted).toEqual([]);
        expect(draft?.cut).toEqual([]);
        expect(draft?.drawer).toEqual([]);
        expect(readDraft('nonsense', library)).toBeNull();
    });
});
