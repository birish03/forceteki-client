import React from 'react';
import { Box } from '@mui/material';
import GameCard from '@/app/_components/_sharedcomponents/Cards/GameCard';
import { CardStyle, ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useGame } from '@/app/_contexts/Game.context';
import { unitsInArena } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';
import { useElementSize } from '@/app/_hooks/useElementSize';
import { unitCardScale } from './twinSunsSeats';
import ClarityCardFrame from './clarity/ClarityCardFrame';
import { useClaritySnapshot, withShownDamage } from './clarity/ClarityContext';
import { IClarityGhost } from './clarity/ClarityStore';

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
 * the arena is measured, and the units are laid out in whichever number of columns lets them be largest.
 */
const SeatArena: React.FC<ISeatArenaProps> = ({ playerId, arena, alignToBottom }) => {
    const { gameState, distributionPromptData, getConnectedPlayerPrompt } = useGame();
    const units = unitsInArena(gameState, playerId, arena);
    const clarity = useClaritySnapshot();
    // the units defeated by the latest click, drawn where they were until their defeat is shown (the slow mode)
    const drawn: { card: ICardData; ghost?: IClarityGhost }[] = units.map((card: ICardData) => ({ card }));
    clarity.ghosts
        .filter((ghost) => ghost.playerId === playerId && ghost.arena === arena)
        .sort((first, second) => first.index - second.index)
        .forEach((ghost) => drawn.splice(Math.min(ghost.index, drawn.length), 0, { card: ghost.card, ghost }));
    const { ref, width, height } = useElementSize<HTMLDivElement>();
    // while damage or healing is being distributed here, room is kept below each row for the buttons under its units,
    // which the arena would otherwise cut off
    const distributing = !!distributionPromptData && getConnectedPlayerPrompt()?.promptType === 'distributeAmongTargets'
        && units.some((card: ICardData) => card.selectable);
    const rowGap = distributing ? VALUE_ADJUSTER_HEIGHT : GAP;
    const spaceBelow = distributing ? VALUE_ADJUSTER_HEIGHT : 0;
    // before the arena is measured (and where nothing is laid out, as in tests) the units are drawn at full size
    const unitWidth = width > 0 && height > 0 ? unitWidthFor(drawn.length, width, height, rowGap, spaceBelow) : MAX_UNIT_WIDTH;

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
                {drawn.map(({ card, ghost }) => (
                    <Box key={card.uuid} sx={styles.unit}>
                        <ClarityCardFrame uuid={card.uuid} ghost={ghost}>
                            <GameCard card={withShownDamage(clarity, card, !!ghost)} subcards={card.subcards} capturedCards={card.capturedCards} cardStyle={CardStyle.InPlay}/>
                        </ClarityCardFrame>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

export default SeatArena;
