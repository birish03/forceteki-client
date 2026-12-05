/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import PopupShell from '@/app/_components/_sharedcomponents/Popup/Popup';
import { CardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { CardImageLocale, s3CardImageURL } from '@/app/_utils/s3Utils';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

// The capture: 2v2 Twin Suns, player1 and player3 against player2 and player4, seated alternating teams. player1 has
// attacked player2's base, and it is player2's turn. player1 holds Open Fire and Resupply, player3 Vanquish and Pyke
// Sentinel.
const state = () => loadRenderCapture('twinSunsTeams', 'player1');

const seatOf = (playerId: string) => screen.getByTestId(`twin-suns-seat-${playerId}`);
const infoOf = (playerId: string) => screen.getByTestId(`twin-suns-info-${playerId}`);
const imageLinks = () => Array.from(document.querySelectorAll('img')).map((image) => image.getAttribute('src'));

describe('The 2v2 Twin Suns table, seen by player1', () => {
    it('seats player1\'s teammate across from them, so the teams alternate around the table', () => {
        const capture = state();
        renderGameState(<TwinSunsBoard />, capture, 'player1');

        expect(capture.teams).toEqual([['111', '333'], ['222', '444']]);
        expect(seatOf('111').dataset.seatPosition).toBe('bottomLeft');
        expect(seatOf('222').dataset.seatPosition).toBe('topLeft');
        expect(seatOf('333').dataset.seatPosition).toBe('topRight');
        expect(seatOf('444').dataset.seatPosition).toBe('bottomRight');
    });

    it('marks player3 as player1\'s teammate, and neither enemy', () => {
        renderGameState(<TwinSunsBoard />, state(), 'player1');

        expect(within(infoOf('333')).getByTestId('twin-suns-teammate').getAttribute('aria-label')).toBe('Teammate');
        for (const enemy of ['222', '444']) {
            expect(within(infoOf(enemy)).queryByTestId('twin-suns-teammate'), enemy).toBeNull();
        }
    });

    it('opens the teammate\'s hand, which the server sends face up, but only counts an enemy\'s', () => {
        const capture = state();
        renderGameState(<><TwinSunsBoard /><PopupShell /></>, capture, 'player1');

        expect(capture.players['333'].cardPiles.hand.map((card: any) => card.name)).toEqual(['Vanquish', 'Pyke Sentinel']);
        expect(capture.players['222'].cardPiles.hand.map((card: any) => card.name)).toEqual([undefined]);

        // an enemy's hand is a count in their card back, not a button
        expect(within(infoOf('222')).getByTestId('twin-suns-count-hand').closest('button')).toBeNull();
        expect(within(infoOf('222')).getByTestId('twin-suns-cardbacks-hand').children.length).toBe(1);

        const teammateHand = within(infoOf('333')).getByTestId('twin-suns-count-hand');
        expect(teammateHand.textContent).toBe('2');
        expect(within(infoOf('333')).queryByTestId('twin-suns-cardbacks-hand')).toBeNull();

        const imagesBefore = imageLinks();
        fireEvent.click(teammateHand.closest('button')!);

        expect(screen.getByText('player3\'s hand')).toBeTruthy();
        const shown = imageLinks().filter((link) => !imagesBefore.includes(link));
        expect(shown).toEqual(capture.players['333'].cardPiles.hand.map((card: any) => s3CardImageURL(card, CardImageLocale.English, CardStyle.Plain)));
    });
});
