import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

describe('The Twin Suns board, seen by a spectator', () => {
    it('names every player by seat', () => {
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, loadRenderCapture('twinSunsBoard', 'spectator'), 'spectator');

        const panels = within(screen.getByTestId('twin-suns-opponent-panels')).getAllByRole('group');
        expect(panels.map((panel) => panel.getAttribute('aria-label'))).toEqual(['Opponent Player 2', 'Opponent Player 3', 'Opponent Player 4']);
    });
});
