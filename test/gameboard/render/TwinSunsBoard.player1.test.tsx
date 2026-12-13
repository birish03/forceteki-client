/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import PlayerCardTray from '@/app/_components/Gameboard/PlayerCardTray/PlayerCardTray';
import { s3ImageURL } from '@/app/_utils/s3Utils';
import { findCard, leadersOnBoard, loadRenderCapture, renderGameState } from '../../helpers/gameState';

// The capture: four players, player2 has just been eliminated by player1, player3 has claimed Plan, and it is player4's
// turn. player1 holds the initiative.
const state = () => loadRenderCapture('twinSunsBoard', 'player1');

const unitsOf = (capture: any, playerId: string): any[] => [
    ...capture.players[playerId].cardPiles.groundArena,
    ...capture.players[playerId].cardPiles.spaceArena,
].filter((card: any) => !card.parentCardId);

const seatOf = (playerId: string) => screen.getByTestId(`twin-suns-seat-${playerId}`);
const infoOf = (playerId: string) => screen.getByTestId(`twin-suns-info-${playerId}`);
const follows = (earlier: Node, later: Node) => (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe('The Twin Suns table, seen by player1', () => {
    it('seats player1 bottom left and the others clockwise in turn order', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        expect(capture.seatOrder).toEqual(['111', '222', '333', '444']);
        expect(seatOf('111').dataset.seatPosition).toBe('bottomLeft');
        expect(seatOf('222').dataset.seatPosition).toBe('topLeft');
        expect(seatOf('333').dataset.seatPosition).toBe('topRight');
        expect(seatOf('444').dataset.seatPosition).toBe('bottomRight');
    });

    it('draws every player\'s units at once, each in its controller\'s seat', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        for (const playerId of ['111', '333', '444']) {
            // identical tokens are drawn as one stack (below)
            const units = unitsOf(capture, playerId).filter((unit) => unit.printedType !== 'tokenUnit');
            expect(units.length, `player ${playerId} has units in the capture`).toBeGreaterThan(0);
            for (const unit of units) {
                const card = findCard(unit.uuid);
                expect(card, `${unit.name} (${unit.uuid})`).not.toBeNull();
                expect(seatOf(playerId).contains(card)).toBe(true);
            }
        }
    });

    it('stacks identical tokens with a count, and draws a token that differs on its own', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        // player4 has three Clone Troopers, one of them damaged
        const clones = unitsOf(capture, '444').filter((unit) => unit.printedType === 'tokenUnit');
        const undamaged = clones.filter((unit) => !unit.damage);
        const damaged = clones.filter((unit) => unit.damage > 0);
        expect(undamaged).toHaveLength(2);
        expect(damaged).toHaveLength(1);

        // the two alike are one stack: one card drawn, under a ×2
        expect(undamaged.filter((unit) => findCard(unit.uuid) !== null)).toHaveLength(1);
        expect(within(seatOf('444')).getByText('×2')).toBeTruthy();
        // the damaged one is drawn as a unit of its own, so it can be told apart and chosen alone
        expect(seatOf('444').contains(findCard(damaged[0].uuid))).toBe(true);
        expect(within(seatOf('444')).queryByText('×3')).toBeNull();
        // nobody else's units are stacked
        for (const playerId of ['111', '222', '333']) {
            expect(within(seatOf(playerId)).queryByText(/^×\d+$/)).toBeNull();
        }
    });

    it('draws every leader still in the game, and every base', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        const players: any[] = Object.values(capture.players);
        const leaders = players.flatMap((player) => player.leaders.map((leader: any) => leader.uuid));
        expect(leadersOnBoard().sort()).toEqual(leaders.sort());
        for (const player of players) {
            const base = document.querySelector(`[data-base-uuid="${player.base.uuid}"]`);
            expect(base, `${player.name}'s base`).not.toBeNull();
            expect(seatOf(player.id).contains(base)).toBe(true);
        }
    });

    it('puts each player\'s details between their leaders and their base', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        for (const player of Object.values<any>(capture.players)) {
            const info = infoOf(player.id);
            const base = seatOf(player.id).querySelector(`[data-base-uuid="${player.base.uuid}"]`)!;
            expect(follows(info, base), `${player.name}'s base after their details`).toBe(true);
            for (const leader of player.leaders) {
                const leaderCard = seatOf(player.id).querySelector(`[data-leader-uuid="${leader.uuid}"]`)!;
                expect(follows(leaderCard, info), `${leader.name} before ${player.name}'s details`).toBe(true);
            }
        }
    });

    it('shows each player\'s status: eliminated, counters held, whose turn it is, and an opponent\'s card counts', () => {
        renderGameState(<TwinSunsBoard />, state(), 'player1');

        expect(within(infoOf('222')).getByText('Eliminated')).toBeTruthy();
        expect(within(infoOf('333')).getByTestId('twin-suns-counter-plan')).toBeTruthy();
        expect(within(infoOf('444')).getByText('Their turn')).toBeTruthy();
        expect(within(infoOf('111')).getByTestId('twin-suns-counter-initiative')).toBeTruthy();

        expect(within(infoOf('444')).getByTestId('twin-suns-count-hand').textContent).toBe('3');
        expect(within(infoOf('333')).getByTestId('twin-suns-count-resources').textContent).toBe('4/4');
        // player1's own counts are in their tray
        expect(within(infoOf('111')).queryByTestId('twin-suns-count-hand')).toBeNull();
    });

    it('shows an opponent\'s hand and deck in the card back they chose, or in the default one', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');
        const cardBacks = (playerId: string, pile: 'hand' | 'deck') => within(infoOf(playerId)).getByTestId(`twin-suns-cardbacks-${pile}`);

        expect(cardBacks('444', 'hand').dataset.cardback).toBe(capture.players['444'].user.cosmetics.cardback.path);
        expect(cardBacks('444', 'hand').children.length).toBe(3);
        expect(cardBacks('333', 'deck').dataset.cardback).toBe(capture.players['333'].user.cosmetics.cardback.path);
        // player2 kept the default card back
        expect(capture.players['222'].user.cosmetics).toBeUndefined();
        expect(cardBacks('222', 'deck').dataset.cardback).toBe(s3ImageURL('game/swu-cardback.webp'));
    });

    it('shows the counters nobody holds in player1\'s tray', () => {
        renderGameState(<PlayerCardTray trayPlayer="111" showUnclaimedCounters={true} />, state(), 'player1');

        const unclaimed = screen.getByTestId('twin-suns-unclaimed-counters');
        expect(within(unclaimed).getByText('Blast')).toBeTruthy();
        expect(within(unclaimed).queryByText('Plan')).toBeNull();
        expect(within(unclaimed).queryByText('Initiative')).toBeNull();
    });

    it('names the player taking their turn in player1\'s prompt', () => {
        renderGameState(<TwinSunsBoard />, state(), 'player1');

        expect(screen.getByText('Waiting for player4 to take an action or pass')).toBeTruthy();
    });
});
