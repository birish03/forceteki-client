import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The three-player Twin Suns table, seen by player1', () => {
    it('seats the three players clockwise and leaves the bottom right quarter empty', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard3p', 'player1'), 'player1');

        const seats = screen.getAllByRole('region').map((seat) => seat.dataset.seatPosition);
        expect(seats).toEqual(['bottomLeft', 'topLeft', 'topRight']);
    });
});
