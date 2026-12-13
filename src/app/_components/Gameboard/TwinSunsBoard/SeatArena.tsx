import React from 'react';
import { Box } from '@mui/material';
import GameCard from '@/app/_components/_sharedcomponents/Cards/GameCard';
import TokenStack from '@/app/_components/_sharedcomponents/Cards/TokenStack';
import { CardStyle, ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useGame } from '@/app/_contexts/Game.context';
import { unitsInArena } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';
import { stackUnits } from '@/app/_components/Gameboard/_subcomponents/unitStacking';
import { useElementSize } from '@/app/_hooks/useElementSize';
import { unitCardScale } from './twinSunsSeats';

interface ISeatArenaProps {
    playerId: string;
    arena: 'spaceArena' | 'groundArena';
    // the units sit on the side of the arena nearest the middle of the table
    alignToBottom: boolean;
}

// a unit with upgrades is taller than it is wide; this leaves room for a strip or two below each unit
const UNIT_HEIGHT_RATIO = 1.25;
// the largest a unit is drawn, in px, when its arena has room to spare
const MAX_UNIT_WIDTH = 96;
const GAP = 6;
// the -1 / +1 buttons of a damage or healing distribution hang below each unit that can take some (CardValueAdjuster)
const VALUE_ADJUSTER_HEIGHT = 34;

/**
 * The width of each of `count` units in a `width` x `height` box: the largest the best number of columns allows.
 * `rowGap` is the space between rows, and below the last one (`spaceBelow`) is kept clear as well.
 */
export const unitWidthFor = (count: number, width: number, height: number, rowGap = GAP, spaceBelow = 0): number => {
    let best = 0;
    for (let columns = 1; columns <= Math.max(1, count); columns++) {
        const rows = Math.ceil(Math.max(1, count) / columns);
        const fit = Math.min((width - (columns - 1) * GAP) / columns, ((height - spaceBelow - (rows - 1) * rowGap) / rows) / UNIT_HEIGHT_RATIO);
        best = Math.max(best, fit);
    }
    return Math.max(0, Math.min(MAX_UNIT_WIDTH, Math.floor(best)));
};

/**
 * One player's units in one arena at the Twin Suns table. The units shrink as the arena fills so they all stay in view:
 * the arena is measured, and the units are laid out in whichever number of columns lets them be largest. Identical
 * tokens share a stack, as on the two-player board, and a stack takes the room of one unit.
 */
const SeatArena: React.FC<ISeatArenaProps> = ({ playerId, arena, alignToBottom }) => {
    const { gameState, distributionPromptData, getConnectedPlayerPrompt } = useGame();
    const units = unitsInArena(gameState, playerId, arena);
    const groups = stackUnits(units, gameState, distributionPromptData);
    const { ref, width, height } = useElementSize<HTMLDivElement>();
    // while damage or healing is being distributed here, room is kept below each row for the buttons under its units,
    // which the arena would otherwise cut off
    const distributing = !!distributionPromptData && getConnectedPlayerPrompt()?.promptType === 'distributeAmongTargets'
        && units.some((card: ICardData) => card.selectable);
    const rowGap = distributing ? VALUE_ADJUSTER_HEIGHT : GAP;
    const spaceBelow = distributing ? VALUE_ADJUSTER_HEIGHT : 0;
    // before the arena is measured (and where nothing is laid out, as in tests) the units are drawn at full size
    const unitWidth = width > 0 && height > 0 ? unitWidthFor(groups.length, width, height, rowGap, spaceBelow) : MAX_UNIT_WIDTH;

    // ----------------Styles----------------//
    const styles = {
        arena: {
            flex: '1 1 0',
            minWidth: 0,
            height: '100%',
            boxSizing: 'border-box',
            padding: '6px',
            borderRadius: '10px',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            background: 'rgba(0, 0, 0, 0.25)',
        },
        // the box the units are measured against
        units: {
            width: '100%',
            height: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            columnGap: `${GAP}px`,
            rowGap: `${rowGap}px`,
            paddingBottom: `${spaceBelow}px`,
            boxSizing: 'border-box',
            justifyContent: 'center',
            alignContent: alignToBottom ? 'flex-end' : 'flex-start',
            overflow: 'hidden',
        },
        unit: {
            width: `${unitWidth}px`,
            ...unitCardScale,
        },
    };

    return (
        <Box sx={styles.arena} data-testid={`twin-suns-${arena}-${playerId}`}>
            <Box sx={styles.units} ref={ref}>
                {groups.map((group: ICardData[]) => (
                    <Box key={group[0].uuid} sx={styles.unit}>
                        {group.length > 1 ? (
                            <TokenStack cards={group}/>
                        ) : (
                            <GameCard card={group[0]} subcards={group[0].subcards} capturedCards={group[0].capturedCards} cardStyle={CardStyle.InPlay}/>
                        )}
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

export default SeatArena;
