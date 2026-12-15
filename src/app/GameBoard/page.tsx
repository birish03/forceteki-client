/* eslint-disable @typescript-eslint/no-unused-vars */
'use client';
import React, { useState, useEffect } from 'react';
import { Box, Grid, useMediaQuery } from '@mui/material';
import ChatDrawer from '../_components/Gameboard/_subcomponents/Overlays/ChatDrawer/ChatDrawer';
import OpponentCardTray from '../_components/Gameboard/OpponentCardTray/OpponentCardTray';
import Board from '../_components/Gameboard/Board/Board';
import PlayerCardTray from '../_components/Gameboard/PlayerCardTray/PlayerCardTray';
import { useGame } from '../_contexts/Game.context';
import { useCosmetics } from '../_contexts/CosmeticsContext';
import PopupShell from '../_components/_sharedcomponents/Popup/Popup';
import PreferencesComponent from '@/app/_components/_sharedcomponents/Preferences/PreferencesComponent';
import { useRouter } from 'next/navigation';
import { Bo3SetEndedReason, GamesToWinMode, IBo3SetEndResult, MatchmakingType } from '@/app/_constants/constants';
import { s3ImageURL } from '@/app/_utils/s3Utils';
import { isSelfHosted } from '@/app/_utils/selfHosted';
import TwinSunsBoard from '../_components/Gameboard/TwinSunsBoard/TwinSunsBoard';
import EliminatedBanner from '../_components/Gameboard/_subcomponents/TwinSuns/EliminatedBanner';
import BotWatchPanel from '../_components/Gameboard/BotWatchPanel/BotWatchPanel';
import MoveNoteBox from '../_components/Gameboard/MoveNoteBox/MoveNoteBox';
import MoveNowButton from '../_components/Gameboard/MoveNowButton/MoveNowButton';
import { winnersAreOneTeam } from '@/app/_utils/teams';

