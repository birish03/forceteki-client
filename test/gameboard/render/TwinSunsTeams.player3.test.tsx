/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import TwinSunsBoard from '@/app/_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import ChatDrawer from '@/app/_components/Gameboard/_subcomponents/Overlays/ChatDrawer/ChatDrawer';
import { MatchmakingType } from '@/app/_constants/constants';
import { loadRenderCapture, renderGameState } from '../../helpers/gameState';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/app/_contexts/User.context', () => ({
    useUser: () => ({ user: null, anonymousUserId: null }),
}));

// The capture: 2v2 Twin Suns, player1 and player3 against player2 and player4, seen by player3 while player2 takes
// their turn. player1 holds Open Fire and Resupply.
const state = () => loadRenderCapture('twinSunsTeams', 'player3');

const seatOf = (playerId: string) => screen.getByTestId(`twin-suns-seat-${playerId}`);
const infoOf = (playerId: string) => screen.getByTestId(`twin-suns-info-${playerId}`);

// 2v2 Twin Suns is played in a private lobby, where chat is always on
const renderChat = (capture: any) => renderGameState(
    <ChatDrawer sidebarOpen={true} toggleSidebar={() => undefined} preferenceToggle={() => undefined} />,
    capture,
    'player3',
    {
        lobbyState: {
            gameType: MatchmakingType.PrivateLobby,
            users: Object.values<any>(capture.players).map((player) => ({ id: player.id, username: player.name, authenticated: true })),
            gameChat: { typingState: {} },
        },
    },
);

const sendChat = (text: string) => {
    const input = screen.getByPlaceholderText('Chat');
    fireEvent.change(input, { target: { value: text } });
    fireEvent.keyDown(input, { key: 'Enter' });
};

describe('The 2v2 Twin Suns table, seen by player3', () => {
    it('seats player3 bottom left and their teammate player1 across from them', () => {
        renderGameState(<TwinSunsBoard />, state(), 'player3');

        expect(seatOf('333').dataset.seatPosition).toBe('bottomLeft');
        expect(seatOf('444').dataset.seatPosition).toBe('topLeft');
        expect(seatOf('111').dataset.seatPosition).toBe('topRight');
        expect(seatOf('222').dataset.seatPosition).toBe('bottomRight');
        expect(within(infoOf('111')).getByTestId('twin-suns-teammate')).toBeTruthy();
        expect(within(infoOf('111')).getByTestId('twin-suns-count-hand').textContent).toBe('2');
    });

    it('chats with the table, or with the team only', () => {
        const capture = state();
        expect(capture.teams).toBeDefined();
        const { sent } = renderChat(capture);

        expect(screen.getByRole('button', { name: 'Table' }).getAttribute('aria-pressed')).toBe('true');
        sendChat('good luck all');

        fireEvent.click(screen.getByRole('button', { name: 'Team' }));
        sendChat('take the left base');

        expect(sent.mock.calls).toEqual([[['chat', 'good luck all']], [['teamChat', 'take the left base']]]);
    });

    it('shows the team\'s messages in the team chat, the teammate\'s in player3\'s colour', () => {
        // the captures leave chat out, so this adds player1's message to the team chat, as the server's GameChat records it
        const fromPlayer1 = [{ name: 'player1', id: '111', type: 'playerChat' }, ' take the left base'];
        const capture = { ...state(), teamChat: [{ date: '2026-12-05T00:00:00.000Z', message: fromPlayer1 }] };
        renderChat(capture);

        expect(screen.queryByText(/take the left base/)).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Team' }));

        expect(screen.getByText(/take the left base/)).toBeTruthy();
        expect(screen.getByText('player1').style.color).toBe('var(--initiative-blue)');
    });
});
