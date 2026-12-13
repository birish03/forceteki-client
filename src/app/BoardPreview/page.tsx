/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import React, { useEffect, useState } from 'react';
import { notFound } from 'next/navigation';
import { Box, Typography } from '@mui/material';
import { GameStateProvider } from '@/app/_contexts/Game.context';
import { usePopup } from '@/app/_contexts/Popup.context';
import { PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';
import GameBoard from '@/app/GameBoard/page';

interface IBoardPreview {
    state: any;
    // the player whose view to draw; a spectator watches from the first seat
    connectedPlayer?: string;
    isSpectator?: boolean;
    // also open the connected player's menu prompt (a prompt with buttons), as a live game's socket layer would
    openPrompt?: boolean;
}

/** Opens the menu prompt's popup, the plain kind `GameProvider` opens for a prompt with buttons */
const PreviewPromptPopup = ({ promptState }: { promptState: any }) => {
    const { openPopup } = usePopup();
    useEffect(() => {
        if (promptState?.buttons?.length && promptState.menuTitle && promptState.promptUuid && !promptState.selectCardMode) {
            openPopup('default', { uuid: promptState.promptUuid, title: promptState.menuTitle, buttons: promptState.buttons, source: PopupSource.PromptState });
        }
    }, [openPopup, promptState]);
    return null;
};

/**
 * Development only: draws the game board from a game state, with no server, so a board the server captured (forceteki's
 * test/stateCaptures) can be looked at and screenshotted. Put `{ state, connectedPlayer?, isSpectator?, openPrompt? }` in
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
            {preview.openPrompt && <PreviewPromptPopup promptState={preview.state.players?.[preview.connectedPlayer ?? seats[0]]?.promptState} />}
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
