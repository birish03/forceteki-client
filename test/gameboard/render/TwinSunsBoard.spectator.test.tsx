import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { s3ImageURL } from '@/app/_utils/s3Utils';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The Twin Suns table, seen by a spectator', () => {
    it('names every player by seat, watching from seat 1', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard', 'spectator'), 'spectator');

        const seats = screen.getAllByRole('region').map((seat) => seat.getAttribute('aria-label'));
        expect(seats).toEqual(['Player 1\'s seat', 'Player 2\'s seat', 'Player 3\'s seat', 'Player 4\'s seat']);
        expect(screen.getByTestId('twin-suns-seat-player-1').dataset.seatPosition).toBe('bottomLeft');
    });

    it('shows every player\'s card back as the default, as a spectator is sent nobody\'s choice', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard', 'spectator'), 'spectator');

        const shown = screen.getAllByTestId('twin-suns-cardbacks-deck').map((cardBacks) => cardBacks.dataset.cardback);
        expect(shown.length).toBeGreaterThan(0);
        expect(new Set(shown)).toEqual(new Set([s3ImageURL('game/swu-cardback.webp')]));
    });
});
