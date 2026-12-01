import React from 'react';
import { Box } from '@mui/material';
import Board from '@/app/_components/Gameboard/Board/Board';
import TwinSunsOpponentPanels from '@/app/_components/Gameboard/_subcomponents/TwinSuns/TwinSunsOpponentPanels';
import { useFocusedOpponent } from '@/app/_components/Gameboard/_subcomponents/TwinSuns/useFocusedOpponent';
import { useGame } from '@/app/_contexts/Game.context';
import { IBoardProps } from '@/app/_components/Gameboard/GameboardTypes';

/**
 * The top of a Twin Suns (3-4 player) game board, in place of the 1v1 opponent tray and board: a panel for each
 * opponent, then the board with the player's arenas against those of the opponent they are looking at. The player's
 * own tray below is the same as 1v1.
 */
const TwinSunsBoard: React.FC<IBoardProps> = ({ sidebarOpen }) => {
    const { gameState, connectedPlayer, getOpponents } = useGame();
    const opponentIds = getOpponents(connectedPlayer);
    const [focusedOpponentId, setFocusedOpponentId] = useFocusedOpponent(gameState, opponentIds);

    return (
        <>
            <Box sx={{ height: '21dvh' }}>
                <TwinSunsOpponentPanels
                    opponentIds={opponentIds}
                    focusedOpponentId={focusedOpponentId}
                    onFocus={setFocusedOpponentId}
                />
            </Box>
            <Box sx={{ height: '61dvh', position: 'relative', zIndex: 2 }}>
                <Board sidebarOpen={sidebarOpen} opponentId={focusedOpponentId} />
            </Box>
        </>
    );
};

export default TwinSunsBoard;
