import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { publishGameState } from '@/app/_utils/gameStateFeed';
import { POP_MS } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityConfig';
import { BotPickRole } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityTypes';
import { clickCard, findCard, loadControlChain, renderGameState, withClarity } from '../../helpers/gameState';

// The chain: in a four-player game player1 attacks with Wampa, choosing a unit of player3 (the opponent across the
// table, not the next one in turn order).
describe('Twin Suns: attacking any opponent at the table', () => {
    it('offers every opponent\'s units and bases as targets, and sends each click', () => {
        const [chooseAttacker, chooseTarget, result] = loadControlChain('twin-suns-attack');
        const { sent, receive } = renderGameState(<TwinSunsBoard />, chooseAttacker.state, chooseAttacker.participant);

        const [, attacker] = chooseAttacker.send[0] as [string, string];
        const [, defender] = chooseTarget.send[0] as [string, string];

        clickCard(attacker);
        expect(sent.mock.calls.map(([message]) => message)).toEqual(chooseAttacker.send);

        sent.mockClear();
        receive(chooseTarget.state);

        // every opponent's ground unit and base can be chosen, each drawn in its controller's seat
        for (const opponentId of ['222', '333', '444']) {
            const opponent = chooseTarget.state.players[opponentId];
            expect(opponent.base.selectable, `${opponent.name}'s base`).toBe(true);
            for (const unit of opponent.cardPiles.groundArena) {
                expect(unit.selectable, unit.name).toBe(true);
                expect(screen.getByTestId(`twin-suns-seat-${opponentId}`).contains(findCard(unit.uuid))).toBe(true);
            }
        }
        expect(screen.getByTestId('twin-suns-seat-333').contains(findCard(defender))).toBe(true);

        clickCard(defender);
        expect(sent.mock.calls.map(([message]) => message)).toEqual(chooseTarget.send);

        receive(result.state);
        expect(findCard(defender), 'the defeated defender').toBeNull();
        expect(findCard(attacker), 'the attacker').not.toBeNull();
    });
});

// The same attack with the lobby's slow mode on, as if seat 111 were a bot: the board lights what the bot picked, floats
// up the damage, and keeps the defeated defender where it was until its defeat's step
describe('Twin Suns: the slow mode at the table', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the bot\'s picks, the damage dealt and the defeat, one step at a time', () => {
        vi.useFakeTimers();
        const [chooseAttacker, chooseTarget, result] = loadControlChain('twin-suns-attack');
        const [, attacker] = chooseAttacker.send[0] as [string, string];
        const [, defender] = chooseTarget.send[0] as [string, string];
        const slowMode = { botPicks: true, numbers: true, inOrder: true, inOrderStepMs: 600 };
        const pick = (uuid: string, role: BotPickRole) => ({ uuid, role, playerId: '111' });
        const states = [
            withClarity(chooseAttacker.state, { actionNumber: 0, slowMode, botPicks: null }),
            withClarity(chooseTarget.state, { actionNumber: 0, slowMode, botPicks: { actionNumber: 0, picks: [pick(attacker, BotPickRole.Attacker)] } }),
            withClarity(result.state, {
                actionNumber: 1,
                slowMode,
                botPicks: { actionNumber: 0, picks: [pick(attacker, BotPickRole.Attacker), pick(defender, BotPickRole.Defender)] },
            }),
        ];
        const frameOf = (uuid: string) => document.querySelector<HTMLElement>(`[data-clarity-uuid="${uuid}"]`)!;

        // as Game.context does: each state is published to what reads them all, then becomes the game state
        act(() => publishGameState(states[0]));
        const { receive } = renderGameState(<TwinSunsBoard />, states[0], chooseAttacker.participant);
        const deliver = (state: unknown) => act(() => {
            publishGameState(state);
            receive(state);
        });

        deliver(states[1]);
        expect(within(frameOf(attacker)).getByTestId('clarity-pick').textContent).toBe('Attacker');

        deliver(states[2]);
        expect(within(frameOf(defender)).getByTestId('clarity-pick').textContent).toBe('Defender');
        expect(within(frameOf(defender)).getByText('−3')).toBeTruthy();
        expect(within(frameOf(attacker)).getByText('−3')).toBeTruthy();
        expect(frameOf(attacker).dataset.clarityMark).toBe('true');
        expect(findCard(defender), 'the defender, until its defeat\'s step').not.toBeNull();

        act(() => vi.advanceTimersByTime(slowMode.inOrderStepMs));
        expect(within(frameOf(defender)).getByText('Defeated')).toBeTruthy();

        act(() => vi.advanceTimersByTime(POP_MS));
        expect(findCard(defender), 'the defeated defender').toBeNull();
        expect(findCard(attacker), 'the attacker').not.toBeNull();
    });
});
