import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { MoveNowPill, moveNowMessage } from '@/app/_components/Gameboard/MoveNowButton/MoveNowButton';
import { theme } from '@/app/_theme/theme';

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

// A game with bots: while a bot thinks about its move, a player may have it make the move now
describe('The Move now button', () => {
    it('says which bot is thinking, and asks once for its move', () => {
        const onMoveNow = vi.fn();
        withTheme(<MoveNowPill botName="IG-88 (bot)" onMoveNow={onMoveNow} />);

        expect(screen.getByRole('status').textContent).toContain('IG-88 (bot) is thinking');
        fireEvent.click(screen.getByRole('button', { name: 'Move now' }));

        expect(onMoveNow).toHaveBeenCalledTimes(1);
        const waiting = screen.getByRole('button', { name: 'Moving…' }) as HTMLButtonElement;
        expect(waiting.disabled).toBe(true);
    });

    it('is sent to the lobby as the server takes it', () => {
        expect(moveNowMessage()).toEqual(['hurryBot']);
    });
});
