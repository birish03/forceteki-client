/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadControlChain, withClarity as withLobbyClarity } from '../../helpers/gameState';
import { ArrowKind, ClarityStore, PopKind, stepsOf } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/ClarityStore';
import { withShownDamage } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/ClarityContext';
import { arrowPath } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/ClarityArrows';
import { actingPlayerOf, boardCardsOf, changedCards } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityBoard';
import { clarityColorOf, DEFEAT_FADE_MS, PAST_PICKS_MS, POP_MS, ARROWS_DIM_AFTER_MS } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityConfig';
import { BotPickRole, IBotPicks, IClarityState, ISlowModeClientSettings } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityTypes';

// The Twin Suns attack the backend captures: seat 111's Wampa attacks seat 333's Battlefield Marine, both take 3 combat
// damage, Overwhelm deals 1 to seat 333's base (Jedha City), and then the marine is defeated. Its three states are the
// Wampa about to be clicked, the attack's target about to be clicked, and the next player's turn.
const chain = loadControlChain('twin-suns-attack');
const [choosingAttacker, choosingTarget, attackDone] = chain.map((step) => step.state);

const wampa = 'Card-wampa-1';
const marine = 'Card-battlefield-marine-1';
const jedhaCity = 'Card-jedha-city-1';
const seat111Color = clarityColorOf(attackDone, '111');

const slowMode: ISlowModeClientSettings = { botPicks: true, numbers: true, inOrder: true, inOrderStepMs: 600 };

/**
 * The state as the Lobby sends it with the slow mode as given: the attack is the game's first action (0), and the state
 * after it is in the next one. The bots' picks are only sent while the slow mode shows them.
 */
const withClarity = (state: any, actionNumber: number, settings: ISlowModeClientSettings | null, botPicks: IBotPicks | null = null): any => {
    const clarity: IClarityState = { actionNumber, slowMode: settings, botPicks: settings?.botPicks ? botPicks : null };
    return withLobbyClarity(state, clarity);
};

/** What a bot in seat 111 would have picked by each state, as the Lobby reports it */
const attackerPicked: IBotPicks = { actionNumber: 0, picks: [{ uuid: wampa, role: BotPickRole.Attacker, playerId: '111' }] };
const defenderPicked: IBotPicks = {
    actionNumber: 0,
    picks: [
        { uuid: wampa, role: BotPickRole.Attacker, playerId: '111' },
        { uuid: marine, role: BotPickRole.Defender, playerId: '111' },
    ],
};

/** Plays the chain into a store, as the socket would deliver it */
const playAttack = (store: ClarityStore, settings: ISlowModeClientSettings | null) => {
    store.receive(withClarity(choosingAttacker, 0, settings));
    store.receive(withClarity(choosingTarget, 0, settings, attackerPicked));
    store.receive(withClarity(attackDone, 1, settings, defenderPicked));
};

const popTexts = (store: ClarityStore, uuid: string) => (store.getSnapshot().pops.get(uuid) ?? []).map((pop) => pop.text);

