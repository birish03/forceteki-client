import { describe, expect, it } from 'vitest';
import {
    chooseArt, createDraft, deckCards, defaultTargetFor, type DropTarget, type IDeckDraft, placeCards, pullCard, removeCards, TidyBy, tidyTable, toggleHighlight,
} from '@/app/_utils/deckBuilder/deckDraft';
import { findPileAt, pileRect } from '@/app/_utils/deckBuilder/tableLayout';
import { testLibrary } from './testLibrary';

describe('A deck being built', () => {
    const library = testLibrary();
    const table = { library, width: 800 };

    /** A draft with these cards pulled one after another, as by clicking them */
    const pulling = (...cardIds: string[]): IDeckDraft => cardIds.reduce((draft, cardId) => {
        const result = pullCard(draft, cardId, defaultTargetFor(draft, library.byId.get(cardId)!), table);
        return result?.draft ?? draft;
    }, createDraft('Test'));
    const keyOf = (draft: IDeckDraft, cardId: string) => [...deckCards(draft), ...draft.cut, ...draft.drawer].find((card) => card.cardId === cardId)!;
    const idsOf = (cards: { cardId: string }[]) => cards.map((card) => card.cardId);
    const place = (draft: IDeckDraft, cardIds: string[], target: DropTarget) => placeCards(draft, cardIds.map((cardId) => keyOf(draft, cardId)), target, table);

    it('puts the first two leaders and the first base in their places, and further ones on the table', () => {
        const draft = pulling('hero', 'hero2', 'villain', 'base', 'bigBase');

        expect(draft.leaders.map((leader) => leader?.cardId)).toEqual(['hero', 'hero2']);
        expect(draft.base?.cardId).toBe('base');
        expect(draft.piles.map((pile) => idsOf(pile.cards))).toEqual([['villain'], ['bigBase']]);
    });

    it('lays clicked cards out side by side without covering one another', () => {
        const rects = pulling('chirrut', 'double', 'event', 'reprint', 'swarm', 'villain').piles.map((pile) => pileRect(pile, library));

        rects.forEach((a, index) => rects.slice(index + 1).forEach((b) => {
            expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
        }));
        expect(Math.max(...rects.map((rect) => rect.x + rect.width))).toBeLessThanOrEqual(table.width);
    });

    it('holds one copy of a card, or as many as the card says', () => {
        expect(pullCard(pulling('chirrut'), 'chirrut', { type: 'free' }, table)).toBeNull();
        expect(deckCards(pulling(...Array<string>(20).fill('swarm')))).toHaveLength(15);
    });

    it('takes a cut card back from the cut cards rather than adding another', () => {
        const cut = place(pulling('chirrut'), ['chirrut'], { type: 'cut' });
        expect(deckCards(cut)).toEqual([]);
        expect(idsOf(cut.cut)).toEqual(['chirrut']);

        const result = pullCard(cut, 'chirrut', { type: 'free' }, table)!;
        expect(result.key).toBe(cut.cut[0].key);
        expect(result.draft.cut).toEqual([]);
    });

    it('keeps cards in the drawer out of the deck, and swaps them back in', () => {
        const draft = place(pulling('hero', 'chirrut', 'double'), ['hero', 'chirrut'], { type: 'drawer' });
        expect(idsOf(draft.drawer)).toEqual(['hero', 'chirrut']);
        expect(draft.leaders).toEqual([null, null]);
        expect(idsOf(deckCards(draft))).toEqual(['double']);
        // tidying up leaves the drawer as it is
        expect(tidyTable(draft, TidyBy.Cost, table).drawer).toBe(draft.drawer);

        const swapped = place(place(draft, ['chirrut'], { type: 'free' }), ['double'], { type: 'drawer' });
        expect(idsOf(deckCards(swapped))).toEqual(['chirrut']);
        expect(idsOf(swapped.drawer)).toEqual(['hero', 'double']);

        // pulling the card again takes it out of the drawer, rather than adding another
        const pulledAgain = pullCard(swapped, 'hero', { type: 'leader', index: 0 }, table)!;
        expect(pulledAgain.key).toBe(draft.drawer[0].key);
        expect(idsOf(pulledAgain.draft.drawer)).toEqual(['double']);
    });

    it('drops cards into a pile where they were let go, also within their own pile', () => {
        let draft = place(pulling('chirrut', 'double', 'event', 'reprint'), ['chirrut', 'double', 'event'], { type: 'spot', x: 50, y: 50 });
        const pileId = draft.piles.find((pile) => pile.cards.length === 3)!.id;

        draft = place(draft, ['reprint'], { type: 'pile', pileId, index: 1 });
        expect(idsOf(draft.piles[0].cards)).toEqual(['chirrut', 'reprint', 'double', 'event']);

        // to the end: the place is counted with the moved card still in the pile
        draft = place(draft, ['chirrut'], { type: 'pile', pileId, index: 4 });
        expect(idsOf(draft.piles[0].cards)).toEqual(['reprint', 'double', 'event', 'chirrut']);
    });

    it('finds the top pile under the pointer, leaving out what is being dragged', () => {
        const draft = place(place(pulling('chirrut', 'double', 'event'), ['chirrut', 'double'], { type: 'spot', x: 100, y: 100 }), ['event'], { type: 'spot', x: 100, y: 100 });
        const [under, over] = draft.piles;

        expect(findPileAt(draft.piles, library, { x: 110, y: 110 }, new Set())).toEqual({ pileId: over.id, index: 1 });
        expect(findPileAt(draft.piles, library, { x: 110, y: 110 }, new Set([over.cards[0].key]))).toEqual({ pileId: under.id, index: 1 });
        expect(findPileAt(draft.piles, library, { x: 700, y: 700 }, new Set())).toBeNull();
    });

    it('swaps the leaders, and puts a replaced one back on the table', () => {
        const swapped = place(pulling('hero', 'hero2'), ['hero'], { type: 'leader', index: 1 });
        expect(swapped.leaders.map((leader) => leader?.cardId)).toEqual(['hero2', 'hero']);

        const replaced = place(pulling('hero', 'hero2', 'villain'), ['villain'], { type: 'leader', index: 0 });
        expect(replaced.leaders.map((leader) => leader?.cardId)).toEqual(['villain', 'hero2']);
        expect(replaced.piles.map((pile) => idsOf(pile.cards))).toEqual([['hero']]);
    });

    it('sorts the table into named piles without losing a card', () => {
        const draft = pulling('event', 'double', 'chirrut', 'swarm', 'swarm', 'reprint');
        const piles = (by: TidyBy) => tidyTable({ ...draft, highlighted: ['event'] }, by, table).piles.map((pile) => [pile.name, idsOf(pile.cards)]);

        expect(piles(TidyBy.Cost)).toEqual([
            ['Cost 1', ['swarm', 'swarm']], ['Cost 2', ['chirrut']], ['Cost 3', ['event']], ['Cost 4', ['reprint']], ['Cost 6', ['double']],
        ]);
        expect(piles(TidyBy.Aspect).map(([name]) => name)).toEqual(['Vigilance', 'Command', 'Aggression', 'Heroism', 'No aspect']);
        expect(piles(TidyBy.Type).map(([name]) => name)).toEqual(['Ground units', 'Space units', 'Events']);
        expect(piles(TidyBy.Highlighted)[0]).toEqual(['Highlighted', ['event']]);
    });

    it('remembers highlights and chosen art by card, wherever the card goes', () => {
        const marked = toggleHighlight(pulling('chirrut'), ['chirrut', 'double']);
        expect(marked.highlighted).toEqual(['chirrut', 'double']);
        expect(toggleHighlight(marked, ['chirrut']).highlighted).toEqual(['double']);

        const withArt = chooseArt(pulling('double'), 'double', '777');
        expect(removeCards(withArt, [keyOf(withArt, 'double').key]).arts).toEqual({ double: '777' });
        expect(chooseArt(withArt, 'double', undefined).arts).toEqual({});
    });
});
