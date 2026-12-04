import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Board from '@/app/_components/Gameboard/Board/Board';
import SpectatorIndicator from '@/app/_components/Gameboard/_subcomponents/Overlays/ChatDrawer/SpectatorIndicator';
import { cardImageOf, findCard, leadersByPlayer, leadersOnBoard, loadRenderCapture, renderGameState, unitsAndBaseByPlayer, unitsInPlay, withSpectatorSummary } from '../../helpers/gameState';

describe('The mirrored board, seen by a spectator', () => {
    it('draws every unit in both arenas', () => {
        const state = loadRenderCapture('board', 'spectator');
        renderGameState(<Board sidebarOpen={false} />, state, 'spectator');

        const units = unitsInPlay(state);
        expect(units.length).toBeGreaterThan(0);
        for (const unit of units) {
            expect(findCard(unit.uuid), `${unit.name} (${unit.uuid})`).not.toBeNull();
        }
    });

    it('draws one leader for each player', () => {
        const state = loadRenderCapture('board', 'spectator');
        renderGameState(<Board sidebarOpen={false} />, state, 'spectator');

        const leaders = leadersByPlayer(state);
        expect(leaders.map((playerLeaders) => playerLeaders.length)).toEqual([1, 1]);
        expect(leadersOnBoard().sort()).toEqual(leaders.flat().sort());
    });

    it('draws player1\'s cards in the alternate art player1 chose, and player2\'s in their standard art', () => {
        const state = loadRenderCapture('board', 'spectator');
        renderGameState(<Board sidebarOpen={false} />, state, 'spectator');

        // player1 chose Best available on a server with alternate arts, and player2 chose Standard
        const [player1Cards, player2Cards] = unitsAndBaseByPlayer(state);
        expect(player1Cards.length).toBeGreaterThan(1);
        for (const card of player1Cards) {
            // a unit in play is drawn truncated, a base whole
            const format = card.type === 'base' ? 'standard' : 'truncated';
            expect(cardImageOf(card.uuid), card.name).toBe(`${card.art.root}/${format}/${card.art.id}.webp`);
        }
        for (const card of player2Cards) {
            expect(card.art, card.name).toBeUndefined();
            expect(cardImageOf(card.uuid), card.name).toMatch(/^https:\/\/karabast-data\.s3\.amazonaws\.com\/cards\//);
        }
    });

    describe('the spectator indicator', () => {
        it('shows how many people are watching, counting the spectator', () => {
            const state = withSpectatorSummary(loadRenderCapture('board', 'spectator'), 3);
            renderGameState(<SpectatorIndicator />, state, 'spectator');

            expect(screen.getByLabelText('3 people are watching, including you.').querySelector('[data-spectator-count]')?.textContent).toBe('3');
        });

        it('tells a lone spectator they are the only one watching', () => {
            const state = withSpectatorSummary(loadRenderCapture('board', 'spectator'), 1);
            renderGameState(<SpectatorIndicator />, state, 'spectator');

            expect(screen.getByLabelText('You are the only one watching.').querySelector('[data-spectator-count]')?.textContent).toBe('1');
        });

        it('is hidden when the server sends no spectator summary', () => {
            renderGameState(<SpectatorIndicator />, loadRenderCapture('board', 'spectator'), 'spectator');

            expect(screen.queryByLabelText(/watching/)).toBeNull();
        });
    });
});
