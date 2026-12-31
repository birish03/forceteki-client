import React, { useCallback, useEffect, useState } from 'react';
import { Box, Dialog } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CardStyle } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { dialogStyles, Palette, smallButton } from '@/app/_components/DeckBuilder/deckBuilderStyles';
import { headingSx, hintSx, panelSx } from '@/app/_components/Limited/limitedStyles';
import { useOpenProfile } from '@/app/_hooks/useOpenProfile';
import { describeKeptBoth } from '@/app/_hooks/useDraftSaving';
import { copyFriendsDeckAsync, deleteDeck, onDeckChange, syncDecksAsync } from '@/app/_utils/deckBuilder/deckSync';
import { completeBuilderDecksAsync, type IBuilderDeck, loadBuilderDecks, setCurrentDraftId } from '@/app/_utils/deckBuilder/draftStorage';
import { chooseDeckToPlay } from '@/app/_utils/deckBuilder/playableDecks';
import type { IProfileDecks } from '@/app/_utils/profiles/profileApi';
import { CardImageLocale, s3CardImageURL } from '@/app/_utils/s3Utils';
import { loadSavedDecks } from '@/app/_utils/ServerAndLocalStorageUtils';

interface IHomeDecksProps {
    onOpenProfile: () => void;

    /** A deck was chosen for the lobby form */
    onPlay: () => void;
    onMessage: (message: string) => void;
}

interface IDeckRowProps {
    name: string;
    leaders: string[];
    status: string;
    children: React.ReactNode;
}

const DeckRow: React.FC<IDeckRowProps> = ({ name, leaders, status, children }) => (
    <li>
        <span className="leaders" aria-hidden>
            {leaders.map((id) => (
                <span key={id}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s3CardImageURL({ id, count: 1 }, CardImageLocale.English, CardStyle.PlainLeader)} alt="" loading="lazy" />
                </span>
            ))}
        </span>
        <span className="deck">
            <strong>{name}</strong>
            <span>{status}</span>
        </span>
        <span className="actions">{children}</span>
    </li>
);

const statusOf = (isReady: boolean, cardCount: number) => (isReady ? `Ready · ${cardCount} cards` : `Not finished · ${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`);

