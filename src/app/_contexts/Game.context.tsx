// contexts/GameContext.tsx
/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';
import { anonymousIdentityFields } from '@/app/_utils/selfHosted';
import { loadPreferencesFromLocalStorage } from '@/app/_utils/ServerAndLocalStorageUtils';
import React, {
    createContext,
    useContext,
    useState,
    ReactNode,
    useEffect,
    useRef,
} from 'react';
import io, { Socket } from 'socket.io-client';
import { useUser } from './User.context';
import { useSearchParams } from 'next/navigation';
import { usePopup } from './Popup.context';
import { PopupButton, PopupSource } from '@/app/_components/_sharedcomponents/Popup/Popup.types';
import { ZoneName } from '../_constants/constants';
import type { IQueueMatchmakingStatus } from '../_constants/constants';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useDistributionPrompt, IDistributionPromptData } from '@/app/_hooks/useDistributionPrompt';
import { useSoundHandler } from '@/app/_hooks/useSoundHandler';
import { IStatsNotification } from '@/app/_components/_sharedcomponents/Preferences/Preferences.types';
import { hasSelectedCards } from '../_utils/gameStateHelpers';
import { publishGameState } from '@/app/_utils/gameStateFeed';
import { getInitiativePlayerChoice } from '@/app/_components/Gameboard/_subcomponents/InitiativePlayerChoice';
import { useGameMessages, IMessageDelta, IMessageRetransmit } from '@/app/_hooks/useGameMessages';
import { IChatEntry } from '@/app/_components/_sharedcomponents/Chat/ChatTypes';
import { useErrorScreen } from '@/app/_contexts/ErrorScreen.context';
import { IOngoingEffectSummary } from '@/app/_components/_sharedcomponents/Cards/CardTypes';

export interface IGameContextType {
    gameState: any;
    gameMessages: IChatEntry[];
    lobbyState: any;
    bugReportState: any;
    playerReportState: any;
    statsSubmitNotification: IStatsNotification | null;
    sendMessage: (message: string, args?: any[]) => void;
    sendGameMessage: (args: any[]) => void;
    getOpponent: (player: string) => string;

    /** Every other player, in turn order starting with the one after `player` (with several opponents, clockwise from them) */
    getOpponents: (player: string) => string[];
    connectedPlayer: string;
    sendLobbyMessage: (args: any[]) => void;
    resetStates: () => void;
    getConnectedPlayerPrompt: () => any;
    updateDistributionPrompt: (uuid: string, amount: number) => void;
    distributionPromptData: IDistributionPromptData | null;
    isSpectator: boolean;
    lastQueueHeartbeat: number;
    queueMatchmakingStatus: IQueueMatchmakingStatus | null;
    isAnonymousPlayer: (player: string) => boolean;
    hasChatDisabled: (player: string) => boolean;
    createNewSocket: () => Socket | undefined;
    gameIsEnded: () => boolean;
    ongoingEffects: IOngoingEffectSummary[];
    hoveredChatCard: {
        id: string | null;
        hover: (id: string) => void;
        clear: () => void;
    };
}

const GameContext = createContext<IGameContextType | undefined>(undefined);

