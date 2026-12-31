'use client';
import React, { useEffect, useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import ProfileDialog from '@/app/_components/Profile/ProfileDialog';
import { checkNickname, getStoredNickname, isSelfHosted, storeNickname } from '@/app/_utils/selfHosted';
import NicknameForm from './NicknameForm';

/**
 * On a self-hosted server, asks a player who hasn't picked a nickname yet for one before anything else loads, so the
 * lobby and the game connect under that name (an invite link included). Elsewhere it renders its children as they are.
 */
const NicknameGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const selfHosted = isSelfHosted();
    // undefined until the browser's storage has been read
    const [nickname, setNickname] = useState<string | null | undefined>(selfHosted ? undefined : null);

    const [isProfileOpen, setIsProfileOpen] = useState(false);

    /** A profile opened on this device brings its name along */
    const takeNameOf = (profileName: string) => {
        const checked = checkNickname(profileName);
        if ('nickname' in checked) {
            storeNickname(checked.nickname);
            setNickname(checked.nickname);
        }
    };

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
                <Button variant="text" onClick={() => setIsProfileOpen(true)}>I have a profile here</Button>
                <ProfileDialog isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} nickname="" onOpened={takeNameOf} />
            </Box>
        </Box>
    );
};

export default NicknameGate;
