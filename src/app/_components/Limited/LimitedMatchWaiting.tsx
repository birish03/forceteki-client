import React from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useGame } from '@/app/_contexts/Game.context';
import { LimitedPath } from '@/app/_utils/limited';
import { headingSx, hintSx, panelSx } from './limitedStyles';

/** Between a player's Sealed or Draft deck and their game: until the friend who agreed to play has come too */
const LimitedMatchWaiting: React.FC = () => {
    const { lobbyState, connectedPlayer, sendMessage } = useGame();
    const router = useRouter();

    if (!lobbyState || lobbyState.gameOngoing) {
        return null;
    }
    const opponent = lobbyState.users.find(({ id }: { id: string }) => id !== connectedPlayer);
    const goBack = () => {
        sendMessage('manualDisconnect');
        router.push(LimitedPath);
    };

    return (
        <Box sx={{ height: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', boxSizing: 'border-box' }}>
            <Box sx={{ ...panelSx, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', maxWidth: '26rem', textAlign: 'center' }} role="status">
                {opponent && <CircularProgress size="2.5rem" />}
                <Typography sx={headingSx}>{opponent ? `Waiting for ${opponent.username}` : 'Your friend did not come'}</Typography>
                <Typography sx={hintSx}>{opponent ? 'The game starts as soon as they are here.' : 'Ask them again from your deck.'}</Typography>
                <Button variant="outlined" onClick={goBack}>Back to my deck</Button>
            </Box>
        </Box>
    );
};

export default LimitedMatchWaiting;