export const GameProvider = ({ children }: { children: ReactNode }) => {
    const [gameState, setGameState] = useState<any>(null);
    const lastGameIdRef = useRef<string | null>(null);
    const [lobbyState, setLobbyState] = useState<any>(null);
    const [bugReportState, setBugReportState] = useState<any>(null);
    const [playerReportState, setPlayerReportState] = useState<any>(null);
    const [statsSubmitNotification, setStatsSubmitNotification] = useState<IStatsNotification | null>(null);
    const [socket, setSocket] = useState<Socket | undefined>(undefined);
    const [lastQueueHeartbeat, setLastQueueHeartbeat] = useState(Date.now());
    const [queueMatchmakingStatus, setQueueMatchmakingStatus] = useState<IQueueMatchmakingStatus | null>(null);
    const [connectedPlayer, setConnectedPlayer] = useState<string>('');
    const { showErrorScreen } = useErrorScreen();
    const { openPopup, clearPopups, prunePromptStatePopups } = usePopup();
    const { user, anonymousUserId } = useUser();
    const [isSpectator, setIsSpectator] = useState<boolean>(false);
    const searchParams = useSearchParams();
    const router = useRouter();
    // owned here because each prompt state starts or clears it as it arrives; GameStateProvider reads and fills it in
    const distributionPrompt = useDistributionPrompt();
    const { clearDistributionPrompt, initDistributionPrompt } = distributionPrompt;
    const { data: session, status } = useSession();
    const { messages: gameMessages, processMessageDeltas, processMessageRetransmit, resetMessages } = useGameMessages();

    // Initialize sound handler with user preferences
    const { playSound } = useSoundHandler({
        enabled: true,
        user:user
    });

    /**
     * Each player's zone in which the connected player can select a card right now: their base or leaders (as `base`), or a
     * card pile. With several opponents (Twin Suns) each opponent's zones are told apart by their id.
     */
    const cardSelectableZones = (gamestate: any, connectedPlayerId: string): { playerId: string; zone: string }[] => {
        const zones: { playerId: string; zone: string }[] = [];
        const playerIds = [connectedPlayerId, ...Object.keys(gamestate.players).filter((id) => id !== connectedPlayerId)];
        for (const playerId of playerIds) {
            const player = gamestate.players[playerId];
            if (player?.leaders?.some((leader: any) => leader.selectable) || player?.base?.selectable) {
                zones.push({ playerId, zone: ZoneName.Base });
            }
            for (const zoneName in player?.cardPiles) {
                if (player.cardPiles[zoneName].some((card: any) => card.selectable)) {
                    zones.push({ playerId, zone: zoneName });
                }
            }
        }
        return zones;
    }

    const handleGameStatePopups = (gameState: any, connectedPlayerId: string, isSpectatorMode: boolean) => {
        if (!connectedPlayerId || isSpectatorMode) return;
        if (gameState.players?.[connectedPlayerId]?.promptState) {
            const promptState = gameState.players?.[connectedPlayerId].promptState;

            // we play sound when its the players turn
            if(promptState.playerIsNewlyActive){
                playSound('yourTurn');
            }

            const { buttons, menuTitle, promptTitle, promptDescription, promptUuid, selectCardMode, promptType, dropdownListOptions, perCardButtons, displayCards, selectNumber } = promptState;

            prunePromptStatePopups(promptUuid);
            if (promptType === 'actionWindow') {
                clearDistributionPrompt();
                return;
            } 
            else if (promptType === 'distributeAmongTargets') {
                initDistributionPrompt(promptState.distributeAmongTargets);
                return;
            }
            else if (promptType === 'actionSelection' && menuTitle && promptUuid && !selectCardMode) {
                return openPopup('actionTrigger', {
                    uuid: promptUuid,
                    title: menuTitle,
                    buttons: buttons.filter((button: PopupButton) => button.sourceCard),
                    footerButtons: buttons.filter((button: PopupButton) => !button.sourceCard),
                    source: PopupSource.PromptState
                });
            }
            else if (promptType === 'modalEffectSelection' && menuTitle && promptUuid && !selectCardMode) {
                return openPopup('actionTrigger', {
                    uuid: promptUuid,
                    title: menuTitle,
                    description: promptDescription,
                    buttons: buttons.filter((button: PopupButton) => button.sourceCard),
                    footerButtons: buttons.filter((button: PopupButton) => !button.sourceCard),
                    source: PopupSource.PromptState
                });
            }
            else if (hasSelectedCards(gameState, ['groundArena','spaceArena']) && buttons.length == 2) {
                return;
            }
            else if (promptType === 'displayCards') {
                const cards = displayCards.map((card: any) => {
                    return {
                        ...card,
                        uuid: card.cardUuid,
                    };
                });
                return openPopup('select', {
                    uuid: promptUuid,
                    title: promptTitle,
                    description: menuTitle,
                    cards: cards,
                    perCardButtons: perCardButtons,
                    buttons: buttons,
                    source: PopupSource.PromptState
                });
            }
            else if (promptType === 'passDelay') {
                return openPopup('waitDelay', {
                    uuid: promptUuid,
                    title: menuTitle,
                    buttons,
                    source: PopupSource.PromptState
                });
            }
            else if (promptType === 'batchTriggerResolution' && menuTitle && promptUuid && !selectCardMode) {
                const batchData = promptState.batchTriggerResolution ?? {};
                return openPopup('batchTrigger', {
                    uuid: promptUuid,
                    title: menuTitle,
                    sourceCard: batchData.sourceCard,
                    remainingCount: batchData.remainingCount,
                    buttons,
                    source: PopupSource.PromptState
                });
            }
            else if (promptType === 'optionalTrigger' && menuTitle && promptUuid && !selectCardMode) {
                return openPopup('optionalTrigger', {
                    uuid: promptUuid,
                    title: menuTitle,
                    buttons,
                    source: PopupSource.PromptState
                });
            }
            else if (buttons.length > 0 && menuTitle && promptUuid && !selectCardMode) {
                if (promptType === 'triggerWindow') {
                    return openPopup('actionTrigger', {
                        uuid: promptUuid,
                        title: menuTitle,
                        buttons,
                        source: PopupSource.PromptState
                    });
                }
                return openPopup('default', {
                    uuid: promptUuid,
                    title: menuTitle,
                    buttons,
                    source: PopupSource.PromptState,
                    // in the mulligan, the player without the initiative is shown what the player with it has chosen
                    initiativePlayerChoice: getInitiativePlayerChoice(promptState),
                });
            }
            else if (promptType === 'number' && selectNumber && menuTitle && promptUuid && !selectCardMode) {
                return openPopup('number', {
                    uuid: promptUuid,
                    title: promptTitle,
                    description: menuTitle,
                    min: selectNumber.min,
                    max: selectNumber.max,
                    source: PopupSource.PromptState
                });
            }
            else if (dropdownListOptions?.length > 0 && menuTitle && promptUuid && !selectCardMode) {
                return openPopup('dropdown', {
                    uuid: promptUuid,
                    title: promptTitle,
                    description: menuTitle,
                    options: dropdownListOptions,
                    source: PopupSource.PromptState
                });
            }
        }
        // When every selectable card is in one player's resources or discard pile, that pile opens for the choice
        const cardSelectionZones = cardSelectableZones(gameState, connectedPlayerId);
        if (cardSelectionZones.length === 1) {
            const { playerId, zone } = cardSelectionZones[0];
            if (zone !== 'resources' && zone !== 'discard') {
                return;
            }
            const { menuTitle, buttons } = gameState.players[connectedPlayerId].promptState;
            // with several opponents (Twin Suns) the pile is named after its owner
            const isMultiplayer = Object.keys(gameState.players).length > 2;
            const owner = playerId === connectedPlayerId ? 'Your'
                : isMultiplayer ? `${gameState.players[playerId]?.user?.username}'s` : 'Opponent';
            openPopup('pile', {
                uuid: `${playerId}-${zone}`,
                title: `${owner} ${zone === 'resources' ? 'Resources' : 'Discard'}`,
                subtitle: menuTitle,
                cards: gameState?.players[playerId]?.cardPiles[zone],
                source: PopupSource.PromptState,
                buttons: buttons,
            });
        }
    };

    const createNewSocket = () => {
        // Only proceed when session is loaded (either authenticated or unauthenticated)
        if (status === 'loading') {
            return;
        }

        if (
            process.env.NODE_ENV !== 'development' &&
            (status === 'authenticated' || user?.authenticated) && !session?.jwtToken
        ){
            return;
        }

        const lobbyId = searchParams.get('lobbyId');
        const connectedPlayerId = user?.id || anonymousUserId || '';
        if (!connectedPlayerId) return;
        setConnectedPlayer(connectedPlayerId);
        setQueueMatchmakingStatus(null);
        clearPopups();
        const spectatorParam = searchParams.get('spectator');
        const isSpectatorMode = spectatorParam === 'true';
        setIsSpectator(isSpectatorMode);
        const token = session?.jwtToken;
        // a signed-in session (the local dev users included) is identified by its token alone; only anonymous users send an id
        const identityHint = token
            ? null
            : user
                ? { id: user.id, username: user.username }
                : { username: 'anonymous '+anonymousUserId?.substring(0,6), id: anonymousUserId, ...anonymousIdentityFields(loadPreferencesFromLocalStorage().cosmetics) };
        const newSocket = io(`${process.env.NEXT_PUBLIC_ROOT_URL}`, {
            path: '/ws',
            query: {
                ...(identityHint ? { user: JSON.stringify(identityHint) } : {}),
                lobby: JSON.stringify({ lobbyId:lobbyId ? lobbyId : null }),
                spectator: isSpectatorMode ? 'true' : 'false'
            },
            auth: token ? { token } : undefined,
        });

        newSocket.on('connection_error', (error: any) => {
            setQueueMatchmakingStatus(null);
            console.error('Error joining lobby:', error);
            showErrorScreen({
                title: 'Couldn\'t join the game',
                message: 'We couldn\'t connect you to this game. It may have already ended or no longer exists.',
                detail: typeof error === 'string' ? error : error?.message,
                actions: (dismiss) => [{
                    label: 'Return to main menu',
                    variant: 'concede',
                    onClick: () => {
                        dismiss();
                        router.push('/');
                    },
                }],
            });
        });

        newSocket.on('matchmakingFailed', (error: any) => {
            console.error('Matchmaking failed with error, requeueing:', error);
            resetStates();
        });

        newSocket.on('disconnect', () => {
            setQueueMatchmakingStatus(null);
        });

        newSocket.on('gamestate', (gameState: any) => {
            setQueueMatchmakingStatus(null);
            if(isSpectatorMode){
                setConnectedPlayer(Object.keys(gameState.players)[0])
            }
            if (gameState?.id && gameState.id !== lastGameIdRef.current) {
                clearPopups();
                resetMessages();
                lastGameIdRef.current = gameState.id;
            }
            
            // Handle message delta if present in gameState
            if (gameState.newMessages !== undefined && gameState.messageOffset !== undefined && gameState.totalMessages !== undefined) {
                const delta: IMessageDelta = {
                    newMessages: gameState.newMessages,
                    messageOffset: gameState.messageOffset,
                    totalMessages: gameState.totalMessages,
                };
                const messagesToRetransmit = processMessageDeltas(delta);
                if (messagesToRetransmit) {
                    // Request retransmit for missing messages
                    if (process.env.NODE_ENV === 'development') {
                        console.log('Requesting retransmit for messages:', messagesToRetransmit.startIndex, 'to', messagesToRetransmit.endIndex);
                    }
                    newSocket.emit('lobby', 'retransmitGameMessages', messagesToRetransmit.startIndex, messagesToRetransmit.endIndex);
                }
            }
            
            // each state on its own, for what must see every one (the Twin Suns board's clarity reads their animations)
            publishGameState(gameState);
            setGameState(gameState);
            if (process.env.NODE_ENV === 'development') {
                const byteSize = new TextEncoder().encode(JSON.stringify(gameState)).length;
                console.log(`Game state received (${byteSize} bytes):`, gameState);
            }
            handleGameStatePopups(gameState, connectedPlayerId, isSpectatorMode);
        });

        newSocket.on('retransmitResponse', (retransmit: IMessageRetransmit) => {
            processMessageRetransmit(retransmit);
            if (process.env.NODE_ENV === 'development') {
                console.log('Message retransmit received:', retransmit);
            }
        });

        newSocket.on('lobbystate', (lobbyState: any) => {
            setQueueMatchmakingStatus(null);
            setLobbyState(lobbyState);
            if (process.env.NODE_ENV === 'development') {
                console.log('Lobby state received:', lobbyState);
            }
        })
        
        newSocket.on('queueHeartbeat', (_serverTime: number, matchmakingStatus?: IQueueMatchmakingStatus) => {
            setLastQueueHeartbeat(Date.now());
            setQueueMatchmakingStatus(matchmakingStatus ?? null);
        });

        newSocket.on('bugReportResult', (result: any) => {
            setBugReportState(result);
        });

        newSocket.on('playerReportResult', (result: any) => {
            setPlayerReportState(result);
        });

        newSocket.on('statsSubmitNotification', (notification: IStatsNotification) => {
            setStatsSubmitNotification(notification);
        });

        // Server requests the player's screen resolution at game start for analytics logging.
        newSocket.on('requestScreenResolution', () => {
            if (typeof window === 'undefined' || !window.screen) return;
            newSocket.emit('lobby', 'reportScreenResolution', {
                width: window.screen.width,
                height: window.screen.height,
            });
        });

        if (socket) {
            socket.disconnect();
        }

        setSocket(newSocket);

        return newSocket;
    };

    useEffect(() => {
        const newSocket = createNewSocket();

        return () => {
            newSocket?.disconnect();
        };
    }, [user, anonymousUserId, openPopup, clearPopups, prunePromptStatePopups, status, session?.jwtToken]);

    const sendMessage = (message: string, args: any[] = []) => {
        if (message === 'manualDisconnect' || message === 'requeue') {
            setQueueMatchmakingStatus(null);
        }
        socket?.emit(message, ...args);
    };

    // GameStateProvider fills in a stateful prompt's distribution before this sends it
    const emitGameMessage = (args: any[]) => {
        const typeOfMessage = args[0];
        // We let the sound handler decide if this is a valid sound action
        try {
            playSound(typeOfMessage);
        } catch (error) {
            console.warn('Error playing sound:', error);
        }
        
        socket?.emit('game', ...args);
    };

    const sendLobbyMessage = (args: any[]) => {
        socket?.emit('lobby', ...args);
    }

    const resetStates = () => {
        setLobbyState(null);
        setGameState(null);
        setQueueMatchmakingStatus(null);
        resetMessages();
    }

    return (
        <GameStateProvider
            gameState={gameState}
            lobbyState={lobbyState}
            gameMessages={gameMessages}
            connectedPlayer={connectedPlayer}
            isSpectator={isSpectator}
            emitGameMessage={emitGameMessage}
            distributionPrompt={distributionPrompt}
            connection={{
                bugReportState,
                playerReportState,
                statsSubmitNotification,
                sendMessage,
                sendLobbyMessage,
                resetStates,
                lastQueueHeartbeat,
                queueMatchmakingStatus,
                createNewSocket,
            }}
        >
            {children}
        </GameStateProvider>
    );
};

