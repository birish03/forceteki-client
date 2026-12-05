import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

// The capture: 2v2 Twin Suns, player-1 and player-3 against player-2 and player-4, as a spectator sees it
const state = () => loadRenderCapture('twinSunsTeams', 'spectator');

const infoOf = (playerId: string) => screen.getByTestId(`twin-suns-info-${playerId}`);

describe('The 2v2 Twin Suns table, seen by a spectator', () => {
    it('names each player\'s team, and has no teammate of its own', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'spectator');

        expect(capture.teams).toEqual([['player-1', 'player-3'], ['player-2', 'player-4']]);
        for (const [playerId, team] of [['player-1', 'Team 1'], ['player-2', 'Team 2'], ['player-3', 'Team 1'], ['player-4', 'Team 2']]) {
            expect(within(infoOf(playerId)).getByTestId('twin-suns-team').getAttribute('aria-label'), playerId).toBe(team);
        }
        expect(screen.queryByTestId('twin-suns-teammate')).toBeNull();
    });

    it('sees no hand, only how many cards each player holds', () => {
        renderGameState(<TwinSunsBoard />, state(), 'spectator');

        for (const [playerId, count] of [['player-2', '1'], ['player-3', '2'], ['player-4', '1']]) {
            const hand = within(infoOf(playerId)).getByTestId('twin-suns-count-hand');
            expect(hand.textContent, playerId).toBe(count);
            expect(hand.closest('button'), playerId).toBeNull();
        }
    });
});
