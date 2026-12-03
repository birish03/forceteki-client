import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The three-player Twin Suns table, seen by player1', () => {
    it('gives player1 the whole bottom row and the two opponents the top quarters, clockwise', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard3p', 'player1'), 'player1');

        const seats = screen.getAllByRole('region').map((seat) => seat.dataset.seatPosition);
        expect(seats).toEqual(['bottom', 'topLeft', 'topRight']);
    });
});
