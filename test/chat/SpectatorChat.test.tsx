import React from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Chat from '@/app/_components/_sharedcomponents/Chat/Chat';
import { ChatObjectType, IChatEntry, IChatObject } from '@/app/_components/_sharedcomponents/Chat/ChatTypes';
import { loadRenderCapture, renderGameState } from '../helpers/gameState';

/** A `player` part of a game log message, as the server names a player to a spectator: by seat */
const seat = (index: number): IChatObject => ({
    id: `player-${index}`,
    name: `Player ${index}`,
    label: `Player ${index}`,
    uuid: `player-${index}`,
    type: ChatObjectType.Player,
});

const logLine = (message: IChatEntry['message']): IChatEntry => ({ date: '2026-12-07T00:00:00.000Z', message });

// A spectator sees every player by seat ("Player 3"), never by username: the server names the seats in their state
describe('The game log, to a spectator of a Twin Suns game', () => {
    it('names each of the four players by their seat', () => {
        const state = loadRenderCapture('twinSunsBoard', 'spectator');
        const chatHistory = [1, 2, 3, 4].map((index) => logLine([seat(index), ' passes']));

        renderGameState(
            <Chat chatHistory={chatHistory} chatMessage="" handleChatOnChange={() => undefined} handleChatSubmit={() => undefined} />,
            state,
            'spectator'
        );

        for (const index of [1, 2, 3, 4]) {
            expect(screen.getByText(`Player ${index}`)).toBeTruthy();
        }
        expect(screen.queryByText('Unknown Player')).toBeNull();
    });
});
