import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WatchBotsForm, { botGameRequest } from '@/app/_components/HomePage/_subcomponents/WatchBotsForm/WatchBotsForm';
import { botWatchMessage, botWatchStatus, seatLabel, stepBotsMessage } from '@/app/_components/Gameboard/BotWatchPanel/BotWatchPanel';
import { IBotWatchState } from '@/app/_components/Gameboard/BotWatchPanel/BotWatchPanel.types';
import { BotDifficulty } from '@/app/_constants/constants';
import { theme } from '@/app/_theme/theme';

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/navigation', () => ({
    useRouter: () => router,
}));

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

/** `fetch`, answering `start-bot-game` with `status` and `body`, as the server does */
const serverAnswering = (status: number, body: object) =>
    vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));

/** What the server says of a watched game's bots (forceteki's `BotWatch.ts`), with these fields changed */
const botWatch = (fields: Partial<IBotWatchState> = {}): IBotWatchState => ({
    paused: false,
    moveDelayMs: 800,
    thinkingBudget: { maxTries: 40, maxThinkMs: 3000, lookAhead: 0 },
    thinkingSeat: null,
    seats: [
        { seatId: 'player-1', name: 'IG-88 (bot)', strategy: BotDifficulty.Hard },
        { seatId: 'player-2', name: '4-LOM (bot)', strategy: BotDifficulty.Normal },
        { seatId: 'player-3', name: 'R5-D4 (bot)', strategy: BotDifficulty.Easy },
    ],
    limits: {
        moveDelayMs: { min: 0, max: 10000 },
        maxThinkMs: { min: 100, max: 60000 },
        maxTries: { min: 1, max: 1000 },
        lookAhead: { min: 0, max: 10 },
    },
    ...fields,
});

// Development: a dev user starts a game of bots from the Test tab and watches it as a spectator, with a panel to pause the
// bots, step through their moves and change how long they take
describe('Watching a game of bots', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        router.push.mockReset();
    });

    it('asks for the seats chosen, and 2v2 teams only with four of them', () => {
        const seats = [BotDifficulty.Hard, BotDifficulty.Normal, BotDifficulty.Easy, BotDifficulty.Normal];

        expect(botGameRequest(seats, 4, true)).toEqual({ strategies: seats, teams: true });
        expect(botGameRequest(seats, 3, true)).toEqual({ strategies: seats.slice(0, 3), teams: false });
    });

    it('starts the game of bots with the seats chosen, then opens the board as a spectator', async () => {
        const fetchMock = serverAnswering(200, { success: true, lobbyId: 'lobby-1' });
        vi.stubGlobal('fetch', fetchMock);
        withTheme(<WatchBotsForm />);

        fireEvent.click(screen.getByRole('button', { name: '3 bots' }));
        fireEvent.click(screen.getAllByRole('button', { name: 'Easy' })[2]);
        fireEvent.click(screen.getByRole('button', { name: 'Watch' }));

        await waitFor(() => expect(router.push).toHaveBeenCalledWith('/GameBoard?spectator=true'));
        expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/start-bot-game$/);
        expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({
            strategies: [BotDifficulty.Hard, BotDifficulty.Normal, BotDifficulty.Easy],
            teams: false,
        });
    });

    it('says why, and stays, when the server refuses', async () => {
        vi.stubGlobal('fetch', serverAnswering(403, { success: false, message: 'User is already in a game' }));
        withTheme(<WatchBotsForm />);

        fireEvent.click(screen.getByRole('button', { name: 'Watch' }));

        expect(await screen.findByText('User is already in a game')).toBeTruthy();
        expect(router.push).not.toHaveBeenCalled();
    });

    it('sends the panel\'s controls as the lobby commands the server takes', () => {
        expect(botWatchMessage({ paused: true })).toEqual(['setBotWatch', { paused: true }]);
        expect(botWatchMessage({ maxThinkMs: 5000 })).toEqual(['setBotWatch', { maxThinkMs: 5000 }]);
        expect(botWatchMessage({ lookAhead: 3 })).toEqual(['setBotWatch', { lookAhead: 3 }]);
        expect(stepBotsMessage()).toEqual(['stepBots']);
    });

    it('shows what the bots are doing: playing, paused, which one is thinking, or the game over', () => {
        expect(botWatchStatus(botWatch())).toBe('Playing');
        expect(botWatchStatus(botWatch({ paused: true }))).toBe('Paused');
        expect(botWatchStatus(botWatch({ thinkingSeat: 'player-1' }))).toBe('Player 1 (Hard) is thinking…');
        expect(botWatchStatus(botWatch(), ['Player 2'])).toBe('The game is over');
        expect(seatLabel(botWatch().seats[2])).toBe('Player 3 (Easy)');
    });
});
