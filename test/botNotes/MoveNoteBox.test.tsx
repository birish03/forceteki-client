import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import { MoveNoteForm, moveNoteMessage } from '@/app/_components/Gameboard/MoveNoteBox/MoveNoteBox';
import { MoveNoteKind } from '@/app/_components/Gameboard/MoveNoteBox/MoveNoteBox.types';
import { theme } from '@/app/_theme/theme';

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

// The play test: a player writes a note on a move in a game against bots, which the server saves with the board
describe('The note box', () => {
    it('opens from its button, and sends a note on the player\'s own move', () => {
        const onSend = vi.fn();
        withTheme(<MoveNoteForm onSend={onSend} />);

        fireEvent.click(screen.getByRole('button', { name: 'Write a note on a move' }));
        expect((screen.getByRole('button', { name: 'My move' }) as HTMLButtonElement).disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Your note'), { target: { value: 'saving Rukh for their leader' } });
        fireEvent.click(screen.getByRole('button', { name: 'My move' }));

        expect(onSend).toHaveBeenCalledWith(MoveNoteKind.Mine, 'saving Rukh for their leader');
        expect((screen.getByLabelText('Your note') as HTMLTextAreaElement).value).toBe('');
        expect(screen.getByRole('status').textContent).toContain('Now make your move');
    });

    it('sends a note on a bot\'s move', () => {
        const onSend = vi.fn();
        withTheme(<MoveNoteForm onSend={onSend} />);

        fireEvent.click(screen.getByRole('button', { name: 'Write a note on a move' }));
        fireEvent.change(screen.getByLabelText('Your note'), { target: { value: 'it should have attacked the Rancor Keeper' } });
        fireEvent.click(screen.getByRole('button', { name: 'Bad bot move' }));

        expect(onSend).toHaveBeenCalledWith(MoveNoteKind.BotMove, 'it should have attacked the Rancor Keeper');
    });

    it('is sent to the lobby as the server takes it', () => {
        expect(moveNoteMessage(MoveNoteKind.Mine, '  keep  ')).toEqual(['noteMove', 'mine', 'keep']);
    });
});
