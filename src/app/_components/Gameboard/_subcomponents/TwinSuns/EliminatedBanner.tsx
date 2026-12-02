import React, { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';

interface IEliminatedBannerProps {
    sidebarOpen: boolean;
}

/**
 * Twin Suns: tells a player their base has been destroyed and they are out of the game (CR 11.3). The game goes on for
 * the others until the end of the phase, and the player can keep watching it, so the banner can be closed.
 */
const EliminatedBanner: React.FC<IEliminatedBannerProps> = ({ sidebarOpen }) => {
    const [dismissed, setDismissed] = useState(false);
    if (dismissed) {
        return null;
    }

    // ----------------Styles----------------//
    const styles = {
        overlay: {
            position: 'fixed',
            top: 0,
            left: 0,
            bottom: 0,
            right: sidebarOpen ? { xs: 0, md: 'min(20%, 280px)' } : 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 20,
            backgroundColor: 'rgba(0, 0, 0, 0.55)',
        },
        card: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.75rem',
            padding: '1.5rem 2.5rem',
            borderRadius: '16px',
            border: '2px solid var(--initiative-red)',
            backgroundColor: 'rgba(10, 12, 24, 0.92)',
            boxShadow: '0 0 40px rgba(220, 53, 69, 0.6)',
            textAlign: 'center',
            maxWidth: 'calc(100% - 2rem)',
        },
        title: {
            color: 'white',
            fontWeight: 800,
            fontSize: 'clamp(1.4rem, 3vh, 2.2rem)',
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
        },
        text: {
            color: 'rgba(255, 255, 255, 0.85)',
        },
    };

    return (
        <Box sx={styles.overlay} role="alertdialog" aria-label="You have been eliminated" data-testid="twin-suns-eliminated">
            <Box sx={styles.card}>
                <Typography sx={styles.title}>You have been eliminated</Typography>
                <Typography sx={styles.text}>
                    Your base was destroyed. The game ends at the end of this phase; the player with the most base HP left wins.
                </Typography>
                <Button variant="contained" onClick={() => setDismissed(true)}>Keep watching</Button>
            </Box>
        </Box>
    );
};

export default EliminatedBanner;
