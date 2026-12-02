/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { Box, Typography } from '@mui/material';
import { GameStateProvider } from '@/app/_contexts/Game.context';
import GameBoard from '@/app/GameBoard/page';

interface IBoardPreview {
    state: any;
    // the player whose view to draw; a spectator watches from the first seat
    connectedPlayer?: string;
    isSpectator?: boolean;
}

/**
 * Development only: draws the game board from a game state, with no server, so a board the server captured (forceteki's
 * test/stateCaptures) can be looked at and screenshotted. Put `{ state, connectedPlayer?, isSpectator? }` in
 * localStorage under `boardPreview` and open /BoardPreview. Clicks do nothing.
 */
const BoardPreview = () => {
    const [preview, setPreview] = useState<IBoardPreview | null>(null);

    useEffect(() => {
        try {
            const stored = localStorage.getItem('boardPreview');
            if (stored) {
                setPreview(JSON.parse(stored));
            }
        } catch (error) {
            console.error('BoardPreview: could not read the boardPreview state from localStorage', error);
        }
    }, []);

    if (!preview) {
        return (
            <Box sx={{ p: 4 }}>
                <Typography>Put a game state in localStorage under &quot;boardPreview&quot; to draw it here.</Typography>
            </Box>
        );
    }

    const seats: string[] = preview.state.seatOrder ?? Object.keys(preview.state.players);
    return (
        <GameStateProvider
            gameState={preview.state}
            connectedPlayer={preview.connectedPlayer ?? seats[0]}
            isSpectator={!!preview.isSpectator}
            emitGameMessage={() => undefined}
        >
            <GameBoard />
        </GameStateProvider>
    );
};

const BoardPreviewPage = () => {
    if (process.env.NODE_ENV !== 'development') {
        notFound();
    }
    return <BoardPreview />;
};

export default BoardPreviewPage;
