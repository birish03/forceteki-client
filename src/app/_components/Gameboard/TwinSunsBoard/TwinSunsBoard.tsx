import React, { useRef } from 'react';
import { Box } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import BoardPrompt from '@/app/_components/Gameboard/_subcomponents/BoardPrompt';
import TwinSunsSeat from './TwinSunsSeat';
import { SeatPosition, seatPositionsFor } from './twinSunsSeats';
import { ClarityProvider } from './clarity/ClarityContext';
import ClarityArrows from './clarity/ClarityArrows';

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
 * towards the middle. The prompt sits on the line between the top and bottom seats, over the edges of the bases (it
 * lets clicks through to them), so the seats have all the height. The counters nobody holds are in the tray.
 */
const TwinSunsBoard: React.FC = () => {
    const { connectedPlayer, getOpponents } = useGame();
    const seatedPlayers = [connectedPlayer, ...getOpponents(connectedPlayer)];
    const seatPositions = seatPositionsFor(seatedPlayers.length);
    const tableRef = useRef<HTMLDivElement>(null);

    // ----------------Styles----------------//
    const styles = {
        table: {
            position: 'relative',
            height: '100%',
            boxSizing: 'border-box',
            padding: '0.5rem 0.75rem 0',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            // the middle row has no height: the prompt in it overflows onto the seats above and below
            gridTemplateRows: 'minmax(0, 1fr) 0 minmax(0, 1fr)',
            gridTemplateAreas: seatPositions.includes(SeatPosition.Bottom)
                ? '"topLeft topRight" "middle middle" "bottom bottom"'
                : '"topLeft topRight" "middle middle" "bottomLeft bottomRight"',
            columnGap: '0.6rem',
            rowGap: '0.3rem',
        },
        middle: {
            gridArea: 'middle',
            position: 'relative',
            zIndex: 3,
            height: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
        },
    };

    return (
        <ClarityProvider>
            <Box sx={styles.table} data-testid="twin-suns-table" ref={tableRef}>
                {seatedPlayers.map((playerId, index) => (
                    <Box key={playerId} sx={{ gridArea: gridAreas[seatPositions[index]], minHeight: 0, minWidth: 0 }}>
                        <TwinSunsSeat playerId={playerId} position={seatPositions[index]} />
                    </Box>
                ))}
                <Box sx={styles.middle} data-testid="twin-suns-prompt">
                    {/* a little smaller than on the 1v1 board, so it covers less of the bases and details it sits over */}
                    <BoardPrompt containerSx={{ flex: '0 1 auto', height: 0, minHeight: 0, fontSize: '0.85rem' }} />
                </Box>
                <ClarityArrows tableRef={tableRef} />
            </Box>
        </ClarityProvider>
    );
};

export default TwinSunsBoard;
