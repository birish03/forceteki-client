import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    AddBotControl,
    addBotMessage,
    anotherPersonIsReady,
    BotSeatDetails,
    canManageBots,
    changeBotDeckAsync,
    removeBotMessage,
} from '@/app/_components/Lobby/_subcomponents/LobbyBotSeats/LobbyBotSeats';
import { ILobbyUserProps } from '@/app/_components/Lobby/LobbyTypes';
import { BotDifficulty, BotPersona } from '@/app/_constants/constants';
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

    it('seat a bot of the difficulty chosen, Normal unless the owner picks Easy or Hard', () => {
        const onAddBot = vi.fn();
        withTheme(<AddBotControl diplomatAllowed={false} onAddBot={onAddBot} />);

        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));
        fireEvent.click(screen.getByRole('button', { name: 'Easy' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));
        fireEvent.click(screen.getByRole('button', { name: 'Hard' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));

        expect(onAddBot.mock.calls).toEqual([[BotDifficulty.Normal], [BotDifficulty.Easy], [BotDifficulty.Hard]]);
        expect(addBotMessage(BotDifficulty.Normal)).toEqual(['addBot', 'rules']);
        expect(addBotMessage(BotDifficulty.Easy)).toEqual(['addBot', 'random']);
        expect(addBotMessage(BotDifficulty.Hard)).toEqual(['addBot', 'hard']);
    });

    it('seat a Diplomat by its name', () => {
        const onAddBot = vi.fn();
        withTheme(<AddBotControl diplomatAllowed={true} onAddBot={onAddBot} />);

        for (const name of ['K-2SO', 'IG-88', 'L3-37']) {
            fireEvent.click(screen.getByRole('button', { name }));
            fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));
        }

        expect(onAddBot.mock.calls).toEqual([[BotPersona.K2SO], [BotPersona.IG88], [BotPersona.L337]]);
        expect(addBotMessage(BotPersona.L337)).toEqual(['addBot', 'diplomat', 'l337']);
    });

    it('offer no Diplomat while the server has no language model free for one', () => {
        const onAddBot = vi.fn();
        const { rerender } = withTheme(<AddBotControl diplomatAllowed={true} onAddBot={onAddBot} />);
        fireEvent.click(screen.getByRole('button', { name: 'K-2SO' }));

        // someone else seats one: the owner is offered Hard in its place
        rerender(<ThemeProvider theme={theme}><AddBotControl diplomatAllowed={false} onAddBot={onAddBot} /></ThemeProvider>);
        expect(screen.queryByRole('button', { name: 'K-2SO' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Add bot' }));

        expect(onAddBot.mock.calls).toEqual([[BotDifficulty.Hard]]);
    });

    it('show a bot\'s difficulty, and give the owner a button to take it out', () => {
        const onRemoveBot = vi.fn();
        withTheme(<BotSeatDetails bot={bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)} canManage={true} onRemoveBot={onRemoveBot} onChangeDeck={vi.fn()} />);

        expect(screen.getByText('Bot · Normal')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Remove IG-88 (bot)' }));

        expect(onRemoveBot).toHaveBeenCalledWith('bot-1');
        expect(removeBotMessage('bot-1')).toEqual(['removeBot', 'bot-1']);
    });

    it('give anyone else no button to take a bot out or change its deck', () => {
        withTheme(<BotSeatDetails bot={bot('bot-1', '4-LOM (bot)', BotDifficulty.Easy)} canManage={false} onRemoveBot={vi.fn()} onChangeDeck={vi.fn()} />);

        expect(screen.getByText('Bot · Easy')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('show a Hard bot as Hard', () => {
        withTheme(<BotSeatDetails bot={bot('bot-1', 'R5-D4 (bot)', BotDifficulty.Hard)} canManage={false} onRemoveBot={vi.fn()} onChangeDeck={vi.fn()} />);

        expect(screen.getByText('Bot · Hard')).toBeTruthy();
    });

    it('give the owner a box to give a bot a deck from a link: the box closes once the bot has it', async () => {
        const onChangeDeck = vi.fn().mockResolvedValue(null);
        withTheme(<BotSeatDetails bot={bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)} canManage={true} onRemoveBot={vi.fn()} onChangeDeck={onChangeDeck} />);

        fireEvent.click(screen.getByRole('button', { name: 'Change IG-88 (bot)\'s deck' }));
        expect(screen.getByRole('button', { name: 'Use' })).toHaveProperty('disabled', true);
        fireEvent.change(screen.getByLabelText('Deck link for IG-88 (bot)'), { target: { value: 'https://swudb.com/deck/abc' } });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Use' }));
        });

        expect(onChangeDeck).toHaveBeenCalledWith('bot-1', 'https://swudb.com/deck/abc');
        expect(screen.queryByLabelText('Deck link for IG-88 (bot)')).toBeNull();
    });

    it('tell the owner why a bot did not get the deck, and keep the box open to try another', async () => {
        const onChangeDeck = vi.fn().mockResolvedValue('That deck is not legal in this lobby.');
        withTheme(<BotSeatDetails bot={bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)} canManage={true} onRemoveBot={vi.fn()} onChangeDeck={onChangeDeck} />);

        fireEvent.click(screen.getByRole('button', { name: 'Change IG-88 (bot)\'s deck' }));
        fireEvent.change(screen.getByLabelText('Deck link for IG-88 (bot)'), { target: { value: 'https://swudb.com/deck/abc' } });
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: 'Use' }));
        });

        expect(screen.getByRole('alert').textContent).toBe('That deck is not legal in this lobby.');
        expect(screen.getByLabelText('Deck link for IG-88 (bot)')).toBeTruthy();
    });

    describe('change a bot\'s deck through the server', () => {
        const deckJson = JSON.stringify({
            metadata: { name: 'Blood Brothers' },
            leader: { id: 'TS26_001', count: 1 },
            secondleader: { id: 'TS26_002', count: 1 },
            base: { id: 'TS26_010', count: 1 },
            deck: [{ id: 'SOR_046', count: 1 }],
        });

        const serverAnswers = (status: number, body: object) => {
            const fetchMock = vi.fn().mockResolvedValue({ ok: status === 200, status, json: () => Promise.resolve(body) });
            vi.stubGlobal('fetch', fetchMock);
            return fetchMock;
        };

        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('sending the bot\'s id and the deck to the lobby\'s change-bot-deck route', async () => {
            const fetchMock = serverAnswers(200, { success: true });

            expect(await changeBotDeckAsync('lobby-1', 'bot-1', deckJson, { id: 'owner', username: 'Owner' } as never)).toBeNull();

            const [url, request] = fetchMock.mock.calls[0];
            expect(url).toBe(`${process.env.NEXT_PUBLIC_ROOT_URL}/api/lobby/lobby-1/change-bot-deck`);
            expect(request.method).toBe('POST');
            const body = JSON.parse(request.body);
            expect(body.botId).toBe('bot-1');
            expect(body.deck.metadata.name).toBe('Blood Brothers');
            expect(body.deck.leader.id).toBe('TS26_001');
        });

        it('saying why when the deck is not legal in the lobby', async () => {
            serverAnswers(400, { success: false, errorCode: 'IllegalDeck', importDeckErrors: { minDecklistSizeNotMet: { minDecklistSize: 80, actualDecklistSize: 1 } } });

            const error = await changeBotDeckAsync('lobby-1', 'bot-1', deckJson, null);

            expect(error).toMatch(/^That deck is not legal in this lobby\. /);
            expect(error).toContain('80');
        });

        it('refusing what is neither a deck link nor a deck, without asking the server', async () => {
            const fetchMock = serverAnswers(200, { success: true });

            expect(await changeBotDeckAsync('lobby-1', 'bot-1', 'not a deck', null)).toBe('That is neither a deck link from a supported site nor a deck in JSON.');
            expect(fetchMock).not.toHaveBeenCalled();
        });
    });

    it('don\'t lock the lobby\'s settings, though a bot is always ready: only another person being ready does', () => {
        expect(anotherPersonIsReady([person('owner', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)], 'owner')).toBe(false);
        expect(anotherPersonIsReady([person('owner', false), person('guest', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal)], 'owner')).toBe(false);
        expect(anotherPersonIsReady([person('owner', false), bot('bot-1', 'IG-88 (bot)', BotDifficulty.Normal), person('guest', true)], 'owner')).toBe(true);
        expect(anotherPersonIsReady([person('owner', true)], 'owner')).toBe(false);
        expect(anotherPersonIsReady(undefined, 'owner')).toBe(false);
    });
});
