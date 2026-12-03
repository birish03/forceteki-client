import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import UnclaimedCounters from '@/app/_components/Gameboard/TwinSunsBoard/UnclaimedCounters';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

// The capture: three players, with the house rules of a private lobby: every base has 5 extra HP, and the Credit and
// Restore counters can be claimed too. player1, who holds the initiative, has claimed Credit; it is player2's turn.
const state = () => loadRenderCapture('twinSunsHouseRules', 'player2');

const infoOf = (playerId: string) => screen.getByTestId(`twin-suns-info-${playerId}`);

describe('A Twin Suns table with house rules, seen by player2', () => {
    it('shows the Credit counter with the player who claimed it', () => {
        renderGameState(<TwinSunsBoard />, state(), 'player2');

        expect(within(infoOf('111')).getByTestId('twin-suns-counter-credit')).toBeTruthy();
        expect(within(infoOf('111')).getByTestId('twin-suns-counter-initiative')).toBeTruthy();
    });

    it('lists Restore with the other counters nobody holds', () => {
        renderGameState(<UnclaimedCounters />, state(), 'player2');

        const unclaimed = within(screen.getByTestId('twin-suns-unclaimed-counters'));
        for (const counter of ['Plan', 'Blast', 'Restore']) {
            expect(unclaimed.getByText(counter)).toBeTruthy();
        }
        expect(unclaimed.queryByText('Credit')).toBeNull();
        expect(unclaimed.queryByText('Initiative')).toBeNull();
    });

    it('marks every base with the extra HP the house rules give it', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player2');

        const badges = screen.getAllByTestId('extra-base-hp');
        expect(badges.length).toBe(Object.keys(capture.players).length);
        for (const badge of badges) {
            expect(badge.textContent).toBe('+5 HP');
        }
    });
});
