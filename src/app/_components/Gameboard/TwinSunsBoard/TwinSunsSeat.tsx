import React from 'react';
import { Box } from '@mui/material';
import { useGame } from '@/app/_contexts/Game.context';
import { sideColorOf } from '@/app/_utils/teams';
import LeaderBaseCard from '@/app/_components/_sharedcomponents/Cards/LeaderBaseCard';
import { ICardData, LeaderBaseCardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import OngoingEffectsPanel from '@/app/_components/Gameboard/_subcomponents/PlayerTray/OngoingEffectsPanel';
import { cardsCapturedBy } from '@/app/_components/Gameboard/_subcomponents/arenaUnits';
import SeatArena from './SeatArena';
import SeatInfo from './SeatInfo';
import { isFullWidthSeat, isLeftSeat, isTopSeat, leaderBaseCardScale, SeatPosition } from './twinSunsSeats';
import ClarityCardFrame from './clarity/ClarityCardFrame';
import { useClaritySnapshot, withShownDamage } from './clarity/ClarityContext';

interface ITwinSunsSeatProps {
    playerId: string;
    position: SeatPosition;
}

/**
 * One player's quarter of the Twin Suns table. It faces the middle: the player's leaders and base sit beside the middle of
 * the table (the bases on the inner side, so the four bases are together in the centre), with the player's name,
 * counters and card counts between them, and their space and ground arenas further out, up to the outer edge. A seat
 * the width of the table (the connected player's, with three players) has its leaders, details and base side by side
 * in the middle.
 */
const TwinSunsSeat: React.FC<ITwinSunsSeatProps> = ({ playerId, position }) => {
    const { gameState, connectedPlayer } = useGame();
    const player = gameState.players[playerId];
    const isTop = isTopSeat(position);
    const isLeft = isLeftSeat(position);
    const isFullWidth = isFullWidthSeat(position);
    // in 2v2 the teammate's seat is on the connected player's side
    const sideColor = sideColorOf(gameState, connectedPlayer, playerId);
    const isTheirTurn = !player.isEliminated && player.isActionPhaseActivePlayer === true;
    // 2v2: a player whose base is defeated plays on, with the base greyed out
    const isBaseDefeated = !player.isEliminated && !!player.baseDefeated;

    const leaders: ICardData[] = player.leaders ?? [];
    const base: ICardData | undefined = player.base;
    const baseCapturedCards = cardsCapturedBy(gameState, base?.uuid);
    const clarity = useClaritySnapshot();

    // ----------------Styles----------------//
    const styles = {
        seat: {
            position: 'relative',
            minWidth: 0,
            minHeight: 0,
            height: '100%',
            display: 'flex',
            flexDirection: isTop ? 'column' : 'column-reverse',
            gap: '0.35rem',
            padding: '0.35rem',
            boxSizing: 'border-box',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(0, 0, 0, 0.2)',
            boxShadow: isTheirTurn ? `0 0 0 2px ${sideColor}, 0 0 18px ${sideColor}` : 'none',
            transition: 'box-shadow .5s',
            filter: player.isEliminated ? 'grayscale(1) brightness(0.55)' : 'none',
        },
        arenas: {
            flex: '1 1 0',
            minHeight: 0,
            display: 'flex',
            gap: '0.35rem',
        },
        command: {
            // leaders and bases are drawn small: hovering one shows the whole card
            flex: '0 0 25%',
            minHeight: 0,
            display: 'flex',
            flexDirection: isLeft || isFullWidth ? 'row' : 'row-reverse',
            justifyContent: isFullWidth ? 'center' : 'space-between',
            alignItems: 'center',
            gap: isFullWidth ? '1.5rem' : '0.5rem',
        },
        leaders: {
            height: '100%',
            display: 'flex',
            flexDirection: isLeft ? 'row' : 'row-reverse',
            gap: '0.4rem',
            minWidth: 0,
        },
        // a leader or base card, as large as the row is tall
        landscapeCard: {
            height: '100%',
            aspectRatio: '1.39',
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
        },
        landscapeCardInner: {
            width: '100%',
            ...leaderBaseCardScale,
        },
        defeatedBase: {
            filter: 'grayscale(1) brightness(0.55)',
        },
    };

    return (
        <Box sx={styles.seat} role="region" aria-label={`${player.user?.username ?? player.name}'s seat`} data-testid={`twin-suns-seat-${playerId}`} data-seat-position={position}>
            <Box sx={styles.arenas}>
                <SeatArena playerId={playerId} arena="spaceArena" alignToBottom={isTop} />
                <SeatArena playerId={playerId} arena="groundArena" alignToBottom={isTop} />
            </Box>
            <Box sx={styles.command}>
                <Box sx={styles.leaders}>
                    {leaders.map((leader) => (
                        <Box key={leader.uuid} sx={styles.landscapeCard}>
                            <Box sx={styles.landscapeCardInner}>
                                <ClarityCardFrame uuid={leader.uuid}>
                                    <LeaderBaseCard card={withShownDamage(clarity, leader)} cardStyle={LeaderBaseCardStyle.Leader} isLeader={true} />
                                </ClarityCardFrame>
                            </Box>
                        </Box>
                    ))}
                </Box>
                <SeatInfo playerId={playerId} fullWidth={isFullWidth} />
                {base && (
                    <Box sx={{ ...styles.landscapeCard, ...(isBaseDefeated ? styles.defeatedBase : {}) }} data-testid={isBaseDefeated ? 'twin-suns-defeated-base' : undefined}>
                        <Box sx={styles.landscapeCardInner}>
                            <ClarityCardFrame uuid={base.uuid}>
                                <LeaderBaseCard
                                    cardStyle={LeaderBaseCardStyle.Base}
                                    card={withShownDamage(clarity, base)}
                                    capturedCards={baseCapturedCards}
                                    upgrades={base.upgrades || []}
                                />
                            </ClarityCardFrame>
                        </Box>
                    </Box>
                )}
            </Box>
            <OngoingEffectsPanel
                trayPlayer={playerId}
                hideWhenEmpty={true}
                // in the corner of the arenas on the outer edge of the table
                placement={{
                    ...(isTop ? { top: '0.6rem' } : { bottom: '0.6rem' }),
                    ...(isLeft ? { left: '0.6rem' } : { left: 'auto', right: '0.6rem' }),
                }}
            />
        </Box>
    );
};

export default TwinSunsSeat;
