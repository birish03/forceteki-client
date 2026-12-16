// Players.tsx
import React, { useEffect, useRef } from 'react';
import { Card, Box, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ILobbyUserProps, IPlayersProps } from '../LobbyTypes';
import LeaderBaseCard from '@/app/_components/_sharedcomponents/Cards/LeaderBaseCard';
import { useGame } from '@/app/_contexts/Game.context';
import { ICardData, LeaderBaseCardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { useSoundHandler } from '@/app/_hooks/useSoundHandler';
import { useUser } from '@/app/_contexts/User.context';
import { getFormatPlayerCount } from '@/app/_constants/constants';
import {
    AddBotControl,
    addBotMessage,
    BotSeatDetails,
    canManageBots,
    changeBotDeckAsync,
    removeBotMessage,
} from '@/app/_components/Lobby/_subcomponents/LobbyBotSeats/LobbyBotSeats';
import { canManageTeams, setTeamMessage, TeamPicker, teamsAreOn } from '@/app/_components/Lobby/_subcomponents/LobbyTeams/LobbyTeams';

const Players: React.FC<IPlayersProps> = ({ isLobbyView }) => {
    // ------------------------STYLES------------------------//
    const { connectedPlayer, lobbyState, sendLobbyMessage } = useGame();
    const { user } = useUser();
    const connectedUser = lobbyState ? lobbyState.users.find((u: ILobbyUserProps) => u.id === connectedPlayer) : null;
    // the sound is for a person joining, not for a bot the owner seats
    const opponentUser = lobbyState ? lobbyState.users.find((u: ILobbyUserProps) => u.id !== connectedPlayer && !u.isBot) : null;
    const showBotControls = canManageBots(lobbyState, connectedPlayer);
    // 2v2 Twin Suns: each seat's team, which the lobby's owner picks
    const showTeams = teamsAreOn(lobbyState);
    const mayChangeTeams = canManageTeams(lobbyState, connectedPlayer);
    const renderTeamPicker = (seatUser: ILobbyUserProps | null | undefined) => showTeams && seatUser && (
        <TeamPicker user={seatUser} canChange={mayChangeTeams} onChange={(userId, team) => sendLobbyMessage(setTeamMessage(userId, team))} />
    );
    // Use undefined as initial value to distinguish "not initialized" from "no opponent (null)"
    const previousOpponentIdRef = useRef<string | null | undefined>(undefined);
    const { playFoundOpponentSound } = useSoundHandler({ user });
    useEffect(() => {
        const currentOpponentId = opponentUser?.id ?? null;
        const previousOpponentId = previousOpponentIdRef.current;

        const isInitialized = previousOpponentId !== undefined;
        const opponentJustJoined = previousOpponentId === null && currentOpponentId !== null;

        if (isInitialized && opponentJustJoined && connectedUser?.id === lobbyState?.lobbyOwnerId) {
            playFoundOpponentSound();
        }

        // Update the ref for next render
        previousOpponentIdRef.current = currentOpponentId;
    }, [opponentUser, playFoundOpponentSound, connectedUser?.id, lobbyState?.lobbyOwnerId]);

    // set connectedPlayer
    const playerLeader = connectedUser?.deck?.leader;
    const playerSecondLeader = connectedUser?.deck?.secondLeader;
    const playerBase = connectedUser?.deck?.base;


    // check unimplemeneted list for players cards
    const notImplementedList = connectedUser?.unimplementedCards ?? [];
    const isCardNotImplemented = (cardId: number | undefined) =>
        notImplementedList.some((item:ICardData) => item.id === cardId);


    const cardStyle = {
        borderRadius: '1.1em',
        borderColor: '#FFFFFF00',
        height:'100%',
        width: '100%',
        display: 'flex',
        flexDirection: isLobbyView ? 'column' : 'row',
        justifyContent: isLobbyView ? 'flex-start' : 'center',
        pt: '.8em',
        backgroundColor: '#00000080',
        backdropFilter: 'blur(30px)',
    };

    const typographyStyle = {
        fontSize: '2.0em',
        fontWeight: 'bold',
        color: 'white',
        ml: '30px',
        mb: '0px'
    };

    const lobbyLeaderBaseContainer = {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        gap: '10px',
        padding: {
            xs: '0 1rem',
            lg: '0 2rem'
        }
    }
    const containerStyle = {
        height: '100%',
        width: '100%',
        justifyContent: 'center',
        alignItems: 'center'
    };
    const leadersStyle = {
        display: 'grid',
        alignItems: 'start',
        width: '100%',
    };
    const overlappingLeadersStyle = {
        gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
        '& > :first-of-type': {
            gridArea: '1 / 1 / 2 / 8',
        },
        '& > :last-of-type': {
            gridArea: '1 / 4 / 2 / 11',
            marginTop: '30%',
        },
        '& > :hover': {
            zIndex: 1,
        },
    };
    const rowStyle = {
        flexGrow: 1,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        display: 'flex'
    };
    const titleTypographyStyle = {
        fontFamily: 'var(--font-barlow), sans-serif',
        fontWeight: '600',
        fontSize: '1.5em',
        textAlign: 'center',
        color: 'white',
    };
    const titleTypographyStyleOpponent = {
        fontFamily: 'var(--font-barlow), sans-serif',
        fontWeight: '600',
        fontSize: '1.5em',
        textAlign: 'center',
        color: 'white',
        opacity: '15%',
    }
    // one row per opponent seat: 1 in a two-player format, up to 3 in Twin Suns; empty seats show a placeholder
    const otherUsers = lobbyState ? lobbyState.users.filter((u: ILobbyUserProps) => u.id !== connectedPlayer) : [];
    const opponentSeatCount = Math.max(getFormatPlayerCount(lobbyState?.gameFormat).max - 1, otherUsers.length, 1);
    const opponentSlots: (typeof otherUsers[number] | null)[] = Array.from({ length: opponentSeatCount }, (_, index) => otherUsers[index] ?? null);
    const emptySeatTitle = opponentSeatCount > 1 ? 'Waiting for player...' : 'Opponent';

    const renderOpponentRow = (slotUser: typeof otherUsers[number] | null, index: number) => {
        const leader = slotUser?.deck?.leader ?? null;
        const secondLeader = slotUser?.deck?.secondLeader;
        const base = slotUser?.deck?.base ?? null;
        const slotNotImplementedList = slotUser?.unimplementedCards ?? [];
        const isSlotCardNotImplemented = (cardId: number | undefined) =>
            slotNotImplementedList.some((item: ICardData) => item.id === cardId);
        const slotTitle = slotUser ? slotUser.username : null;

        return (
            <Grid sx={rowStyle} key={slotUser?.id ?? `empty-seat-${index}`}>
                <Box sx={lobbyLeaderBaseContainer}>
                    <Typography
                        variant="subtitle1"
                        sx={{
                            ...(slotUser ? titleTypographyStyle : titleTypographyStyleOpponent),
                            ...(slotUser?.ready && { color: 'green' }),
                        }}
                    >
                        {slotUser ? slotUser.username : emptySeatTitle}
                    </Typography>
                    {slotUser?.isBot && (
                        <BotSeatDetails
                            bot={slotUser}
                            canManage={showBotControls}
                            onRemoveBot={(botId) => sendLobbyMessage(removeBotMessage(botId))}
                            onChangeDeck={(botId, deckInput) => changeBotDeckAsync(lobbyState.id, botId, deckInput, user)}
                        />
                    )}
                    {renderTeamPicker(slotUser)}
                    {!slotUser && showBotControls && (
                        <AddBotControl
                            diplomatAllowed={!!lobbyState?.diplomatAllowed}
                            onAddBot={(difficulty) => sendLobbyMessage(addBotMessage(difficulty))}
                        />
                    )}
                    <Box sx={[leadersStyle, !!secondLeader && overlappingLeadersStyle]}>
                        <LeaderBaseCard
                            title={slotTitle}
                            card={leader ? { ...leader, unimplemented: isSlotCardNotImplemented(leader?.id) } : leader}
                            disabled={true}
                            cardStyle={LeaderBaseCardStyle.PlainLeader}
                            isLeader={true}
                        />
                        {secondLeader && (
                            <LeaderBaseCard
                                title={slotTitle}
                                card={{ ...secondLeader, unimplemented: isSlotCardNotImplemented(secondLeader.id) }}
                                disabled={true}
                                cardStyle={LeaderBaseCardStyle.PlainLeader}
                                isLeader={true}
                            />
                        )}
                    </Box>
                    <LeaderBaseCard card={base ? { ...base, unimplemented: isSlotCardNotImplemented(base?.id) } : base} disabled={true}></LeaderBaseCard>
                </Box>
            </Grid>
        );
    };

    return (
        <Card sx={cardStyle}>
            <Box sx={{ width: '100%' }}>
                <Typography sx={typographyStyle}>Players</Typography>
                <Grid container direction="column" sx={containerStyle}>
                    <Grid sx={rowStyle}>
                        <Box sx={lobbyLeaderBaseContainer}>
                            <Typography
                                variant="subtitle1"
                                sx={{
                                    ...titleTypographyStyle,
                                    ...(connectedUser?.ready && { color: 'green' })
                                }}
                            >
                                {connectedUser ? connectedUser.username : connectedPlayer}
                            </Typography>
                            {renderTeamPicker(connectedUser)}
                            <Box sx={[leadersStyle, !!playerSecondLeader && overlappingLeadersStyle]}>
                                <LeaderBaseCard
                                    title={connectedUser ? connectedUser.username : connectedPlayer}
                                    card={playerLeader ? { ...playerLeader, unimplemented: isCardNotImplemented(playerLeader?.id) } : playerLeader}
                                    disabled={true}
                                    cardStyle={LeaderBaseCardStyle.PlainLeader}
                                    isLeader={true}
                                />
                                {playerSecondLeader && (
                                    <LeaderBaseCard
                                        title={connectedUser ? connectedUser.username : connectedPlayer}
                                        card={{ ...playerSecondLeader, unimplemented: isCardNotImplemented(playerSecondLeader.id) }}
                                        disabled={true}
                                        cardStyle={LeaderBaseCardStyle.PlainLeader}
                                        isLeader={true}
                                    />
                                )}
                            </Box>
                            <LeaderBaseCard card={playerBase ? { ...playerBase, unimplemented: isCardNotImplemented(playerBase?.id) } : playerBase} disabled={true}></LeaderBaseCard>
                        </Box>
                    </Grid>
                    {opponentSlots.map((slotUser, index) => renderOpponentRow(slotUser, index))}
                </Grid>
            </Box>
        </Card>
    );
};

export default Players;
