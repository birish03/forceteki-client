import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The Twin Suns board, seen by the eliminated player2', () => {
    it('still shows the other three players, in turn order after player2', () => {
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, loadRenderCapture('twinSunsBoard', 'player2'), 'player2');

        const panels = within(screen.getByTestId('twin-suns-opponent-panels')).getAllByRole('group');
        expect(panels.map((panel) => panel.getAttribute('aria-label'))).toEqual(['Opponent player3', 'Opponent player4', 'Opponent player1']);
    });
});
