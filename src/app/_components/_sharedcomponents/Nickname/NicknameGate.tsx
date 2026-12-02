'use client';
import React, { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { getStoredNickname, isSelfHosted } from '@/app/_utils/selfHosted';
import NicknameForm from './NicknameForm';

/**
 * On a self-hosted server, asks a player who hasn't picked a nickname yet for one before anything else loads, so the
 * lobby and the game connect under that name (an invite link included). Elsewhere it renders its children as they are.
 */
const NicknameGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const selfHosted = isSelfHosted();
    // undefined until the browser's storage has been read
    const [nickname, setNickname] = useState<string | null | undefined>(selfHosted ? undefined : null);

    useEffect(() => {
        if (selfHosted) {
            setNickname(getStoredNickname());
        }
    }, [selfHosted]);

    if (!selfHosted || nickname) {
        return <>{children}</>;
    }
    if (nickname === undefined) {
        return null;
    }

    // ----------------Styles----------------//
    const styles = {
        screen: {
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            boxSizing: 'border-box',
        },
        card: {
            width: 'min(100%, 28rem)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem',
            padding: '2rem',
            borderRadius: '16px',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            backgroundColor: 'rgba(10, 12, 24, 0.85)',
            backdropFilter: 'blur(12px)',
        },
        title: {
            color: 'white',
            fontWeight: 700,
            fontSize: '1.6rem',
        },
        text: {
            color: 'rgba(255, 255, 255, 0.8)',
        },
    };

    return (
        <Box sx={styles.screen}>
            <Box sx={styles.card} data-testid="nickname-gate">
                <Typography sx={styles.title}>Pick a nickname</Typography>
                <Typography sx={styles.text}>
                    This is how the other players see you in the lobby, the game and the chat. You can change it later on the home page.
                </Typography>
                <NicknameForm submitLabel="Continue" onSaved={setNickname} />
            </Box>
        </Box>
    );
};

export default NicknameGate;
