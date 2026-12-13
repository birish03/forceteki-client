/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DefaultPopupModal } from '@/app/_components/_sharedcomponents/Popup/PopupVariant/DefaultPopup';
import { DefaultPopup, PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';
import { loadControlChain, renderGameState } from '../../helpers/gameState';

// The chain: in a four-player game player1 uses Count Dooku's leader ability ("choose 2 players"), selects themself
// and player2, deselects player2, selects player3, and confirms with Done.
const [, ...menuSteps] = loadControlChain('twin-suns-choose-players');
const prompts = menuSteps.slice(0, -1);

/** The popup the client opens for a prompt with buttons, as `GameProvider` builds it from the prompt state. */
const popupFor = (promptState: any): DefaultPopup => ({
    type: 'default',
    uuid: promptState.promptUuid,
    title: promptState.menuTitle,
    buttons: promptState.buttons,
    source: PopupSource.PromptState,
});

const promptOf = (step: (typeof prompts)[number]) => step.state.players['111'].promptState;

/** The players listed, each with whether it is shown selected */
const listedPlayers = () => ['You', 'player2', 'player3', 'player4']
    .map((name) => [name, screen.getByRole('button', { name }).getAttribute('aria-pressed')]);

describe('Twin Suns: choosing 2 players', () => {
    it('lists the player and every other player by name, and Done waits for 2 of them', () => {
        const [first] = prompts;
        renderGameState(<DefaultPopupModal data={popupFor(promptOf(first))} />, first.state, first.participant);

        expect(screen.getAllByRole('button').map((button) => button.textContent))
            .toEqual(expect.arrayContaining(['You', 'player2', 'player3', 'player4', 'Done', 'Cancel']));
        expect(listedPlayers()).toEqual([['You', 'false'], ['player2', 'false'], ['player3', 'false'], ['player4', 'false']]);
        expect(screen.getByRole('button', { name: 'Done' }).hasAttribute('disabled')).toBe(true);
    });

    it('shows who is selected after each click, and enables Done only with 2', () => {
        const selectedAt = prompts.map((step) => {
            const { unmount } = renderGameState(<DefaultPopupModal data={popupFor(promptOf(step))} />, step.state, step.participant);
            const selected = listedPlayers().filter(([, pressed]) => pressed === 'true').map(([name]) => name);
            const doneEnabled = !screen.getByRole('button', { name: 'Done' }).hasAttribute('disabled');
            unmount();
            return { selected, doneEnabled };
        });

        expect(selectedAt).toEqual([
            { selected: [], doneEnabled: false },
            { selected: ['You'], doneEnabled: false },
            { selected: ['You', 'player2'], doneEnabled: true },
            { selected: ['You'], doneEnabled: false },
            { selected: ['You', 'player3'], doneEnabled: true },
        ]);
    });

    it('sends each click as the server recorded it, Done included', () => {
        for (const step of prompts) {
            const { sent, unmount } = renderGameState(<DefaultPopupModal data={popupFor(promptOf(step))} />, step.state, step.participant);
            const [[, arg]] = step.send as [string, number, string][];
            const button = promptOf(step).buttons.find((candidate: any) => candidate.arg === arg);

            fireEvent.click(screen.getByRole('button', { name: button.text }));
            expect(sent.mock.calls.map(([message]) => message)).toEqual(step.send);
            unmount();
        }
    });
});