/** The player's own decks, to play, change or delete, and their friends' decks, to copy */
const HomeDecks: React.FC<IHomeDecksProps> = ({ onOpenProfile, onPlay, onMessage }) => {
    const router = useRouter();
    const profile = useOpenProfile();
    const [decks, setDecks] = useState<IBuilderDeck[]>([]);
    const [friends, setFriends] = useState<IProfileDecks[]>([]);
    const [linkCount, setLinkCount] = useState(0);
    const [toDelete, setToDelete] = useState<IBuilderDeck | null>(null);
    const [isOffline, setIsOffline] = useState(false);

    const refreshAsync = useCallback(async () => {
        try {
            await completeBuilderDecksAsync();
            const result = await syncDecksAsync();
            setFriends(result?.friends.filter((friend) => friend.decks.length > 0) ?? []);
            setIsOffline(false);
            if (result?.keptBoth.length) {
                onMessage(describeKeptBoth(result.keptBoth));
            }
        } catch (error) {
            console.error('Could not bring the decks up to date', error);
            setIsOffline(true);
        } finally {
            setDecks(loadBuilderDecks());
        }
    }, [onMessage]);
    useEffect(() => {
        const showDecks = () => setDecks(loadBuilderDecks());
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                void refreshAsync();
            }
        };
        showDecks();
        setLinkCount(loadSavedDecks().length);
        void refreshAsync();
        const stopWatching = onDeckChange(showDecks);
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            stopWatching();
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [profile, refreshAsync]);

    const edit = (deckId: string | null) => {
        setCurrentDraftId(deckId);
        router.push('/DeckBuilder');
    };
    const play = (deck: IBuilderDeck) => {
        if (chooseDeckToPlay(deck.id)) {
            onPlay();
        }
    };
    const confirmDelete = () => {
        if (toDelete) {
            deleteDeck(toDelete.id);
            setToDelete(null);
            void refreshAsync();
        }
    };
    const copy = async (friend: IProfileDecks, deckId: string) => {
        try {
            edit((await copyFriendsDeckAsync(friend, deckId)).id);
        } catch (error) {
            onMessage(error instanceof Error ? error.message : 'The deck couldn\'t be copied.');
        }
    };

    // ----------------Styles----------------//
    const styles = {
        panel: {
            ...panelSx,
            display: 'grid',
            gap: '0.75rem',
            '& .heading': { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' },
            '& h3': { margin: '0.5rem 0 0', fontSize: '1rem', fontWeight: 700 },
            '& ul': { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.5rem' },
            '& li': {
                display: 'grid',
                gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.5rem 0.6rem',
                borderRadius: '10px',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
            },
            '& .leaders': { display: 'flex', gap: '2px', width: '94px', height: '44px', borderRadius: '6px', overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.08)' },
            '& .leaders > span': { position: 'relative', flex: '1 1 0', overflow: 'hidden' },
            // the picture on the leader's side of the card, without its frame and text
            '& .leaders img': { position: 'absolute', left: '-8px', top: '-14px', width: '122px', maxWidth: 'none', height: 'auto' },
            '& .deck': { display: 'grid', '& > *': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, '& > span': { fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.7)' } },
            '& .actions': { display: 'flex', gap: '0.35rem' },
            '& button': smallButton,
            '& button.main': { background: Palette.accent, color: '#00131c', '@media (hover: hover)': { '&:hover:not(:disabled)': { background: '#5bd4ff' } } },
            '& .link, & a': { padding: 0, height: 'auto', display: 'inline', whiteSpace: 'normal', background: 'none !important', color: '#7fd3ff', fontSize: 'inherit', textDecoration: 'underline' },
        },
    };

    return (
        <Box component="section" sx={styles.panel} aria-labelledby="your-decks" data-testid="self-hosted-decks">
            <div className="heading">
                <Box component="h2" id="your-decks" sx={headingSx}>Your decks</Box>
                <button type="button" onClick={() => edit(null)}>New deck</button>
            </div>
            {decks.length > 0 ? (
                <ul>
                    {decks.map((deck) => {
                        const { leader, secondleader, deck: cards } = deck.decklist;
                        return (
                            <DeckRow
                                key={deck.id}
                                name={deck.name}
                                leaders={[leader, secondleader].flatMap((entry) => (entry ? [entry.id] : []))}
                                status={statusOf(deck.isReady, cards.reduce((sum, { count }) => sum + count, 0))}
                            >
                                {deck.isReady && <button type="button" className="main" aria-label={`Play ${deck.name}`} onClick={() => play(deck)}><PlayArrowIcon /> Play</button>}
                                <button type="button" aria-label={`Edit ${deck.name}`} title="Edit" onClick={() => edit(deck.id)}><EditIcon /></button>
                                <button type="button" aria-label={`Delete ${deck.name}`} title="Delete" onClick={() => setToDelete(deck)}><DeleteIcon /></button>
                            </DeckRow>
                        );
                    })}
                </ul>
            ) : (
                <Box component="p" sx={hintSx}>No decks yet. Build one from your binders, or import one from a deck site there.</Box>
            )}
            <Box component="p" sx={hintSx}>
                {profile ? (isOffline ? 'The server doesn\'t answer. Changes are saved to your profile once it does.' : `Saved to ${profile.name}'s profile, for any device.`) : (
                    <>Kept in this browser only. <button type="button" className="link" onClick={onOpenProfile}>Use them on any device</button></>
                )}
                {linkCount > 0 && <> You also have <Link href="/DeckPage">{linkCount === 1 ? 'a saved deck link' : `${linkCount} saved deck links`}</Link>.</>}
            </Box>

            {friends.map((friend) => (
                <React.Fragment key={friend.id}>
                    <h3>{friend.name}&apos;s decks</h3>
                    <ul>
                        {friend.decks.map((deck) => (
                            <DeckRow key={deck.id} name={deck.name} leaders={deck.leaders} status={statusOf(deck.isReady, deck.cardCount)}>
                                <button type="button" aria-label={`Open a copy of ${deck.name}`} onClick={() => void copy(friend, deck.id)}><ContentCopyIcon /> Copy</button>
                            </DeckRow>
                        ))}
                    </ul>
                </React.Fragment>
            ))}

            <Dialog open={toDelete !== null} onClose={() => setToDelete(null)} slotProps={{ paper: { sx: dialogStyles } }}>
                <h2>Delete “{toDelete?.name}”?</h2>
                <p>{profile ? 'It is gone from your profile, on every device.' : 'It is removed from this browser.'} This can&apos;t be undone.</p>
                <div className="buttons">
                    <button type="button" onClick={() => setToDelete(null)}>Cancel</button>
                    <button type="button" className="main" onClick={confirmDelete}>Delete</button>
                </div>
            </Dialog>
        </Box>
    );
};

export default HomeDecks;