/** What only a live connection to the server provides. */
type IGameConnection = Pick<IGameContextType,
    'bugReportState' | 'playerReportState' | 'statsSubmitNotification' | 'sendMessage' | 'sendLobbyMessage'
    | 'resetStates' | 'lastQueueHeartbeat' | 'queueMatchmakingStatus' | 'createNewSocket'>;

const NoConnection: IGameConnection = {
    bugReportState: null,
    playerReportState: null,
    statsSubmitNotification: null,
    sendMessage: () => {},
    sendLobbyMessage: () => {},
    resetStates: () => {},
    lastQueueHeartbeat: 0,
    queueMatchmakingStatus: null,
    createNewSocket: () => undefined,
};

interface IGameStateProviderProps {
    gameState: any;
    lobbyState?: any;
    gameMessages?: IChatEntry[];
    connectedPlayer: string;
    isSpectator?: boolean;

    /** Sends a message on the `game` socket event, as is: the distribution is already filled in. */
    emitGameMessage: (args: any[]) => void;

    /** GameProvider's, which incoming prompt states start and clear; without one, the provider keeps its own. */
    distributionPrompt?: ReturnType<typeof useDistributionPrompt>;

    /** Without a connection, its parts do nothing (see {@link NoConnection}). */
    connection?: Partial<IGameConnection>;
    children: ReactNode;
}

