'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUser } from '@/app/_contexts/User.context';
import { usePolling } from '@/app/_hooks/usePolling';
import {
    actLimitedAsync,
    deckProblem,
    describeRecord,
    EmptyDeck,
    getLimitedStateAsync,
    ILimitedDeckChoice,
    ILimitedEvent,
    ILimitedOpponent,
    ILimitedOptions,
    ILimitedSet,
    InviteParam,
    LimitedApiError,
    LimitedDeckSize,
    LimitedKind,
    loadStoredDeck,
    matchOpponent,
    pollDelayMs,
    storeDeck,
    suggestLimitedDeckAsync,
} from '@/app/_utils/limited';
import ChallengeBanner from './ChallengeBanner';
import DraftTable from './DraftTable';
import LimitedDeckBuilder from './LimitedDeckBuilder';
import LimitedPlay from './LimitedPlay';
import LimitedStart from './LimitedStart';
import SealedOpening from './SealedOpening';
import WaitingRoom from './WaitingRoom';
import { hintSx, mainButtonSx, panelSx, rowSx, toggleSx } from './limitedStyles';

enum View {
    Deck = 'deck',
    Play = 'play',
}

/** How many answers in a row may fail to come before the player is told */
const MissedPollsAllowed = 3;

const describeError = (error: unknown) => {
    if (error instanceof LimitedApiError && error.message === 'User is already in a lobby') {
        return 'You are still in another lobby. Leave it first, or wait a minute if you just closed it.';
    }
    return error instanceof Error ? error.message : 'Something went wrong.';
};

/**
 * Sealed and Draft: sit down at a table with friends or bots, open or draft its packs, build a deck, and play it, as
 * often as the player likes and with any changes in between. The server keeps the table; the page asks for it again
 * every moment, to show what the others do.
 */
