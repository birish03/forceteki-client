import React from 'react';
import { Box } from '@mui/material';
import { debugBorder, isBreakpointOverlayEnabled } from '@/app/_utils/debug';
import useScreenOrientation from '@/app/_utils/useScreenOrientation';
import GameCard from '../../_sharedcomponents/Cards/GameCard';
import { ICardData, CardStyle } from '../../_sharedcomponents/Cards/CardTypes';
import { IUnitsBoardProps } from '@/app/_components/Gameboard/GameboardTypes';
import { useGame } from '@/app/_contexts/Game.context';
import BreakpointOverlay from './BreakpointOverlay';
import { unitsInArena } from './arenaUnits';
import TokenStack from '../../_sharedcomponents/Cards/TokenStack';
import { stackUnits } from './unitStacking';

const UnitsBoard: React.FC<IUnitsBoardProps> = ({
    arena
}) => {
    const { isPortrait } = useScreenOrientation();
    // ------------------------CONTEXT------------------------//
    const { gameState, connectedPlayer, getOpponent, distributionPromptData } = useGame();

    const playerUnits = unitsInArena(gameState, connectedPlayer, arena);
    const opponentUnits = unitsInArena(gameState, getOpponent(connectedPlayer), arena);

    const playerGroups = stackUnits(playerUnits, gameState, distributionPromptData);
    const opponentGroups = stackUnits(opponentUnits, gameState, distributionPromptData);

    // Portrait mode grid configuration -- far less here as we are dealing with
    // one set of breakpoints (we don't have landscape ones.. yet)
    const portraitGridTemplateColumns = {
        xs: 'repeat(2, minmax(3.5rem, 5.5rem))',
        // sm: 'repeat(3, minmax(0.5rem, 5rem))',
        // iphoneSE: 'repeat(3, minmax(0.5rem, 5rem))',
        // iphone12: 'repeat(3, minmax(3.5rem, 5rem))',
        md: 'repeat(3, minmax(3.5rem, 5.5em))',
        // iphone14max: 'repeat(3, minmax(1rem, 5rem))',
        // ipadMini: 'repeat(3, minmax(3.5rem, 5.5rem))',
        // ipadAir: 'repeat(3, minmax(3.5rem, 6rem))',
        lg: 'repeat(3, minmax(3.5rem, 6rem))',
        // ipadPro: 'repeat(3, minmax(3.5rem, 7rem))',
        // xl: 'repeat(5, minmax(3.5rem, 7rem))',
        // xxl: 'repeat(6, minmax(3.5rem, 7rem))',
        // xxxl: 'repeat(10, minmax(3.5rem, 7rem))'
    };
    
    // Landscape mode grid configuration
    const landscapeGridTemplateColumns = {
        xs: 'repeat(4, minmax(3.0rem, 5.5rem))',
        // sm: 'repeat(3, minmax(0.5rem, 5rem))',
        // iphoneSE: 'repeat(3, minmax(0.5rem, 5rem))',
        // iphone12: 'repeat(3, minmax(3.5rem, 5rem))',
        // md: 'repeat(3, minmax(3.5rem, 5.5em))',
        // iphone14max: 'repeat(3, minmax(1rem, 5rem))',
        ipadMini: 'repeat(4, minmax(3.5rem, 5.5rem))',
        // ipadAir: 'repeat(3, minmax(3.5rem, 6rem))',
        lg: 'repeat(4, minmax(3.5rem, 6rem))',
        ipadPro: 'repeat(4, minmax(3.5rem, 7rem))',
        xl: 'repeat(5, minmax(3.5rem, 7rem))',
        xxl: 'repeat(6, minmax(3.5rem, 7rem))',
        xxxl: 'repeat(10, minmax(3.5rem, 7rem))'
    };
    
    // Use appropriate grid template based on orientation
    const responsiveGridTemplateColumns = isPortrait ? portraitGridTemplateColumns : landscapeGridTemplateColumns;

    const styles = {
        mainBoxStyle: {
            position: 'relative',
            height: '100%',
            width: '100%',
            padding: '3rem 0.5rem',
            overflow: 'hidden',
        },
        containerStyle: {
            ...debugBorder('green'),
            height: '100%',
            justifyContent: 'space-between',
            display: 'flex',
            flexDirection: 'column',
        },
        opponentGridStyle: {
            ...debugBorder('red'),
            display: 'grid',
            gap: 'clamp(2px, .5vw, 10px)',
            direction: arena === 'groundArena' ? 'ltr' : 'rtl',
            gridTemplateColumns: responsiveGridTemplateColumns,
            alignContent: 'start',
            justifyContent: 'start',
        },
        playerGridStyle: {
            ...debugBorder('blue'),
            display: 'grid',
            gap: 'clamp(5px, .5vw, 10px)',
            direction: arena === 'groundArena' ? 'ltr' : 'rtl',
            gridTemplateColumns: responsiveGridTemplateColumns,
            alignContent: 'end',
            justifyContent: 'start',
            
        },
        unitStyle: {
            // The space arena grids are RTL only to fill from the right; card contents stay LTR.
            direction: 'ltr',
        },
    };

    const renderGroup = (group: ICardData[]) => (
        <Box key={group[0].uuid} sx={styles.unitStyle}>
            {group.length > 1 ? (
                <TokenStack cards={group} />
            ) : (
                <GameCard card={group[0]} subcards={group[0].subcards} capturedCards={group[0].capturedCards} cardStyle={CardStyle.InPlay}/>
            )}
        </Box>
    );

    return (
        <Box sx={styles.mainBoxStyle}>
            <Box sx={styles.containerStyle}>
                {/* Opponent's Ground Units */}
                <Box sx={styles.opponentGridStyle}>
                    {opponentGroups.map(renderGroup)}
                </Box>
                {/* Enforce some minimum spacing between the two player's grids */}
                <Box sx={{ flex: '1 1 10px', minHeight: '10px', width: '100%' }} />
                {/* Player's Ground Units */}
                <Box sx={styles.playerGridStyle}>
                    {playerGroups.map(renderGroup)}
                </Box>
            </Box>
            {/* Show BreakpointOverlay when enabled in environment variables */}
            {isBreakpointOverlayEnabled() && <BreakpointOverlay />}
        </Box>
    );
};

export default UnitsBoard;