/**
 * Provides the game context for a given game state, with no socket: what the board reads and how
 * its clicks are sent. GameProvider renders it with the live state; tests and tools render it with
 * a state of their own.
 */
export const GameStateProvider = ({
    gameState,
    lobbyState = null,
    gameMessages = [],
    connectedPlayer,
    isSpectator = false,
    emitGameMessage,
    distributionPrompt,
    connection,
    children,
}: IGameStateProviderProps) => {
    const [hoveredChatCardId, setHoveredCardId] = useState<string | null>(null);
    const ownDistributionPrompt = useDistributionPrompt();
    const { distributionPromptData, setDistributionPrompt, clearDistributionPrompt } = distributionPrompt ?? ownDistributionPrompt;

    // without GameProvider (tests and the board preview), a distribution prompt in the state is started here, as
    // GameProvider starts its own from each incoming state
    const ownPromptState = distributionPrompt ? null : gameState?.players?.[connectedPlayer]?.promptState;
    const ownDistributeAmongTargets = ownPromptState?.promptType === 'distributeAmongTargets' ? ownPromptState.distributeAmongTargets : null;
    const { initDistributionPrompt: initOwnDistributionPrompt, clearDistributionPrompt: clearOwnDistributionPrompt } = ownDistributionPrompt;
    useEffect(() => {
        if (ownDistributeAmongTargets) {
            initOwnDistributionPrompt(ownDistributeAmongTargets);
        } else {
            clearOwnDistributionPrompt();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ownDistributeAmongTargets]);

    const ongoingEffects: IOngoingEffectSummary[] = React.useMemo(
        () => gameState?.ongoingEffects ?? [],
        [gameState?.ongoingEffects],
    );

    const sendGameMessage = (args: any[]) => {
        if (args[0] === 'statefulPromptResults') {
            args = [args[0], distributionPromptData, args[2]]
            clearDistributionPrompt();
        }
        emitGameMessage(args);
    };

    const getOpponent = (player: string) => {
        if (gameState) {
            const playerNames = Object.keys(gameState.players);
            return playerNames.find((name) => name !== player) || '';
        }
        if (lobbyState) {
            return lobbyState.users.find((p: any) => p.id !== player)?.id || '';
        }
        return '';
    };

    const getOpponents = (player: string): string[] => {
        if (gameState) {
            // the server sends the seat order with more than two players; a 1v1 state has just the two
            const seats: string[] = gameState.seatOrder ?? Object.keys(gameState.players);
            const index = seats.indexOf(player);
            const inTurnOrder = index < 0 ? seats : [...seats.slice(index + 1), ...seats.slice(0, index)];
            return inTurnOrder.filter((id) => id !== player);
        }
        if (lobbyState) {
            return lobbyState.users.filter((p: any) => p.id !== player).map((p: any) => p.id);
        }
        return [];
    };

    const isAnonymousPlayer = (player: string): boolean => {
        if (lobbyState) {
            return lobbyState.users.find((p: any) => p.id === player)?.authenticated === false;
        }
        return true; // Default to true if we can't determine
    };

    const hasChatDisabled = (player: string): boolean => {
        if (lobbyState) {
            return !!lobbyState.users.find((p: any) => p.id === player)?.chatDisabled;
        }
        return false; // Default to false if we can't determine
    }

    const getConnectedPlayerPrompt = () => {
        if (!gameState) return '';
        return gameState.players[connectedPlayer]?.promptState;
    }

    const updateDistributionPrompt = (uuid: string, amount: number) => {
        const promptData = gameState.players[connectedPlayer]?.promptState?.distributeAmongTargets;
        setDistributionPrompt(uuid, amount, promptData);
    };

    const gameIsEnded = () => !!gameState?.winners?.length

    return (
        <GameContext.Provider
            value={{
                ...NoConnection,
                ...connection,
                gameState,
                gameMessages,
                lobbyState,
                sendGameMessage,
                connectedPlayer,
                getOpponent,
                getOpponents,
                getConnectedPlayerPrompt,
                updateDistributionPrompt,
                distributionPromptData,
                isSpectator,
                isAnonymousPlayer,
                hasChatDisabled,
                gameIsEnded,
                ongoingEffects,
                hoveredChatCard: {
                    id: hoveredChatCardId,
                    hover: setHoveredCardId,
                    clear: () => setHoveredCardId(null)
                }
            }}
        >
            {children}
        </GameContext.Provider>
    );
};

export const useGame = () => {
    const context = useContext(GameContext);
    if (!context) {
        throw new Error('useGame must be used within a GameProvider or GameStateProvider');
    }
    return context;
};

/**
 * Like {@link useGame}, but returns undefined instead of throwing when there is no
 * GameProvider (e.g. on the home page). Use this from components shared between the
 * game board and non-game pages that only need the game context when it exists.
 */
export const useGameOptional = () => useContext(GameContext);
