import React from 'react';
import { Box, Typography } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';

/**
 * Which side of the board a counter sits on: with the connected player, with the opponent shown, or unclaimed in between.
 * With several opponents (Twin Suns) a counter can be held by an opponent who is not shown ('other'): the board leaves it
 * out, and that opponent's panel shows it.
 */
type CounterSide = 'player' | 'opponent' | 'other' | 'unclaimed';

interface IClaimCounter {
    label: string;
    side: CounterSide;
    claimedThisRound: boolean;
}

interface IClaimCounterIndicatorsProps {
    playerId: string;
    opponentId: string;
    // Twin Suns: the opponents not shown on the board
    otherOpponentIds?: string[];
}

// height of one indicator plus the gap to the next one, used to stack indicators that share a side
const INDICATOR_STEP = '2.4rem';
// gap between an indicator and the board's right edge
const INDICATOR_RIGHT = '5px';
// in portrait the board runs under the chat drawer toggle, so unclaimed indicators (centred in the column) move left of it
const UNCLAIMED_RIGHT_PORTRAIT = '34px';

const sideColor: Record<CounterSide, string> = {
    player: 'var(--initiative-blue)',
    opponent: 'var(--initiative-red)',
    other: 'var(--initiative-red)',
    unclaimed: 'rgba(255, 255, 255, 0.7)',
};

const getClaimedSide = (playerClaimed: boolean, opponentClaimed: boolean, otherClaimed = false): CounterSide => {
    if (playerClaimed) {
        return 'player';
    }
    if (opponentClaimed) {
        return 'opponent';
    }
    return otherClaimed ? 'other' : 'unclaimed';
};

/**
 * Faux Suns replacement for the board's Initiative indicator. Shows Initiative, Plan and Blast, each moved to the
 * side of the player who holds it and filled in if it was claimed this round. Plan and Blast reset every round, so
 * when unclaimed they wait in the middle; Initiative always stays with whoever claimed it last.
 */
const ClaimCounterIndicators: React.FC<IClaimCounterIndicatorsProps> = ({ playerId, opponentId, otherOpponentIds = [] }) => {
    const { gameState } = useGame();
    const player = gameState.players[playerId];
    const opponent = gameState.players[opponentId];
    const otherOpponents = otherOpponentIds.map((id) => gameState.players[id]).filter((other) => !!other);
    const isMultiplayer = otherOpponents.length > 0;

    const planSide = getClaimedSide(!!player?.hasClaimedPlan, !!opponent?.hasClaimedPlan, otherOpponents.some((other) => other.hasClaimedPlan));
    const blastSide = getClaimedSide(!!player?.hasClaimedBlast, !!opponent?.hasClaimedBlast, otherOpponents.some((other) => other.hasClaimedBlast));
    // 1v1, the initiative is always with one of the two players. With several, it goes back to the middle when its holder
    // is eliminated (CR 11.3.4)
    const initiativeSide = isMultiplayer
        ? getClaimedSide(!!player?.hasInitiative, !!opponent?.hasInitiative, otherOpponents.some((other) => other.hasInitiative))
        : (player?.hasInitiative ? 'player' : 'opponent');

    const counters: IClaimCounter[] = ([
        { label: 'Initiative', side: initiativeSide, claimedThisRound: !!gameState.initiativeClaimed && initiativeSide !== 'unclaimed' },
        { label: 'Plan', side: planSide, claimedThisRound: planSide !== 'unclaimed' },
        { label: 'Blast', side: blastSide, claimedThisRound: blastSide !== 'unclaimed' },
    ] as IClaimCounter[]).filter((counter) => counter.side !== 'other');

    const unclaimedCount = counters.filter((counter) => counter.side === 'unclaimed').length;

    const getPosition = (counter: IClaimCounter, index: number) => {
        // indicators sharing a side stack outward from the board edge (or around the middle) in a fixed order
        const slot = counters.slice(0, index).filter((other) => other.side === counter.side).length;

        switch (counter.side) {
            case 'player':
                return { top: '100%', transform: `translateY(calc(-115% - ${slot} * ${INDICATOR_STEP}))` };
            case 'opponent':
                return { top: '5px', transform: `translateY(calc(${slot} * ${INDICATOR_STEP}))` };
            default:
                return { top: '50%', transform: `translateY(calc(-50% + ${slot - (unclaimedCount - 1) / 2} * ${INDICATOR_STEP}))` };
        }
    };

    const getDescription = (counter: IClaimCounter) => {
        if (counter.side === 'unclaimed') {
            return `${counter.label}: unclaimed`;
        }
        const holder = counter.side === 'player' ? player?.user?.username : opponent?.user?.username;
        return counter.claimedThisRound ? `${counter.label}: claimed by ${holder}` : `${counter.label}: held by ${holder}`;
    };

    // ----------------Styles----------------//
    const getIndicatorStyle = (counter: IClaimCounter, index: number) => {
        const color = sideColor[counter.side];
        return {
            ...getPosition(counter, index),
            position: 'absolute',
            right: INDICATOR_RIGHT,
            '@media (orientation: portrait)': {
                right: counter.side === 'unclaimed' ? UNCLAIMED_RIGHT_PORTRAIT : INDICATOR_RIGHT,
            },
            transition: 'transform .7s, top .7s, right .7s, background-color .3s, border-color .3s',
            borderRadius: '20px',
            borderWidth: '2px',
            borderStyle: 'solid',
            height: '2rem',
            width: 'auto',
            backgroundColor: counter.claimedThisRound ? color : 'rgba(0, 0, 0, 0.5)',
            borderColor: color,
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            h4: {
                margin: '0.2rem 1rem 0',
                textAlign: 'center',
                display: 'block',
                fontSize: '1em',
                fontWeight: 600,
                userSelect: 'none',
                color: counter.claimedThisRound ? 'black' : color,
            },
        };
    };

    return (
        <>
            {counters.map((counter, index) => (
                <Box
                    key={counter.label}
                    sx={getIndicatorStyle(counter, index)}
                    role="status"
                    aria-label={getDescription(counter)}
                    data-testid={`claim-counter-${counter.label.toLowerCase()}`}
                >
                    <Typography variant={'h4'}>{counter.label}</Typography>
                </Box>
            ))}
        </>
    );
};

export default ClaimCounterIndicators;