const GameBoard = () => {
    const { getOpponent, connectedPlayer, gameState, lobbyState, isSpectator } = useGame();
    const router = useRouter();
    const sidebarState = localStorage.getItem('sidebarState') !== null ? localStorage.getItem('sidebarState') === 'true' : true;
    const [sidebarOpen, setSidebarOpen] = useState(sidebarState);
    const isMobileLandscape = useMediaQuery('(orientation: landscape) and (max-width: 932px)');
    const [isPreferenceOpen, setPreferenceOpen] = useState(false);
    const [userClosedWinScreen, setUserClosedWinScreen] = useState(false);
    // Twin Suns: more than one opponent, so the board is laid out for several (TwinSunsBoard)
    const isMultiplayer = Object.keys(gameState?.players ?? {}).length > 2;
    const user = gameState?.players[connectedPlayer]?.user;
    const backgroundPath = (isSpectator ? undefined : user?.cosmetics?.background?.path) ?? s3ImageURL('ui/board-background-1.webp');
    const { localImagesInUse } = useCosmetics();
    // a background the player uploaded is kept in their browser and shown to them alone
    const backgroundUrl = (!isSpectator && localImagesInUse.background) || `${backgroundPath}?v=2`;
    // const playMatsDisabled = isSpectator ? true : user?.cosmetics?.disablePlaymats ?? true;
    // const myPlaymatId = !playMatsDisabled ? user?.cosmetics?.playmat : 'none';
    // const myPlaymat = myPlaymatId && myPlaymatId !== 'none' ? getPlaymat(myPlaymatId) : null;
    // const opponentUser = gameState?.players[getOpponent(connectedPlayer)].user;
    // const theirPlaymatId = !playMatsDisabled ? opponentUser?.cosmetics?.playmat : null;
    // const theirPlaymat = !playMatsDisabled && theirPlaymatId && theirPlaymatId ? getPlaymat(theirPlaymatId) : null;

    useEffect(() => {
        if (isMobileLandscape) {
            setSidebarOpen(true);
        }
    }, [isMobileLandscape]);

    useEffect(() => {
        if(lobbyState && !lobbyState.gameOngoing && (lobbyState.gameType !== MatchmakingType.Quick || lobbyState.winHistory.gamesToWinMode === GamesToWinMode.BestOfThree)) {
            router.push('/lobby');
        }
    }, [lobbyState, router]);

    useEffect(() => {
        const hasWinners = !!gameState?.winners.length;
        // open preferences automatically if game ended and user hasn't closed it themselves yet.
        if (hasWinners && !userClosedWinScreen) {
            setPreferenceOpen(true);
        } else if (!hasWinners && userClosedWinScreen) {
            setUserClosedWinScreen(false);
        }
    }, [gameState?.winners, userClosedWinScreen]);

    const toggleSidebar = () => {
        localStorage.setItem('sidebarState', !sidebarOpen ? 'true' : 'false');
        setSidebarOpen(!sidebarOpen);
    }

    const handlePreferenceToggle = () => {
        if(!!gameState?.winners.length) {
            setUserClosedWinScreen(true);
        }
        setPreferenceOpen(!isPreferenceOpen);
    };

    // check if game ended already.
    const winners = !!gameState?.winners.length ? gameState.winners : undefined;
    // const winners = ['order66']
    // we set tabs
    // ['endGame','keyboardShortcuts','cardSleeves','gameOptions']
    // a self-hosted server's players choose their card back and table here, as nobody has an account to save them with
    const cosmeticsTabs = isSelfHosted() && !isSpectator ? ['cosmetics'] : [];
    const preferenceTabs = winners
        ? ['endGame','soundOptions','gameOptions','accessibility', ...cosmeticsTabs]
        : ['currentGame','soundOptions','gameOptions','accessibility', ...cosmeticsTabs];

    // Get game number from winHistory for Bo3 mode
    const winHistory = lobbyState?.winHistory;
    const isBo3Mode = winHistory?.gamesToWinMode === GamesToWinMode.BestOfThree;
    const currentGameNumber = winHistory?.currentGameNumber || 1;
    const winsPerPlayer: Record<string, number> = winHistory?.winsPerPlayer || {};
    const setEndResult: IBo3SetEndResult | null = winHistory?.setEndResult || null;
    const isBo3SetComplete = isBo3Mode && !!setEndResult;

    const gameEndedTitle = isBo3Mode
        ? (isBo3SetComplete ? 'Best-of-Three Set Ended' : `Game ${currentGameNumber} ended`)
        : 'Game ended';

    // Get display name for winner (spectator-aware)
    const getWinnerDisplayName = (winnerName: string): string => {
        // a spectator's multiplayer state already names players by seat
        if (isSpectator && gameState?.players && !isMultiplayer) {
            const player1Name = gameState.players[connectedPlayer]?.user?.username;
            const opponentId = getOpponent(connectedPlayer);
            const player2Name = gameState.players[opponentId]?.user?.username;

            if (winnerName === player1Name) return 'Player 1';
            if (winnerName === player2Name) return 'Player 2';
        }
        return winnerName;
    };

    const getGameEndedSubtitle = (winnerNames: string[]): string => {
        if (winnerNames.length === 1) {
            return `Winner is ${getWinnerDisplayName(winnerNames[0])}`;
        }
        // 2v2 Twin Suns: one team won, both its players (CR 12.7, the fork's RULES.md T10)
        if (winnersAreOneTeam(gameState, winnerNames)) {
            return `Team victory: ${winnerNames.map(getWinnerDisplayName).join(' and ')}`;
        }
        // Twin Suns: players tied for the most base HP share the victory (CR 12.7)
        return isMultiplayer
            ? `Shared victory: ${winnerNames.map(getWinnerDisplayName).join(' and ')}`
            : 'Game ended in a draw';
    };

    if (!gameState || !connectedPlayer || (!(connectedPlayer in gameState?.players) && !(connectedPlayer in gameState?.spectators))) {
        return null;
    }

    // ----------------------Styles-----------------------------//
    const styles = {
        mainBoxStyle: {
            pr: sidebarOpen ? { xs: 0, md: 'min(20%, 280px)' } : '0',
            '@media (orientation: landscape) and (max-width: 932px)': {
                paddingRight: sidebarOpen ? 'min(20%, 280px)' : 0,
            },
            width: '100%',
            transition: 'padding-right 0.3s ease-in-out',
            height: '100dvh',
            position: 'relative',
            backgroundImage: `url(${backgroundUrl})`,
            WebkitTouchCallout: 'none', /* Disables the long-press menu on iOS */
            WebkitUserSelect: 'none',   /* Prevents image selection */
            userSelect: 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            display: 'flex',
            flexDirection: 'column',
        },

        playerPlaymat: {
            position: 'absolute',
            bottom: 0, // Touch bottom edge
            left: '2rem', // Add left margin to constrain width
            right: sidebarOpen ? { xs: '2rem', md: 'calc(min(20%, 280px) + 2rem)' } : '2rem', // Add right margin to match
            '@media (orientation: landscape) and (max-width: 932px)': {
                right: sidebarOpen ? 'calc(min(20%, 280px) + 2rem)' : '2rem',
            },
            height: '47dvh', // Reduced height for middle spacing
            backgroundSize: 'cover', // Fill container width, crop overflow edges
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
            borderRadius: '8px', // Add subtle rounded corners
            zIndex: 1, // Above background and darkening overlay, below UI elements
            transition: 'right 0.3s ease-in-out',
            pointerEvents: 'none',
        },
        opponentPlaymat: {
            position: 'absolute',
            top: 0, // Touch top edge
            left: '2rem', // Add left margin to constrain width
            right: sidebarOpen ? { xs: '2rem', md: 'calc(min(20%, 280px) + 2rem)' } : '2rem', // Add right margin to match
            '@media (orientation: landscape) and (max-width: 932px)': {
                right: sidebarOpen ? 'calc(min(20%, 280px) + 2rem)' : '2rem',
            },
            height: '47dvh', // Reduced height for middle spacing
            backgroundSize: 'cover', // Fill container width, crop overflow edges
            backgroundPosition: 'center center',
            backgroundRepeat: 'no-repeat',
            borderRadius: '8px', // Add subtle rounded corners
            zIndex: 1, // Above background and darkening overlay, below UI elements
            transition: 'right 0.3s ease-in-out',
            pointerEvents: 'none',
        }
    };

    return (
        <Grid container sx={{ height: '100dvh', overflow: 'hidden' }}>
            <Box component="main" sx={styles.mainBoxStyle} data-testid="gameboard-main-box">
                {/* Opponent Playmat - top half
                {theirPlaymat && (
                    <Box
                        sx={{
                            ...styles.opponentPlaymat,
                            backgroundImage: `url("${theirPlaymat.path}")`,
                        }}
                    />
                )}

                {/* Player Playmat - bottom half
                {myPlaymat && (
                    <Box
                        sx={{
                            ...styles.playerPlaymat,
                            backgroundImage: `url("${myPlaymat.path}")`,
                        }}
                        onError={(e) => {
                            console.error('Playmat image failed to load:', myPlaymat.path);
                        }}
                    />
                )} */}
                {isMultiplayer ? (
                    <Box sx={{ height: '85dvh', position: 'relative', zIndex: 2 }}>
                        <TwinSunsBoard />
                    </Box>
                ) : (
                    <>
                        <Box sx={{ height: '15dvh' }}>
                            <OpponentCardTray
                                trayPlayer={getOpponent(connectedPlayer)}
                            />
                        </Box>
                        <Box sx={{ height: '67dvh', position: 'relative', zIndex: 2 }}>
                            <Board sidebarOpen={sidebarOpen} />
                        </Box>
                    </>
                )}
                <Box sx={{ height: isMultiplayer ? '15dvh' : '18dvh' }}>
                    <PlayerCardTray
                        trayPlayer={connectedPlayer}
                        handHoverScale={isMultiplayer ? 1.6 : undefined}
                        showUnclaimedCounters={isMultiplayer}
                    />
                </Box>
            </Box>

            <ChatDrawer
                sidebarOpen={sidebarOpen}
                toggleSidebar={toggleSidebar}
                preferenceToggle={handlePreferenceToggle}
            />

            {isMultiplayer && !isSpectator && !winners && gameState.players[connectedPlayer]?.isEliminated && (
                <EliminatedBanner sidebarOpen={sidebarOpen} />
            )}
            {/* development: the person watching a game of bots, and only they, are sent its bots' settings */}
            {isSpectator && gameState.botWatch && <BotWatchPanel />}
            {/* the play test: a player's notes on moves, saved on the server to teach and test the bots */}
            {!isSpectator && !winners && lobbyState?.moveNotesAllowed && <MoveNoteBox />}
            {/* a game with bots: while one thinks, a player may have it move now */}
            {!isSpectator && !winners && <MoveNowButton />}
            <PopupShell sidebarOpen={sidebarOpen}/>
            {isPreferenceOpen && <PreferencesComponent
                sidebarOpen={sidebarOpen}
                isPreferenceOpen={isPreferenceOpen}
                preferenceToggle={handlePreferenceToggle}
                tabs={preferenceTabs}
                title={winners ? gameEndedTitle : 'PREFERENCES'}
                subtitle={winners ? getGameEndedSubtitle(winners) : undefined}
            />}
        </Grid>
    );
};

export default GameBoard;