describe('Clarity at the Twin Suns table', () => {
    let store: ClarityStore;

    beforeEach(() => {
        vi.useFakeTimers();
        store = new ClarityStore();
    });

    afterEach(() => {
        store.dispose();
        vi.useRealTimers();
    });

    describe('the board helpers', () => {
        it('find every card on the board, and the units\' places in their arenas', () => {
            const board = boardCardsOf(choosingAttacker);

            expect(board.get(wampa)).toMatchObject({ playerId: '111', arena: 'groundArena', index: 0 });
            expect(board.get(jedhaCity)).toMatchObject({ playerId: '333', arena: null });
            expect(board.has('Card-darth-vader#dark-lord-of-the-sith-1')).toBe(true);
            expect(board.size).toBe(12);
        });

        it('find what the attack changed: the attacker damaged and exhausted, and the base damaged', () => {
            expect(changedCards(boardCardsOf(choosingTarget), boardCardsOf(attackDone)).sort()).toEqual([jedhaCity, wampa].sort());
            expect(changedCards(boardCardsOf(choosingAttacker), boardCardsOf(choosingTarget))).toEqual([]);
        });

        it('find the player taking the action', () => {
            expect(actingPlayerOf(choosingTarget)).toBe('111');
            expect(actingPlayerOf(attackDone)).toBe('222');
        });

        it('group the records into the steps they resolved in', () => {
            const steps = stepsOf(attackDone.newAnimations);

            expect(steps.map((step) => step.map((record) => record.kind))).toEqual([['damage', 'damage', 'damage'], ['defeat']]);
        });
    });

    describe('with the slow mode\'s numbers & marks and in order', () => {
        it('marks what the attack changed in the attacker\'s colour, and floats up the damage dealt', () => {
            playAttack(store, slowMode);
            const snapshot = store.getSnapshot();

            expect(Array.from(snapshot.marks.keys()).sort()).toEqual([jedhaCity, wampa].sort());
            expect(snapshot.marks.get(wampa)).toBe(seat111Color);
            expect(popTexts(store, marine)).toEqual(['−3']);
            expect(popTexts(store, wampa)).toEqual(['−3']);
            expect(popTexts(store, jedhaCity)).toEqual(['−1']);
            expect(snapshot.pops.get(marine)?.[0].kind).toBe(PopKind.Damage);

            vi.advanceTimersByTime(POP_MS);
            expect(store.getSnapshot().pops.has(wampa)).toBe(false);
        });

        it('keeps the defeated unit where it was, with its damage, until its defeat\'s step, then fades it out once its "Defeated" is over', () => {
            playAttack(store, slowMode);
            const [ghost] = store.getSnapshot().ghosts;

            expect(ghost).toMatchObject({ playerId: '333', arena: 'groundArena', index: 0, fading: false });
            expect(ghost.card.uuid).toBe(marine);
            expect(withShownDamage(store.getSnapshot(), ghost.card, true).damage).toBe(3);

            vi.advanceTimersByTime(slowMode.inOrderStepMs);
            expect(store.getSnapshot().ghosts[0].fading).toBe(true);
            expect(popTexts(store, marine)).toEqual(['−3', 'Defeated']);

            vi.advanceTimersByTime(DEFEAT_FADE_MS);
            expect(store.getSnapshot().ghosts, 'faded, keeping its place under its "Defeated"').toHaveLength(1);

            vi.advanceTimersByTime(POP_MS - DEFEAT_FADE_MS);
            expect(store.getSnapshot().ghosts).toEqual([]);
            expect(store.getSnapshot().pops.has(marine)).toBe(false);
        });

        it('lets the defeated unit go as soon as it fades with in order on and the numbers off', () => {
            playAttack(store, { ...slowMode, numbers: false });

            expect(store.getSnapshot().ghosts).toHaveLength(1);
            vi.advanceTimersByTime(slowMode.inOrderStepMs + DEFEAT_FADE_MS);
            expect(store.getSnapshot().ghosts).toEqual([]);
            expect(store.getSnapshot().pops.size).toBe(0);
        });

        it('shows the defeat with the damage when in order is off, and draws no unit that is gone', () => {
            playAttack(store, { ...slowMode, inOrder: false });

            expect(popTexts(store, marine)).toEqual(['−3', 'Defeated']);
            expect(store.getSnapshot().ghosts.every((ghost) => ghost.fading)).toBe(true);
            expect(store.getSnapshot().pendingDamage.size).toBe(0);
        });
    });

    describe('the bots\' picks', () => {
        it('light the card a bot clicked as what it picked it as, in its colour', () => {
            store.receive(withClarity(choosingAttacker, 0, slowMode));
            store.receive(withClarity(choosingTarget, 0, slowMode, attackerPicked));

            expect(store.getSnapshot().picks.get(wampa)).toEqual({ role: BotPickRole.Attacker, color: seat111Color });
        });

        it('stay lit for a moment once the action is over, then go', () => {
            playAttack(store, slowMode);
            expect(store.getSnapshot().picks.get(marine)?.role).toBe(BotPickRole.Defender);

            vi.advanceTimersByTime(PAST_PICKS_MS);
            expect(store.getSnapshot().picks.size).toBe(0);
        });

        it('stay lit for their own moment, whatever became of the picks of the action before them', () => {
            // seat 111's leader, used in the action before the attack: past when the attack's action starts
            const vader = 'Card-darth-vader#dark-lord-of-the-sith-1';
            const leaderUsed: IBotPicks = { actionNumber: 0, picks: [{ uuid: vader, role: BotPickRole.Using, playerId: '111' }] };
            const attackerAt1: IBotPicks = { actionNumber: 1, picks: [{ uuid: wampa, role: BotPickRole.Attacker, playerId: '111' }] };
            const defenderAt1: IBotPicks = { actionNumber: 1, picks: [...attackerAt1.picks, { uuid: marine, role: BotPickRole.Defender, playerId: '111' }] };

            store.receive(withClarity(choosingAttacker, 1, slowMode, leaderUsed));
            expect(store.getSnapshot().picks.has(vader)).toBe(true);

            vi.advanceTimersByTime(PAST_PICKS_MS - 1000);
            store.receive(withClarity(choosingTarget, 1, slowMode, attackerAt1));
            store.receive(withClarity(attackDone, 2, slowMode, defenderAt1));

            // the leader's moment is over; the attack's has only begun
            vi.advanceTimersByTime(1000);
            expect(store.getSnapshot().picks.get(marine)?.role).toBe(BotPickRole.Defender);

            vi.advanceTimersByTime(PAST_PICKS_MS - 1000);
            expect(store.getSnapshot().picks.size).toBe(0);
        });

        it('are not shown with bot\'s clicks off', () => {
            playAttack(store, { ...slowMode, botPicks: false });

            expect(store.getSnapshot().picks.size).toBe(0);
        });
    });

    describe('the player\'s own arrows', () => {
        it('point from the attacker to what it attacks, in the attacker\'s colour, and dim after a moment', () => {
            store.setArrowsEnabled(true);
            playAttack(store, null);
            const [arrow] = store.getSnapshot().arrows;

            expect(store.getSnapshot().arrows).toHaveLength(1);
            expect(arrow).toMatchObject({ from: wampa, to: marine, kind: ArrowKind.Attack, color: seat111Color, dim: false });

            vi.advanceTimersByTime(ARROWS_DIM_AFTER_MS);
            expect(store.getSnapshot().arrows[0].dim).toBe(true);
        });

        it('are drawn only when the player turned them on, and go when they turn them off', () => {
            playAttack(store, null);
            expect(store.getSnapshot().arrows).toEqual([]);

            store.setArrowsEnabled(true);
            store.receive(withClarity(choosingAttacker, 0, null));
            store.receive(withClarity(choosingTarget, 0, null));
            store.receive(withClarity(attackDone, 1, null));
            expect(store.getSnapshot().arrows).toHaveLength(1);

            store.setArrowsEnabled(false);
            expect(store.getSnapshot().arrows).toEqual([]);
        });

        it('curve to the edge of the card they point at', () => {
            const { path, head } = arrowPath({ x: 0, y: 0 }, { x: 100, y: 0, w: 50, h: 70 });

            expect(path.startsWith('M 0.0 0.0 Q ')).toBe(true);
            expect(path.endsWith(' 77.5 0.0')).toBe(true);
            expect(head.startsWith('M 77.5 0.0 L ')).toBe(true);
        });
    });

    describe('with the slow mode off', () => {
        it('shows no marks, numbers, picks or defeated units', () => {
            playAttack(store, null);
            const snapshot = store.getSnapshot();

            expect(snapshot.marks.size).toBe(0);
            expect(snapshot.pops.size).toBe(0);
            expect(snapshot.picks.size).toBe(0);
            expect(snapshot.ghosts).toEqual([]);
            expect(snapshot.pendingDamage.size).toBe(0);
        });
    });

    describe('where the board starts', () => {
        it('shows nothing of what happened before the first state read', () => {
            store.setArrowsEnabled(true);
            store.receive(withClarity(attackDone, 1, slowMode, defenderPicked));
            const snapshot = store.getSnapshot();

            expect(snapshot.pops.size).toBe(0);
            expect(snapshot.ghosts).toEqual([]);
            expect(snapshot.arrows).toEqual([]);
        });
    });
});
