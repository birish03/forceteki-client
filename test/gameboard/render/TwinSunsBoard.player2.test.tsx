import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The Twin Suns table, seen by the eliminated player2', () => {
    it('seats player2 bottom left, marked eliminated, with the others clockwise after them', () => {
        renderGameState(<TwinSunsBoard />, loadRenderCapture('twinSunsBoard', 'player2'), 'player2');

        const positions = ['222', '333', '444', '111'].map((id) => screen.getByTestId(`twin-suns-seat-${id}`).dataset.seatPosition);
        expect(positions).toEqual(['bottomLeft', 'topLeft', 'topRight', 'bottomRight']);
        expect(within(screen.getByTestId('twin-suns-strip-222')).getByText('Eliminated')).toBeTruthy();
    });
});
