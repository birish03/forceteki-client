import React from 'react';
import { Box } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import BoardPrompt from '@/app/_components/Gameboard/_subcomponents/BoardPrompt';
import TwinSunsSeat from './TwinSunsSeat';
import { SeatPosition, seatPositionsFor, unclaimedCounters } from './twinSunsSeats';

const gridAreas: Record<SeatPosition, string> = {
    [SeatPosition.TopLeft]: 'topLeft',
    [SeatPosition.TopRight]: 'topRight',
    [SeatPosition.BottomLeft]: 'bottomLeft',
    [SeatPosition.BottomRight]: 'bottomRight',
    [SeatPosition.Bottom]: 'bottom',
};

/**
 * The Twin Suns (3-4 player) table, above the connected player's own tray. With four players every player has a quarter:
 * the connected player bottom left, then the others clockwise in turn order. With three, the connected player has the
 * whole bottom row and the others the top quarters. All arenas, leaders and bases are in view at once, with the bases
 * towards the middle and the prompt between them.
 */
const TwinSunsBoard: React.FC = () => {
    const { gameState, connectedPlayer, getOpponents } = useGame();
    const seatedPlayers = [connectedPlayer, ...getOpponents(connectedPlayer)];
    const seatPositions = seatPositionsFor(seatedPlayers.length);
    const unclaimed = unclaimedCounters(gameState);

    // ----------------Styles----------------//
    const styles = {
        table: {
            height: '100%',
            boxSizing: 'border-box',
            padding: '0.5rem 0.75rem 0',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gridTemplateRows: 'minmax(0, 1fr) auto minmax(0, 1fr)',
            gridTemplateAreas: seatPositions.includes(SeatPosition.Bottom)
                ? '"topLeft topRight" "middle middle" "bottom bottom"'
                : '"topLeft topRight" "middle middle" "bottomLeft bottomRight"',
            columnGap: '0.6rem',
            rowGap: '0.25rem',
        },
        middle: {
            gridArea: 'middle',
            position: 'relative',
            height: '2.6rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
        },
        unclaimed: {
            position: 'absolute',
            right: '0.5rem',
            display: 'flex',
            gap: '4px',
            alignItems: 'center',
            fontSize: '0.75rem',
            color: 'rgba(255, 255, 255, 0.7)',
        },
        unclaimedChip: {
            fontWeight: 600,
            borderRadius: '20px',
            padding: '0 8px',
            border: '2px solid rgba(255, 255, 255, 0.7)',
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
    };

    return (
        <Box sx={styles.table} data-testid="twin-suns-table">
            {seatedPlayers.map((playerId, index) => (
                <Box key={playerId} sx={{ gridArea: gridAreas[seatPositions[index]], minHeight: 0, minWidth: 0 }}>
                    <TwinSunsSeat playerId={playerId} position={seatPositions[index]} />
                </Box>
            ))}
            <Box sx={styles.middle}>
                <BoardPrompt containerSx={{ flex: '0 1 auto', height: '100%' }} />
                {unclaimed.length > 0 && (
                    <Box sx={styles.unclaimed} data-testid="twin-suns-unclaimed-counters">
                        <span>Unclaimed</span>
                        {unclaimed.map((counter) => <Box key={counter} component="span" sx={styles.unclaimedChip}>{counter}</Box>)}
                    </Box>
                )}
            </Box>
        </Box>
    );
};

export default TwinSunsBoard;
