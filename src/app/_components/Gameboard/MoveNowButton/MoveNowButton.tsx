'use client';
import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { IMoveNowPillProps } from './MoveNowButton.types';

/** The lobby message that has the bot thinking about its move make it now, with the best it has found */
export const moveNowMessage = (): [string] => ['hurryBot'];

/** Says which bot is thinking, with a button to have it move now; once clicked, the button waits for the move */
export const MoveNowPill: React.FC<IMoveNowPillProps> = ({ botName, onMoveNow }) => {
    const [asked, setAsked] = useState(false);

    // ----------------Styles----------------//
    const styles = {
        pill: {
            position: 'fixed',
            top: '8px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            px: 1.5,
            py: 0.5,
            backgroundColor: 'rgba(10, 14, 24, 0.92)',
            border: '1px solid #3a4a66',
            borderRadius: '8px',
            color: '#fff',
        },
    };

    return (
        <Box sx={styles.pill} role="status">
            <Typography variant="caption">{botName} is thinking…</Typography>
            <Button
                size="small"
                variant="outlined"
                disabled={asked}
                onClick={() => {
                    setAsked(true);
                    onMoveNow();
                }}
            >
                {asked ? 'Moving…' : 'Move now'}
            </Button>
        </Box>
    );
};

/**
 * While a bot is thinking about its move (forceteki's `thinkingBotId` in the lobby state), a button that has it make the
 * move now, with the best it has found. It is shown again, ready, each time a bot starts thinking.
 */
const MoveNowButton: React.FC = () => {
    const { lobbyState, sendLobbyMessage } = useGame();
    const thinkingBotId: string | null = lobbyState?.thinkingBotId ?? null;
    if (!thinkingBotId) {
        return null;
    }
    const botName = lobbyState.users?.find((user: { id: string }) => user.id === thinkingBotId)?.username ?? 'A bot';
    return <MoveNowPill key={thinkingBotId} botName={botName} onMoveNow={() => sendLobbyMessage(moveNowMessage())} />;
};

export default MoveNowButton;
