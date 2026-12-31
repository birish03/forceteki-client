'use client';
import React, { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import HomePagePlayMode from '@/app/_components/HomePage/HomePagePlayMode';
import NicknameForm from '@/app/_components/_sharedcomponents/Nickname/NicknameForm';
import { getStoredNickname, SiteName } from '@/app/_utils/selfHosted';

/**
 * The home page of a self-hosted server (a private server for a group of friends). It exists to start a game: the
 * player's nickname, the create-lobby form (Twin Suns and private by default), and how to join a friend's game.
 * Karabast's own home page (news, public games, quick match, sign-in) isn't shown.
 */
const SelfHostedHome: React.FC = () => {
    const [nickname, setNickname] = useState<string | null>(null);
    const [isEditingNickname, setIsEditingNickname] = useState(false);
    const router = useRouter();

    useEffect(() => {
        setNickname(getStoredNickname());
    }, []);

    // ----------------Styles----------------//
    const styles = {
        page: {
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: { xs: '1.5rem 1rem 1rem', md: '2.5rem 1rem 1rem' },
            boxSizing: 'border-box',
            gap: '1.5rem',
        },
        header: {
            textAlign: 'center',
            textShadow: '0 2px 8px rgba(0, 0, 0, 0.7)',
        },
        title: {
            fontSize: { xs: '2.6rem', md: '3.2rem' },
            fontWeight: 400,
            color: 'white',
            lineHeight: 1.1,
        },
        subtitle: {
            color: 'rgba(255, 255, 255, 0.8)',
            fontSize: '1.05rem',
        },
        column: {
            width: 'min(100%, 34rem)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
        },
        nicknameCard: {
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            padding: '1rem 1.25rem',
            borderRadius: '12px',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            backdropFilter: 'blur(12px)',
        },
        nicknameRow: {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
        },
        label: {
            color: 'rgba(255, 255, 255, 0.7)',
            fontSize: '0.85rem',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
        },
        nickname: {
            color: 'white',
            fontWeight: 700,
            fontSize: '1.3rem',
        },
        cosmeticsHint: {
            color: 'rgba(255, 255, 255, 0.85)',
        },
        help: {
            padding: '0.9rem 1.25rem',
            borderRadius: '12px',
            border: '1px dashed rgba(255, 255, 255, 0.25)',
            backgroundColor: 'rgba(0, 0, 0, 0.45)',
            color: 'rgba(255, 255, 255, 0.85)',
        },
        footer: {
            marginTop: 'auto',
            paddingTop: '1rem',
            textAlign: 'center',
            color: 'rgba(255, 255, 255, 0.6)',
            fontSize: '0.75rem',
            maxWidth: '40rem',
        },
    };

    return (
        <Box sx={styles.page} data-testid="self-hosted-home">
            <Box sx={styles.header}>
                <Typography component="h1" sx={styles.title}>{SiteName}</Typography>
                <Typography sx={styles.subtitle}>Star Wars: Unlimited with friends</Typography>
            </Box>

            <Box sx={styles.column}>
                <Box sx={styles.nicknameCard}>
                    <Typography sx={styles.label}>Playing as</Typography>
                    {isEditingNickname ? (
                        <NicknameForm
                            initialNickname={nickname ?? ''}
                            submitLabel="Save"
                            onSaved={(saved) => {
                                setNickname(saved);
                                setIsEditingNickname(false);
                            }}
                        />
                    ) : (
                        <Box sx={styles.nicknameRow}>
                            <Typography sx={styles.nickname} data-testid="self-hosted-nickname">{nickname}</Typography>
                            <Button variant="outlined" onClick={() => setIsEditingNickname(true)}>Change</Button>
                        </Box>
                    )}
                    <Box sx={styles.nicknameRow}>
                        <Typography sx={styles.cosmeticsHint}>Your card back and table background</Typography>
                        <Button variant="outlined" onClick={() => router.push('/Preferences?tab=cosmetics')} data-testid="self-hosted-cosmetics">
                            Choose
                        </Button>
                    </Box>
                    <Box sx={styles.nicknameRow}>
                        <Typography sx={styles.cosmeticsHint}>Your Twin Suns decks</Typography>
                        <Button variant="outlined" onClick={() => router.push('/DeckBuilder')} data-testid="self-hosted-deck-builder">
                            Build a deck
                        </Button>
                    </Box>
                </Box>

                <HomePagePlayMode />

                <Box sx={styles.nicknameCard}>
                    <Box sx={styles.nicknameRow}>
                        <Box>
                            <Typography sx={styles.label}>Sealed and Draft</Typography>
                            <Typography sx={styles.cosmeticsHint}>Open packs, build a deck, and play friends or bots</Typography>
                        </Box>
                        <Button variant="contained" onClick={() => router.push('/limited')} data-testid="self-hosted-limited">Open packs</Button>
                    </Box>
                </Box>

                <Typography sx={styles.help}>
                    <strong>Joining a friend&apos;s game?</strong> Open the invite link they send you. To host, create a lobby
                    above, then use <em>Copy Invite Link</em> in the lobby and share it.
                </Typography>
            </Box>

            <Typography sx={styles.footer}>
                Unofficial fan project, not affiliated with Disney, Lucasfilm or Fantasy Flight Games. Built on Karabast (MIT).
            </Typography>
        </Box>
    );
};

export default SelfHostedHome;
