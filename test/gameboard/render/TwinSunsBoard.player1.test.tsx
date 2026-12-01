/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import { findCard, loadRenderCapture, renderGameState } from '../../helpers/gameState';

// The capture: four players, player2 has just been eliminated by player1, player3 has claimed Plan, and it is player4's
// turn. player1 holds the initiative.
const state = () => loadRenderCapture('twinSunsBoard', 'player1');

const unitsOf = (capture: any, playerId: string): any[] => [
    ...capture.players[playerId].cardPiles.groundArena,
    ...capture.players[playerId].cardPiles.spaceArena,
].filter((card: any) => !card.parentCardId);

const panelOf = (playerId: string) => screen.getByTestId(`twin-suns-opponent-${playerId}`);

describe('The Twin Suns board, seen by player1', () => {
    it('has a panel for each opponent, in turn order after player1', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, capture, 'player1');

        const panels = within(screen.getByTestId('twin-suns-opponent-panels')).getAllByRole('group');
        expect(panels.map((panel) => panel.getAttribute('aria-label'))).toEqual(['Opponent player2', 'Opponent player3', 'Opponent player4']);
        expect(capture.seatOrder).toEqual(['111', '222', '333', '444']);
    });

    it('shows each opponent\'s status: eliminated, counters held, whose turn it is, and card counts', () => {
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, state(), 'player1');

        expect(within(panelOf('222')).getByText('Eliminated')).toBeTruthy();
        expect(within(panelOf('333')).getByTestId('twin-suns-counter-plan')).toBeTruthy();
        expect(within(panelOf('444')).getByText('Their turn')).toBeTruthy();
        expect(within(panelOf('444')).queryByTestId('twin-suns-counter-plan')).toBeNull();

        expect(within(panelOf('444')).getByTestId('twin-suns-stat-hand').textContent).toBe('3');
        expect(within(panelOf('444')).getByTestId('twin-suns-stat-ground').textContent).toBe('1');
        expect(within(panelOf('333')).getByTestId('twin-suns-stat-space').textContent).toBe('1');
    });

    it('shows the arenas of the opponent whose turn it is, alongside player1\'s', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, capture, 'player1');

        expect(panelOf('444').getAttribute('aria-current')).toBe('true');
        for (const unit of [...unitsOf(capture, '111'), ...unitsOf(capture, '444')]) {
            expect(findCard(unit.uuid), `${unit.name} (${unit.uuid})`).not.toBeNull();
        }
        for (const unit of unitsOf(capture, '333')) {
            expect(findCard(unit.uuid), `${unit.name} is player3's`).toBeNull();
        }
    });

    it('shows another opponent\'s arenas when their panel is clicked', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, capture, 'player1');

        fireEvent.click(panelOf('333'));

        expect(panelOf('333').getAttribute('aria-current')).toBe('true');
        for (const unit of unitsOf(capture, '333')) {
            expect(findCard(unit.uuid), `${unit.name} (${unit.uuid})`).not.toBeNull();
        }
        for (const unit of unitsOf(capture, '444')) {
            expect(findCard(unit.uuid), `${unit.name} is player4's`).toBeNull();
        }
    });

    it('shows a counter on the board only when it is held by player1 or by the opponent shown', () => {
        renderGameState(<TwinSunsBoard sidebarOpen={false} />, state(), 'player1');

        expect(screen.getByLabelText('Initiative: held by player1')).toBeTruthy();
        // player3 holds Plan, and player4 is shown
        expect(screen.queryByTestId('claim-counter-plan')).toBeNull();
        expect(screen.getByLabelText('Blast: unclaimed')).toBeTruthy();

        fireEvent.click(panelOf('333'));
        expect(screen.getByLabelText('Plan: claimed by player3')).toBeTruthy();
    });
});
