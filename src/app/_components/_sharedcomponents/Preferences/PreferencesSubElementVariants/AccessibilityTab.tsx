import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Divider } from '@mui/material';
import PreferenceOption from '@/app/_components/_sharedcomponents/Preferences/_subComponents/PreferenceOption';
import { useClarityPreferences } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityPreferences';

/**
 * A player's own choices for seeing what happens at the table. Kept on this device and changed at once, needing
 * nothing from the server and nobody else's say, so they need no saving.
 */
function AccessibilityTab() {
    const [clarity, updateClarity] = useClarityPreferences();

    // ----------------Styles----------------//
    const styles = {
        typographyContainer: {
            mb: '0.5rem',
        },
        functionContainer: {
            mb: '3.5rem',
        },
        description: {
            color: '#aaa',
            fontSize: '0.9rem',
            mb: '1rem',
        },
    };

    return (
        <Box sx={styles.functionContainer}>
            <Typography sx={styles.typographyContainer} variant={'h2'}>Twin Suns</Typography>
            <Divider sx={{ mb: '20px' }} />
            <Typography sx={styles.description}>
                Only on this device, and only for you. Takes effect at once, during a game too.
            </Typography>
            <Box sx={{ mb: '10px' }}>
                <PreferenceOption
                    option={'Action Arrows'}
                    optionDescription={'Draws an arrow from each attacker to what it attacks, and a dashed one from a card whose ability dealt damage to each card it damaged. They fade after a few seconds.'}
                    iconType="checkbox"
                    onChange={(checked) => updateClarity({ arrows: checked })}
                    defaultChecked={clarity.arrows}
                />
            </Box>
        </Box>
    );
}

export default AccessibilityTab;
