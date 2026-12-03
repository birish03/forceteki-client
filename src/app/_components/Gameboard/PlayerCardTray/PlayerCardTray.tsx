import React from 'react';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Resources from '../_subcomponents/PlayerTray/Resources';
import Credits from '../_subcomponents/PlayerTray/Credits';
import DeckDiscard from '../_subcomponents/PlayerTray/DeckDiscard';
import CardActionTray from '../_subcomponents/PlayerTray/CardActionTray';
import PlayerHand from '../_subcomponents/PlayerTray/PlayerHand';
import UnclaimedCounters from '../TwinSunsBoard/UnclaimedCounters';
import { IPlayerCardTrayProps } from '@/app/_components/Gameboard/GameboardTypes';
import { useGame } from '@/app/_contexts/Game.context';
import { useCosmetics } from '@/app/_contexts/CosmeticsContext';
import { debugBorder } from '@/app/_utils/debug';
import useScreenOrientation from '@/app/_utils/useScreenOrientation';

const PlayerCardTray: React.FC<IPlayerCardTrayProps> = ({ trayPlayer, handHoverScale, showUnclaimedCounters = false }) => {
    const { gameState, connectedPlayer, isSpectator } = useGame();
    const { isPortrait } = useScreenOrientation();

    const activePlayer = gameState.players[connectedPlayer].isActionPhaseActivePlayer;
    const { localImagesInUse } = useCosmetics();
    // a card back the player uploaded is kept in their browser and shown to them alone
    const connectedUserCardbackPath = isSpectator ? undefined : (localImagesInUse.cardback ?? gameState?.players[connectedPlayer].user?.cosmetics?.cardback?.path);
    const phase = gameState.phase;

    const styles = {
        leftColumnStyle: {
            ...debugBorder('red'),
            display: 'flex',
            flexDirection: isPortrait ? 'column-reverse' : 'row', // Responsive layout
            alignItems: 'center',
            justifyContent: 'flex-start',
            padding: isPortrait ? '0.5rem' : '1.0rem',
            gap: '1rem',
            height: '100%',
            boxSizing: 'border-box',
        },
        creditsResourcesStack: {
            display: 'flex',
            flexDirection: 'column', // Credits above Resources
            alignItems: 'stretch', // Make children fill container width
            gap: '0.5rem', // Smaller gap between Credits and Resources
        },
        centerColumnStyle: {
            ...debugBorder('green'),
            display: 'flex',
            alignItems: 'flex-end',
            height: '100%',
        },
        rightColumnStyle: {
            ...debugBorder('red'),
            display: 'flex',
            '@media (orientation: portrait) and (max-width:932px)': {
                flexDirection: 'column',
            },
            alignItems: 'flex-end',
            justifyContent: 'flex-end',
            padding: {
                xs: '0.5rem 0.5rem 0.5rem 0',
                sm: '0.75rem 1rem 0.75rem 0',
                md: '1rem 2rem 1rem 0'
            },
            // The unclaimed counters sit just above the buttons, so the column is a stack, with less room around it. In a
            // short tray the buttons keep their size and the counters rise to the top edge.
            ...(showUnclaimedCounters && {
                flexDirection: 'column',
                gap: '0.25rem',
                padding: {
                    xs: '0.25rem 0.5rem 0.25rem 0',
                    sm: '0.25rem 1rem 0.5rem 0',
                    md: '0.25rem 2rem 0.5rem 0'
                },
            }),
        },
        actionsUnderCounters: {
            flex: '0 0 auto',
            width: '100%',
        },
        playerHandWrapper: {
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'flex-end',
            zIndex: '1',
        },
        playerTurnAura: {
            height: '100px',
            width: '90%',
            position: 'absolute',
            bottom: '-100px',
            boxShadow: activePlayer === true ? '0px -20px 35px var(--initiative-blue)' : phase === 'regroup' || phase === 'setup' ? '0px -15px 35px rgba(187, 169, 0, 255)' : 'none',
            transition: 'box-shadow .5s',
            borderRadius: '50%',
            left: '0',
            right: '0',
            marginInline: 'auto',
        }
    };

    return (
        <Grid
            container
            sx={{
                height: '100%',
                display: 'flex',
                flexWrap: 'nowrap',
                columnGap: '1rem',
                '@media (orientation: portrait) and (max-width: 932px)': {
                    columnGap: '6px',
                },
                position: 'relative',
                zIndex: 2 // Above playmats
            }}
            className="playerCardTrayWrapper"
        >
            <Grid
                size={{ xs: 3, md: 3 }}
                sx={styles.leftColumnStyle}
            >
                <DeckDiscard trayPlayer={trayPlayer} cardback={connectedUserCardbackPath} />
                <Box sx={styles.creditsResourcesStack}>
                    <Credits trayPlayer={trayPlayer} />
                    <Resources trayPlayer={trayPlayer} />
                </Box>
            </Grid>

            {/* Middle column: expands to fill space */}
            <Grid
                size={{ xs: 6, md: 6 }}
                sx={styles.centerColumnStyle}
            >
                <Box sx={styles.playerHandWrapper}>
                    <PlayerHand
                        allowHover={true}
                        // a card that grows on hover can't be inside the scrolling box, which would clip it; the cards
                        // overlap more instead, so a large hand still fits
                        scrollbarEnabled={!handHoverScale}
                        hoverScale={handHoverScale}
                        maxCardOverlapPercent={handHoverScale ? 0.8 : undefined}
                        cards={gameState?.players[connectedPlayer].cardPiles['hand'] || []}
                    />
                </Box>
                <Box sx={styles.playerTurnAura} />
            </Grid>
            <Grid
                size={{ xs: 3, md: 3 }}
                sx={styles.rightColumnStyle}
            >
                {showUnclaimedCounters ? (
                    <>
                        <UnclaimedCounters />
                        <Box sx={styles.actionsUnderCounters}>
                            <CardActionTray />
                        </Box>
                    </>
                ) : (
                    <CardActionTray />
                )}
            </Grid>
        </Grid>
    );
};

export default PlayerCardTray;