const Limited: React.FC = () => {
    const { user, anonymousUserId, isLoading } = useUser();
    const isKnown = !isLoading && (user != null || anonymousUserId != null);
    const router = useRouter();
    const invitedTo = useSearchParams().get(InviteParam);
    const [sets, setSets] = useState<ILimitedSet[] | null>(null);
    const [event, setEvent] = useState<ILimitedEvent | null>(null);
    const [deck, setDeck] = useState<ILimitedDeckChoice>(EmptyDeck);
    const [hasOpened, setHasOpened] = useState(false);
    const [view, setView] = useState(View.Deck);
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isLeaving, setIsLeaving] = useState(false);
    const shownId = useRef<string | null>(null);
    // counts what the player does, so that an answer from before it, still on its way, is not shown after it
    const actions = useRef(0);
    const missedPolls = useRef(0);

    /** Shows an event, with the deck this browser has for it if it was not the one shown already */
    const showEvent = useCallback((shown: ILimitedEvent | null) => {
        setEvent(shown);
        if (shownId.current !== (shown?.id ?? null)) {
            shownId.current = shown?.id ?? null;
            const stored = shown ? loadStoredDeck(shown.id) : { deck: EmptyDeck, opened: false };
            setDeck(stored.deck);
            setHasOpened(stored.opened);
            setIsLeaving(false);
            setView(View.Deck);
        }
    }, []);

    /** Does one thing at a time with the server, and shows what goes wrong */
    const run = useCallback(async (work: () => Promise<void>) => {
        actions.current++;
        setIsBusy(true);
        setError(null);
        try {
            await work();
        } catch (caught) {
            setError(describeError(caught));
        } finally {
            actions.current++;
            setIsBusy(false);
        }
    }, []);

    // the server finds the table by who asks, so wait until that is settled
    useEffect(() => {
        if (!isKnown) {
            return;
        }
        run(async () => {
            const state = await getLimitedStateAsync(user);
            if (!state.isUnchanged) {
                setSets(state.sets);
                showEvent(state.event);
            }
        });
    }, [isKnown, user, run, showEvent]);

    usePolling(async () => {
        const asked = actions.current;
        if (isBusy) {
            return;
        }
        try {
            const state = await getLimitedStateAsync(user, event?.version);
            missedPolls.current = 0;
            if (asked !== actions.current || state.isUnchanged) {
                return;
            }
            showEvent(state.event);
            if (!state.event) {
                setError('This table is gone: the server has restarted, or you left it in another tab.');
            }
        } catch {
            missedPolls.current++;
            if (missedPolls.current === MissedPollsAllowed) {
                setError('The server does not answer. This page goes on once it is back.');
            }
        }
    }, isKnown && event ? pollDelayMs(event) : null);

    // a game is waiting for this player: against a bot they chose, or a friend who said yes
    const hasNewGame = event?.game?.isNew ?? false;
    useEffect(() => {
        if (hasNewGame) {
            router.push('/lobby');
        }
    }, [hasNewGame, router]);

    /** Does something at the table that answers with how it is after it */
    const act: typeof actLimitedAsync = async (...args) => {
        const after = await actLimitedAsync(...args);
        showEvent(after);
        return after;
    };
    const join = (tableId: string) => run(async () => {
        try {
            await act(user, 'join', { tableId });
        } finally {
            router.replace('/limited');
        }
    });

    // whoever comes by an invitation sits down at once, unless that would cost them another table
    const isInvitedElsewhere = invitedTo != null && sets != null && event?.id !== invitedTo;
    const autoJoined = useRef<string | null>(null);
    useEffect(() => {
        if (invitedTo && isInvitedElsewhere && !event && autoJoined.current !== invitedTo) {
            autoJoined.current = invitedTo;
            join(invitedTo);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [invitedTo, isInvitedElsewhere, event]);

    const changeDeck = (changed: ILimitedDeckChoice, opened = hasOpened) => {
        setDeck(changed);
        setHasOpened(opened);
        if (!event) {
            return;
        }
        storeDeck(event.id, changed, opened);
        // a friend who has been asked for a game plays the deck as it is when they accept
        const asked = event.opponents.find(({ challenge }) => challenge === 'sent');
        if (asked && !deckProblem(changed)) {
            actLimitedAsync(user, 'challenge', { eventId: event.id, deck: changed, seat: asked.seat, isUpdate: true })
                .catch((caught) => setError(describeError(caught)));
        }
    };

    const start = (kind: LimitedKind, set: string, withFriends: boolean, options: ILimitedOptions) => run(async () => {
        await act(user, 'start', { kind, set, withFriends, options });
    });
    const problem = deckProblem(deck);
    const isBuilding = event?.canBuild && (event.kind !== LimitedKind.Sealed || hasOpened);
    const friends = event?.opponents.filter(({ isBot }) => !isBot) ?? [];

    /** The parts of the page for the player's table */
    const renderEvent = (shown: ILimitedEvent) => {
        const eventId = shown.id;
        const challenge = ({ seat }: ILimitedOpponent) => run(async () => {
            await act(user, 'challenge', { eventId, seat, deck });
        });
        const endChallenge = ({ seat }: ILimitedOpponent) => run(async () => {
            await act(user, 'end-challenge', { eventId, seat });
        });
        if (!shown.isStarted) {
            return (
                <WaitingRoom
                    event={shown}
                    isBusy={isBusy}
                    onBegin={() => run(async () => { await act(user, 'begin', { eventId }); })}
                    onOptions={(options) => run(async () => { await act(user, 'options', { eventId, options }); })}
                />
            );
        }
        if (!shown.canBuild) {
            return (
                <DraftTable
                    event={shown}
                    isPicking={isBusy}
                    onPick={(cardId) => run(async () => { await act(user, 'pick', { eventId, pickNumber: shown.draft?.pickNumber ?? 0, cardId }); })}
                    onLetBotPick={(seat, on) => run(async () => { await act(user, 'let-bot-pick', { eventId, seat, on }); })}
                />
            );
        }
        if (!isBuilding) {
            return <SealedOpening event={shown} onDone={() => changeDeck(deck, true)} />;
        }
        return (
            <>
                <ChallengeBanner event={shown} isBusy={isBusy} problem={problem} onAccept={challenge} onEnd={endChallenge} />
                {shown.game && !shown.game.isNew && (
                    <Box sx={{ ...panelSx, ...rowSx, justifyContent: 'space-between' }}>
                        <Typography sx={hintSx}>{shown.game.opponent ? `Your game against ${shown.game.opponent} is not over.` : 'Your lobby is still open.'}</Typography>
                        <Button variant="contained" sx={mainButtonSx} onClick={() => router.push('/lobby')}>Go back to it</Button>
                    </Box>
                )}
                <ToggleButtonGroup exclusive fullWidth value={view} onChange={(_, value: View | null) => value && setView(value)} aria-label="What to do" sx={{ backgroundColor: 'rgba(0, 0, 0, 0.65)' }}>
                    <ToggleButton value={View.Deck} sx={toggleSx}>My deck ({deck.cards.length} of {LimitedDeckSize})</ToggleButton>
                    <ToggleButton value={View.Play} sx={toggleSx}>{matchOpponent(shown) ? 'Play your match' : problem ? 'Play' : 'Play it'}</ToggleButton>
                </ToggleButtonGroup>
                {view === View.Deck && (
                    <LimitedDeckBuilder
                        event={shown}
                        deck={deck}
                        isBusy={isBusy}
                        onChange={changeDeck}
                        onSuggest={() => run(async () => changeDeck(await suggestLimitedDeckAsync(user, eventId)))}
                    />
                )}
                {view === View.Play && (
                    <LimitedPlay
                        event={shown}
                        deck={deck}
                        isBusy={isBusy}
                        onPlayBot={(opponentSeat, strategy) => run(async () => { await act(user, 'play', { eventId, deck, opponentSeat, strategy }); })}
                        onChallenge={challenge}
                        onEndChallenge={endChallenge}
                        onCallMatch={(seat) => run(async () => { await act(user, 'call-match', { eventId, seat }); })}
                        onOpenLobby={() => run(async () => { await act(user, 'play', { eventId, deck }); })}
                    />
                )}
            </>
        );
    };

    return (
        <Box
            sx={{ height: '100dvh', overflowY: 'auto', boxSizing: 'border-box', padding: { xs: '1rem 0.6rem', md: '1.5rem 2rem' } }}
            data-testid="limited-page"
        >
            <Box sx={{ maxWidth: '90rem', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <Box sx={{ ...rowSx, justifyContent: 'space-between' }}>
                    <Box>
                        <Typography component="h1" sx={{ fontSize: '1.8rem', color: 'white', textShadow: '0 2px 8px rgba(0, 0, 0, 0.7)' }}>
                            {event ? `${event.setName} ${event.kind === LimitedKind.Sealed ? 'Sealed' : 'Draft'}` : 'Sealed and Draft'}
                        </Typography>
                        {event && event.wins + event.losses > 0 && (
                            <Typography sx={hintSx} data-testid="limited-record">Your record: {describeRecord(event.wins, event.losses)}</Typography>
                        )}
                    </Box>
                    <Box sx={rowSx}>
                        {event && <Button variant="outlined" onClick={() => setIsLeaving(true)}>{event.isStarted ? 'New event' : 'Leave table'}</Button>}
                        <Button variant="outlined" onClick={() => router.push('/')}>Home</Button>
                    </Box>
                </Box>

                {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

                {event && isLeaving && (
                    <Box sx={{ ...panelSx, ...rowSx, justifyContent: 'space-between' }} role="alertdialog" aria-label="Leave this table">
                        <Typography sx={hintSx}>
                            {event.isStarted ? 'Leaving throws away these cards and your deck.' : 'You can come back with the invite link.'}
                            {event.isStarted && friends.length > 0 && ' A bot takes your seat, and your friends go on without you.'}
                        </Typography>
                        <Box sx={rowSx}>
                            <Button variant="outlined" onClick={() => setIsLeaving(false)}>Stay</Button>
                            <Button variant="contained" sx={mainButtonSx} disabled={isBusy} onClick={() => run(async () => { await act(user, 'leave', { eventId: event.id }); })}>Leave</Button>
                        </Box>
                    </Box>
                )}

                {event && invitedTo && isInvitedElsewhere && (
                    <Box sx={{ ...panelSx, ...rowSx, justifyContent: 'space-between' }} role="alertdialog" aria-label="Join another table">
                        <Typography sx={hintSx}>You are invited to another table. Joining it throws away these cards and your deck.</Typography>
                        <Box sx={rowSx}>
                            <Button variant="outlined" onClick={() => router.replace('/limited')}>Stay here</Button>
                            <Button variant="contained" sx={mainButtonSx} disabled={isBusy} onClick={() => join(invitedTo)}>Join them</Button>
                        </Box>
                    </Box>
                )}

                {!event && sets && !(invitedTo && isInvitedElsewhere) && <LimitedStart sets={sets} isBusy={isBusy} onStart={start} />}
                {event && renderEvent(event)}
            </Box>
        </Box>
    );
};

export default Limited;
