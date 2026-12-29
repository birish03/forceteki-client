import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DraftTable from '@/app/_components/Limited/DraftTable';
import LimitedDeckBuilder from '@/app/_components/Limited/LimitedDeckBuilder';
import LimitedPlay from '@/app/_components/Limited/LimitedPlay';
import SealedOpening from '@/app/_components/Limited/SealedOpening';
import { BotDifficulty } from '@/app/_constants/constants';
import { theme } from '@/app/_theme/theme';
import { parseInputAsDeckData } from '@/app/_utils/checkJson';
import {
    aspectPenalty,
    deckProblem,
    DraftStage,
    EmptyDeck,
    ILimitedCard,
    ILimitedDeckChoice,
    ILimitedEvent,
    LimitedCardType,
    LimitedKind,
    LimitedRarity,
    loadStoredDeck,
    storeDeck,
    toDecklistJson,
} from '@/app/_utils/limited';

vi.mock('@/app/_contexts/CardImageLocale.context', () => ({ useCardImageLocale: () => 'en' }));

let nextNumber = 1;
const card = (title: string, changes: Partial<ILimitedCard> = {}): ILimitedCard => ({
    id: `HMW_${String(nextNumber++).padStart(3, '0')}`,
    title,
    type: LimitedCardType.Unit,
    aspects: [],
    cost: 2,
    text: '',
    rarity: LimitedRarity.Common,
    ...changes,
});

const osha = card('Osha', { type: LimitedCardType.Leader, aspects: ['cunning', 'heroism'] });
const maul = card('Maul', { type: LimitedCardType.Leader, aspects: ['aggression', 'villainy'] });
const shadowlands = card('Shadowlands', { type: LimitedCardType.Base, aspects: ['aggression'] });
const teebo = card('Teebo', { aspects: ['aggression', 'heroism'], cost: 1 });
const archers = card('Ewok Archers', { aspects: ['heroism'], cost: 3 });
const bossNass = card('Boss Nass', { aspects: ['heroism', 'vigilance'], cost: 4 });

