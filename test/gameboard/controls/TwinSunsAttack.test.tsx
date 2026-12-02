import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { clickCard, findCard, loadControlChain, renderGameState } from '../../helpers/gameState';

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
