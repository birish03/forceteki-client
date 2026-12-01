import React from 'react';
import { Box } from '@mui/material';
import GameCard from '@/app/_components/_sharedcomponents/Cards/GameCard';
import { CardStyle, ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useGame } from '@/app/_contexts/Game.context';
import { unitsInArena } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';

interface ISeatArenaProps {
    playerId: string;
    arena: 'spaceArena' | 'groundArena';
    // the units sit on the side of the arena nearest the middle of the table
    alignToBottom: boolean;
}

// an arena is about this much wider than it is tall, which decides how many columns its units are laid out in
const ARENA_ASPECT_RATIO = 1.3;
// a unit with upgrades is taller than it is wide; this leaves room for a strip or two below each unit
const UNIT_HEIGHT_RATIO = 1.25;
const GAP = '6px';

/**
 * One player's units in one arena at the Twin Suns table. The units shrink as the arena fills so they all stay in view:
 * the columns are chosen for the arena's shape, and each unit is as large as both its row and its column allow
 * (measured with container query units against the arena box).
 */
const SeatArena: React.FC<ISeatArenaProps> = ({ playerId, arena, alignToBottom }) => {
    const { gameState } = useGame();
    const units = unitsInArena(gameState, playerId, arena);

    const columns = Math.max(1, Math.ceil(Math.sqrt(units.length * ARENA_ASPECT_RATIO)));
    const rows = Math.max(1, Math.ceil(units.length / columns));
    const unitWidth = `min(7.5rem, calc((100cqw - ${columns - 1} * ${GAP}) / ${columns}), calc((100cqh - ${rows - 1} * ${GAP}) / ${rows} / ${UNIT_HEIGHT_RATIO}))`;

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
            containerType: 'size',
            display: 'flex',
            flexWrap: 'wrap',
            gap: GAP,
            justifyContent: 'center',
            alignContent: alignToBottom ? 'flex-end' : 'flex-start',
            overflow: 'hidden',
        },
        unit: {
            width: unitWidth,
        },
    };

    return (
        <Box sx={styles.arena} data-testid={`twin-suns-${arena}-${playerId}`}>
            <Box sx={styles.units}>
                {units.map((card: ICardData) => (
                    <Box key={card.uuid} sx={styles.unit}>
                        <GameCard card={card} subcards={card.subcards} capturedCards={card.capturedCards} cardStyle={CardStyle.InPlay}/>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

export default SeatArena;
