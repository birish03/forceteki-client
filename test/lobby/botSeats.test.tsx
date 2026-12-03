import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import {
    AddBotControl,
    addBotMessage,
    anotherPersonIsReady,
    BotSeatDetails,
    canManageBots,
    removeBotMessage,
} from '@/app/_components/Lobby/_subcomponents/LobbyBotSeats/LobbyBotSeats';
import { ILobbyUserProps } from '@/app/_components/Lobby/LobbyTypes';
import { BotDifficulty } from '@/app/_constants/constants';
import { theme } from '@/app/_theme/theme';

const deck = { leader: [], base: [], deckCards: [], sideboard: [] };
const person = (id: string, ready: boolean): ILobbyUserProps => ({ id, username: id, ready, deck });
const bot = (id: string, username: string, botStrategy: BotDifficulty): ILobbyUserProps => ({ id, username, ready: true, deck, isBot: true, botStrategy });

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

// On a server with bots, the owner of a private Twin Suns lobby seats bots in its empty seats and takes them out again;
// the server says whether a lobby takes bots (`botsAllowed`) and marks each bot it seated (`isBot`, `botStrategy`)
describe('Bot seats in the lobby', () => {
    it('are managed by the lobby\'s owner, where the server allows bots, between games', () => {
        const lobby = { botsAllowed: true, lobbyOwnerId: 'owner', gameOngoing: false };

        expect(canManageBots(lobby, 'owner')).toBe(true);
        expect(canManageBots(lobby, 'guest')).toBe(false);
        expect(canManageBots({ ...lobby, botsAllowed: false }, 'owner')).toBe(false);
        expect(canManageBots({ lobbyOwnerId: 'owner' }, 'owner')).toBe(false);
        expect(canManageBots({ ...lobby, gameOngoing: true }, 'owner')).toBe(false);
        expect(canManageBots(null, 'owner')).toBe(false);
    });

    it('seat a bot of the difficulty chosen, Normal unless the owner picks Easy', () => {
        const onAddBot = vi.fn();
        withTheme(<AddBotControl onAddBot={onAddBot} />);

        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));
        fireEvent.click(screen.getByRole('button', { name: 'Easy' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));

        expect(onAddBot.mock.calls).toEqual([[BotDifficulty.Normal], [BotDifficulty.Easy]]);
        expect(addBotMessage(BotDifficulty.Normal)).toEqual(['addBot', 'rules']);
        expect(addBotMessage(BotDifficulty.Easy)).toEqual(['addBot', 'random']);
    });

    it('show a bot\'s difficulty, and give the owner a button to take it out', () => {
        const onRemoveBot = vi.fn();
        withTheme(<BotSeatDetails bot={bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)} canRemove={true} onRemoveBot={onRemoveBot} />);

        expect(screen.getByText('Bot · Normal')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Remove IG-88 (bot)' }));

        expect(onRemoveBot).toHaveBeenCalledWith('bot-1');
        expect(removeBotMessage('bot-1')).toEqual(['removeBot', 'bot-1']);
    });

    it('give anyone else no button to take a bot out', () => {
        withTheme(<BotSeatDetails bot={bot('bot-1', '4-LOM (bot)', BotDifficulty.Easy)} canRemove={false} onRemoveBot={vi.fn()} />);

        expect(screen.getByText('Bot · Easy')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('don\'t lock the lobby\'s settings, though a bot is always ready: only another person being ready does', () => {
        expect(anotherPersonIsReady([person('owner', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)], 'owner')).toBe(false);
        expect(anotherPersonIsReady([person('owner', false), person('guest', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)], 'owner')).toBe(false);
        expect(anotherPersonIsReady([person('owner', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal), person('guest', true)], 'owner')).toBe(true);
        expect(anotherPersonIsReady([person('owner', true)], 'owner')).toBe(false);
        expect(anotherPersonIsReady(undefined, 'owner')).toBe(false);
    });
});
