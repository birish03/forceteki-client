/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DefaultPopupModal } from '@/app/_components/_sharedcomponents/Popup/PopupVariant/DefaultPopup';
import { DefaultPopup, PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';
import { loadControlChain, renderGameState } from '../../helpers/gameState';

// The chain: in a four-player game player1 plays Viper Probe Droid ("look at an opponent's hand"), is asked which
// opponent, picks player3, and closes the view of their hand.
const [, chooseOpponent, viewHand] = loadControlChain('twin-suns-choose-opponent');

/** The popup the client opens for a prompt with buttons, as `GameProvider` builds it from the prompt state. */
const popupFor = (promptState: any): DefaultPopup => ({
    type: 'default',
    uuid: promptState.promptUuid,
    title: promptState.menuTitle,
    buttons: promptState.buttons,
    source: PopupSource.PromptState,
});

describe('Twin Suns: choosing an opponent', () => {
    it('lists each opponent by name and sends the one picked', () => {
        const promptState = chooseOpponent.state.players['111'].promptState;
        const { sent } = renderGameState(<DefaultPopupModal data={popupFor(promptState)} />, chooseOpponent.state, chooseOpponent.participant);

        expect(screen.getByText('Choose an opponent for \'Look at an opponent\'s hand.\'')).toBeTruthy();
        const names = screen.getAllByRole('button').map((button) => button.textContent).filter((text) => text?.startsWith('player'));
        expect(names).toEqual(['player2', 'player3', 'player4']);

        fireEvent.click(screen.getByRole('button', { name: 'player3' }));
        expect(sent.mock.calls.map(([message]) => message)).toEqual(chooseOpponent.send);
    });

    it('then shows only that opponent\'s hand', () => {
        const promptState = viewHand.state.players['111'].promptState;
        expect(promptState.promptType).toBe('displayCards');
        expect(promptState.displayCards.map((card: { internalName: string }) => card.internalName)).toEqual(['pyke-sentinel', 'cartel-spacer']);
    });
});