const opponents = [1, 2, 3, 4, 5, 6, 7].map((seat) => ({ seat, name: `Droid ${seat}`, leaders: [], played: seat === 2 }));
const sealedEvent: ILimitedEvent = {
    id: 'event-1',
    kind: LimitedKind.Sealed,
    set: 'HMW',
    setName: 'Homeworlds',
    boosters: [1, 2].map((pack) => ({ leader: osha, base: shadowlands, cards: [card(`Common of pack ${pack}`), card(`Rare of pack ${pack}`)], foilIndex: 0 })),
    pool: { leaders: [osha, maul], bases: [shadowlands], cards: [teebo, archers, archers, bossNass] },
    canBuild: true,
    opponents,
};

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);
const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('Sealed and Draft', () => {
    beforeEach(() => localStorage.clear());

    it('open boosters one at a time, up to the deck', () => {
        const onDone = vi.fn();
        withTheme(<SealedOpening event={sealedEvent} onDone={onDone} />);

        expect(button('Rare of pack 1')).toBeTruthy();
        fireEvent.click(button('Open next pack'));
        expect(button('Rare of pack 2')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Rare of pack 1' })).toBeNull();
        expect(onDone).not.toHaveBeenCalled();
        fireEvent.click(button('Build my deck'));
        expect(onDone).toHaveBeenCalledOnce();
    });

    it('move cards between the pool and the deck, a copy at a time', () => {
        let latest: ILimitedDeckChoice = EmptyDeck;
        const Builder = () => {
            const [deck, setDeck] = useState<ILimitedDeckChoice>(EmptyDeck);
            latest = deck;
            return <LimitedDeckBuilder event={sealedEvent} deck={deck} isBusy={false} onChange={setDeck} onSuggest={() => {}} />;
        };
        withTheme(<Builder />);
        const pool = within(screen.getByTestId('limited-pool'));

        fireEvent.click(button('Lead with Osha'));
        fireEvent.click(button('Use base Shadowlands'));
        fireEvent.click(pool.getByRole('button', { name: 'Add Ewok Archers' }));
        expect(pool.getByRole('button', { name: 'Add Ewok Archers' })).toBeTruthy();
        fireEvent.click(pool.getByRole('button', { name: 'Add Ewok Archers' }));
        expect(pool.queryByRole('button', { name: 'Add Ewok Archers' })).toBeNull();
        fireEvent.click(button('Take out Ewok Archers'));

        expect(latest).toEqual({ leader: osha.id, base: shadowlands.id, cards: [archers.id] });
        expect(screen.getByTestId('limited-deck-count').textContent).toBe('Your deck: 1 of 30');

        // Boss Nass lacks an aspect, so it is not shown among the cards in the deck's aspects
        fireEvent.click(button('In my aspects'));
        expect(pool.queryByRole('button', { name: 'Add Boss Nass' })).toBeNull();
        expect(pool.getByRole('button', { name: 'Add Teebo' })).toBeTruthy();
    });

    it('charge 2 for each aspect the leader and base lack', () => {
        expect(aspectPenalty(teebo, ['cunning', 'heroism', 'aggression'])).toBe(0);
        expect(aspectPenalty(bossNass, ['cunning', 'heroism', 'aggression'])).toBe(2);
        expect(aspectPenalty(card('Twice', { aspects: ['command', 'command'] }), ['command'])).toBe(2);
    });

    it('take a card once it is chosen, and pass the rest to the right neighbour', () => {
        const onPick = vi.fn();
        const event: ILimitedEvent = {
            ...sealedEvent,
            kind: LimitedKind.Draft,
            canBuild: false,
            draft: { stage: DraftStage.Cards, round: 2, pickNumber: 20, picksThisRound: 2, passesLeft: false, pack: [teebo, bossNass] },
        };
        withTheme(<DraftTable event={event} isPicking={false} onPick={onPick} />);

        expect(screen.getByText('Pack 2 of 3: pick 3')).toBeTruthy();
        expect(screen.getByText('The rest go to Droid 7.')).toBeTruthy();
        fireEvent.click(button('Choose Boss Nass'));
        expect(onPick).not.toHaveBeenCalled();
        fireEvent.click(button('Take Boss Nass'));
        expect(onPick.mock.calls).toEqual([[bossNass.id]]);
    });

    it('play a bot of the difficulty chosen, or a friend, once the deck is complete', () => {
        const onPlay = vi.fn();
        const complete = { leader: osha.id, base: shadowlands.id, cards: Array(30).fill(archers.id) };
        const { rerender } = withTheme(<LimitedPlay event={sealedEvent} deck={{ ...complete, cards: complete.cards.slice(1) }} isBusy={false} onPlay={onPlay} />);
        expect(screen.getByTestId('limited-problem').textContent).toBe('Add 1 more card.');
        expect((button('Play Droid 3') as HTMLButtonElement).disabled).toBe(true);

        rerender(<ThemeProvider theme={theme}><LimitedPlay event={sealedEvent} deck={complete} isBusy={false} onPlay={onPlay} /></ThemeProvider>);
        fireEvent.click(button('Play Droid 3'));
        fireEvent.click(button('Easy'));
        fireEvent.click(button('Play again: Droid 2'));
        fireEvent.click(button('Play a friend'));
        expect(onPlay.mock.calls).toEqual([[{ seat: 3, difficulty: BotDifficulty.Hard }], [{ seat: 2, difficulty: BotDifficulty.Easy }], []]);
    });

    it('say what a deck still needs', () => {
        expect(deckProblem(EmptyDeck)).toBe('Choose a leader.');
        expect(deckProblem({ ...EmptyDeck, leader: osha.id })).toBe('Choose a base.');
        expect(deckProblem({ leader: osha.id, base: shadowlands.id, cards: Array(28).fill(teebo.id) })).toBe('Add 2 more cards.');
        expect(deckProblem({ leader: osha.id, base: shadowlands.id, cards: Array(31).fill(teebo.id) })).toBeNull();
    });

    it('copy a deck as SWUDB\'s JSON, with the rest of the pool in its sideboard', () => {
        const copied = toDecklistJson(sealedEvent, { leader: osha.id, base: shadowlands.id, cards: [archers.id, teebo.id] });
        expect(parseInputAsDeckData(copied).type).toBe('json');
        const decklist = JSON.parse(copied);
        expect(decklist).toEqual({
            metadata: { name: 'Homeworlds Sealed', author: 'Limited' },
            leader: { id: osha.id, count: 1 },
            base: { id: shadowlands.id, count: 1 },
            deck: [{ id: archers.id, count: 1 }, { id: teebo.id, count: 1 }],
            sideboard: [{ id: archers.id, count: 1 }, { id: bossNass.id, count: 1 }],
        });
    });

    it('keep the deck being built in the browser, for its own event only', () => {
        const deck = { leader: osha.id, base: null, cards: [teebo.id] };
        storeDeck('event-1', deck, true);
        expect(loadStoredDeck('event-1')).toEqual({ deck, opened: true });
        expect(loadStoredDeck('event-2')).toEqual({ deck: EmptyDeck, opened: false });
    });
});
