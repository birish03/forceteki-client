'use client';
import React, { useState } from 'react';
import { Box, Button, IconButton, TextField, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { IMoveNoteFormProps, MoveNoteKind } from './MoveNoteBox.types';

/** How long a note may be (forceteki's `MAX_MOVE_NOTE_LENGTH`) */
export const MAX_MOVE_NOTE_LENGTH = 1000;

/** The lobby message that saves a note on a move, with the board as it is */
export const moveNoteMessage = (kind: MoveNoteKind, text: string): [string, MoveNoteKind, string] => ['noteMove', kind, text.trim()];

/**
 * The note box itself: a button that opens it, a box to write in, and a button for each kind of note. Sending one empties
 * the box and says it was saved.
 */
export const MoveNoteForm: React.FC<IMoveNoteFormProps> = ({ onSend }) => {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [saved, setSaved] = useState<string | null>(null);
    const canSend = text.trim().length > 0 && text.length <= MAX_MOVE_NOTE_LENGTH;

    const send = (kind: MoveNoteKind) => {
        onSend(kind, text);
        setText('');
        setSaved(kind === MoveNoteKind.Mine ? 'Saved. Now make your move: it is added to the note.' : 'Saved, with the bots\' last moves.');
    };

    // ----------------Styles----------------//
    const styles = {
        panel: {
            position: 'fixed',
            left: '8px',
            bottom: '8px',
            width: open ? '320px' : 'auto',
            zIndex: 30,
            p: open ? 1.5 : 0.5,
            backgroundColor: 'rgba(10, 14, 24, 0.92)',
            border: '1px solid #3a4a66',
            borderRadius: '8px',
            color: '#fff',
        },
        header: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
        },
        field: {
            my: 1,
            '& .MuiInputBase-root': { color: '#fff', backgroundColor: 'rgba(255, 255, 255, 0.06)' },
        },
        buttons: {
            display: 'flex',
            gap: '8px',
        },
    };

    if (!open) {
        return (
            <Box sx={styles.panel}>
                <Button size="small" onClick={() => setOpen(true)} aria-label="Write a note on a move">Note</Button>
            </Box>
        );
    }

    return (
        <Box sx={styles.panel} data-testid="move-note-box">
            <Box sx={styles.header}>
                <Typography variant="h3">Note on a move</Typography>
                <IconButton size="small" aria-label="Hide the note box" onClick={() => setOpen(false)} sx={{ color: '#fff' }}>–</IconButton>
            </Box>
            <Typography variant="caption">
                My move: write why, then make the move. Bad bot move: right after the bot&apos;s move, what it should have done.
            </Typography>
            <TextField
                sx={styles.field}
                multiline
                minRows={3}
                maxRows={8}
                fullWidth
                size="small"
                value={text}
                inputProps={{ 'aria-label': 'Your note', maxLength: MAX_MOVE_NOTE_LENGTH }}
                onChange={(event) => {
                    setText(event.target.value);
                    setSaved(null);
                }}

                // the board's own keys must not take what is typed here
                onKeyDown={(event) => event.stopPropagation()}
            />
            <Box sx={styles.buttons}>
                <Button variant="contained" size="small" disabled={!canSend} onClick={() => send(MoveNoteKind.Mine)}>My move</Button>
                <Button variant="outlined" size="small" disabled={!canSend} onClick={() => send(MoveNoteKind.BotMove)}>Bad bot move</Button>
            </Box>
            {saved && <Typography variant="caption" role="status">{saved}</Typography>}
        </Box>
    );
};

/**
 * On a server that keeps notes on moves (the play test's, forceteki's `BOT_NOTES_DIR`): a player's note box, whose notes
 * are saved on that server with the board, to teach and test the bots.
 */
const MoveNoteBox: React.FC = () => {
    const { sendLobbyMessage } = useGame();
    return <MoveNoteForm onSend={(kind, text) => sendLobbyMessage(moveNoteMessage(kind, text))} />;
};

export default MoveNoteBox;
