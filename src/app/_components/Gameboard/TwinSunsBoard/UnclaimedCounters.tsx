import React from 'react';
import { Box } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { unclaimedCounters } from './twinSunsSeats';

/**
 * The counters nobody holds at the Twin Suns table, shown in the tray just above the connected player's action buttons:
 * Plan and Blast (and Credit and Restore, with the house rules) until they are claimed each round, and the initiative
 * once its holder is eliminated. Nothing shows when every counter is held. They stay on one line, labelled "Unclaimed"
 * when the tray has room for the label (the line also says so when hovered).
 */
const UnclaimedCounters: React.FC = () => {
    const { gameState } = useGame();
    const unclaimed = unclaimedCounters(gameState);

    // ----------------Styles----------------//
    const chipBorder = 2;
    const styles = {
        unclaimed: {
            flex: '0 0 auto',
            width: '100%',
            // The chips are laid out from the right and the label after them, to their left. A label that does not fit
            // wraps onto a second line, which is cut off: the line is one chip tall.
            display: 'flex',
            flexDirection: 'row-reverse',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: '4px',
            lineHeight: 1.3,
            height: `calc(1.3em + ${2 * chipBorder}px)`,
            overflowX: 'visible',
            overflowY: 'clip',
            fontSize: '0.72rem',
            whiteSpace: 'nowrap',
            color: 'rgba(255, 255, 255, 0.7)',
            textShadow: '1px 1px 3px black',
        },
        chips: {
            flex: '0 0 auto',
            display: 'flex',
            gap: '4px',
        },
        chip: {
            fontWeight: 600,
            borderRadius: '20px',
            padding: '0 8px',
            border: `${chipBorder}px solid rgba(255, 255, 255, 0.7)`,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
        },
    };

    if (unclaimed.length === 0) {
        return null;
    }

    return (
        <Box sx={styles.unclaimed} title="Counters nobody has claimed yet" data-testid="twin-suns-unclaimed-counters">
            <Box sx={styles.chips}>
                {unclaimed.map((counter) => <Box key={counter} component="span" sx={styles.chip}>{counter}</Box>)}
            </Box>
            <span>Unclaimed</span>
        </Box>
    );
};

export default UnclaimedCounters;
