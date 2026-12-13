import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import PopupShell from '@/app/_components/_sharedcomponents/Popup/Popup';
import { loadControlChain, renderGameState } from '../../helpers/gameState';

// The chain: in a four-player game player1 plays Arvel Skeen ("defeat a Credit token belonging to any player"), chooses
// one of player3's two Credit tokens, and then deals the damage to player3's base.
const [, chooseCredit] = loadControlChain('twin-suns-defeat-credit');

describe('Twin Suns: defeating another player\'s Credit token', () => {
    it('opens the Credit tokens from their owner\'s seat, and sends the one chosen', () => {
        const { sent } = renderGameState(<><TwinSunsBoard /><PopupShell /></>, chooseCredit.state, chooseCredit.participant);
        const [[, chosenCredit]] = chooseCredit.send as [string, string][];

        // only player3 has Credit tokens, and they can be chosen
        const credits = screen.getByTestId('twin-suns-credits-333');
        expect(credits.dataset.selectable).toBe('true');
        expect(within(credits).getByTestId('twin-suns-count-credits').textContent).toBe('2');
        for (const playerId of ['222', '444']) {
            expect(screen.queryByTestId(`twin-suns-credits-${playerId}`)).toBeNull();
        }

        // the seat's Credit tokens open in a popup, where the one chosen is clicked
        fireEvent.click(credits);
        expect(screen.getByText('player3\'s credits')).toBeTruthy();
        const tokens = Array.from(document.querySelectorAll<HTMLElement>('[data-pile-card-uuid]')).map((token) => token.dataset.pileCardUuid);
        expect(tokens).toEqual(['Card-credit-1', 'Card-credit-2']);
        fireEvent.click(document.querySelector(`[data-pile-card-uuid="${chosenCredit}"] img`)!);
        expect(sent.mock.calls.map(([message]) => message)).toEqual(chooseCredit.send);
    });
});
