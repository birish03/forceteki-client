import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The Twin Suns table, seen by a spectator', () => {
    it('names every player by seat, watching from seat 1', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard', 'spectator'), 'spectator');

        const seats = screen.getAllByRole('region').map((seat) => seat.getAttribute('aria-label'));
        expect(seats).toEqual(['Player 1\'s seat', 'Player 2\'s seat', 'Player 3\'s seat', 'Player 4\'s seat']);
        expect(screen.getByTestId('twin-suns-seat-player-1').dataset.seatPosition).toBe('bottomLeft');
    });
});
