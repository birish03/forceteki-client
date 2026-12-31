'use client';
import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Snackbar, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import HomePagePlayMode from '@/app/_components/HomePage/HomePagePlayMode';
import { headingSx, hintSx, mainButtonSx, panelSx } from '@/app/_components/Limited/limitedStyles';
import { messageStyles } from '@/app/_components/DeckBuilder/deckBuilderStyles';
import ProfileDialog from '@/app/_components/Profile/ProfileDialog';
import { getStoredNickname } from '@/app/_utils/selfHosted';
import HomeDecks from './_subcomponents/HomeDecks';
import HomeHeader from './_subcomponents/HomeHeader';
import WhatsNew from './_subcomponents/WhatsNew';

/**
 * The home page of a self-hosted server (a private server for a group of friends): the ways to play, the player's decks
 * beside them, and what was added lately. Twin Suns starts from the create-lobby form, Sealed and Draft on its own page.
 * Karabast's own home page (news, public games, quick match, sign-in) isn't shown.
 */
const SelfHostedHome: React.FC = () => {
    const router = useRouter();
    const [nickname, setNickname] = useState('');
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const twinSunsRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setNickname(getStoredNickname() ?? '');
    }, []);

    const showLobbyForm = () => {
        twinSunsRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        twinSunsRef.current?.querySelector<HTMLElement>('button[type="submit"]')?.focus({ preventScroll: true });
        setMessage('Your deck is chosen. Create the lobby when you are ready.');
    };

    // ----------------Styles----------------//
    const styles = {
        page: {
            minHeight: '100dvh',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem',
            width: 'min(100%, 96rem)',
            margin: '0 auto',
            padding: { xs: '1rem 0.75rem', md: '1.5rem 2rem 1rem' },
        },
        columns: {
            display: 'grid',
            gap: '1.25rem',
            alignItems: 'start',
            gridTemplateColumns: 'minmax(0, 1fr)',
            '@media (min-width: 860px)': {
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                '& > :last-child': { gridColumn: '1 / -1' },
            },
            '@media (min-width: 1200px)': {
                gridTemplateColumns: 'minmax(0, 1.05fr) minmax(0, 1.1fr) minmax(0, 0.75fr)',
                '& > :last-child': { gridColumn: 'auto' },
            },
        },
        play: {
            display: 'grid',
            gap: '1.25rem',
        },
        limited: {
            ...panelSx,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            '& > div': { flex: '1 1 14rem' },
        },
        footer: {
            marginTop: 'auto',
            paddingTop: '0.5rem',
            textAlign: 'center',
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: '0.8rem',
        },
    };

    return (
        <Box sx={styles.page} data-testid="self-hosted-home">
            <HomeHeader nickname={nickname} onNickname={setNickname} onOpenProfile={() => setIsProfileOpen(true)} />

            <Box component="main" sx={styles.columns}>
                <Box sx={styles.play}>
                    <Box ref={twinSunsRef} data-testid="self-hosted-twin-suns">
                        <HomePagePlayMode />
                    </Box>
                    <Box component="section" sx={styles.limited}>
                        <div>
                            <Box component="h2" sx={headingSx}>Sealed and Draft</Box>
                            <Box component="p" sx={hintSx}>Open packs, build a deck from them, and play friends or bots.</Box>
                        </div>
                        <Button variant="contained" sx={mainButtonSx} onClick={() => router.push('/limited')} data-testid="self-hosted-limited">Open packs</Button>
                    </Box>
                    <Box component="p" sx={{ ...panelSx, ...hintSx }}>
                        <strong>Joining a friend?</strong> Open the invite link they send you.
                    </Box>
                </Box>
                <HomeDecks onOpenProfile={() => setIsProfileOpen(true)} onPlay={showLobbyForm} onMessage={setMessage} />
                <WhatsNew />
            </Box>

            <Typography sx={styles.footer}>
                Unofficial fan project, not affiliated with Disney, Lucasfilm or Fantasy Flight Games. Built on Karabast (MIT).
            </Typography>

            <ProfileDialog isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} nickname={nickname} onMessage={setMessage} />
            <Snackbar open={message !== null} autoHideDuration={6000} onClose={() => setMessage(null)} message={message} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} ContentProps={{ sx: messageStyles }} />
        </Box>
    );
};

export default SelfHostedHome;
