import React, { useState } from 'react';
import { Box, Dialog, Menu, MenuItem } from '@mui/material';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import PaletteIcon from '@mui/icons-material/Palette';
import SettingsIcon from '@mui/icons-material/Settings';
import ViewCarouselIcon from '@mui/icons-material/ViewCarousel';
import Link from 'next/link';
import NicknameForm from '@/app/_components/_sharedcomponents/Nickname/NicknameForm';
import { dialogStyles, Palette, smallButton } from '@/app/_components/DeckBuilder/deckBuilderStyles';
import { useOpenProfile } from '@/app/_hooks/useOpenProfile';
import { SiteName } from '@/app/_utils/selfHosted';

interface IHomeHeaderProps {
    nickname: string;
    onNickname: (nickname: string) => void;
    onOpenProfile: () => void;
}

/** The site's name, the ways to its other pages, and who is playing */
const HomeHeader: React.FC<IHomeHeaderProps> = ({ nickname, onNickname, onOpenProfile }) => {
    const profile = useOpenProfile();
    const [menu, setMenu] = useState<HTMLElement | null>(null);
    const [isRenaming, setIsRenaming] = useState(false);

    const fromMenu = (action: () => void) => () => {
        setMenu(null);
        action();
    };

    // ----------------Styles----------------//
    const styles = {
        header: {
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem 1.5rem',
            '& h1': { margin: 0, fontSize: { xs: '2rem', md: '2.4rem' }, fontWeight: 600, lineHeight: 1.1, color: 'white', textShadow: '0 2px 8px rgba(0, 0, 0, 0.7)' },
            '& nav': { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' },
            '& nav > a, & nav > button': {
                ...smallButton,
                height: '44px',
                padding: '0 14px',
                fontSize: '1rem',
                textDecoration: 'none',
                backgroundColor: 'rgba(0, 0, 0, 0.65)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                '@media (hover: hover)': { '&:hover': { backgroundColor: 'rgba(60, 80, 100, 0.8)' } },
            },
        },
        menuPaper: { sx: { minWidth: '220px', background: '#1a2430', backgroundImage: 'none', color: Palette.ink, border: `1px solid ${Palette.line}` } },
    };

    return (
        <Box component="header" sx={styles.header}>
            <h1>{SiteName}</h1>
            <nav aria-label="Pages">
                <Link href="/DeckBuilder" data-testid="self-hosted-deck-builder"><ViewCarouselIcon /> Deck builder</Link>
                <Link href="/Preferences?tab=cosmetics" data-testid="self-hosted-cosmetics"><PaletteIcon /> Card back and table</Link>
                <Link href="/Preferences" data-testid="self-hosted-settings"><SettingsIcon /> Settings</Link>
                <button type="button" aria-haspopup="menu" aria-label={`Playing as ${nickname}`} onClick={(event) => setMenu(event.currentTarget)}>
                    <AccountCircleIcon /> <span data-testid="self-hosted-nickname">{nickname}</span> <ArrowDropDownIcon />
                </button>
            </nav>
            <Menu anchorEl={menu} open={menu !== null} onClose={() => setMenu(null)} slotProps={{ paper: styles.menuPaper }}>
                <MenuItem onClick={fromMenu(() => setIsRenaming(true))}>Change nickname</MenuItem>
                <MenuItem onClick={fromMenu(onOpenProfile)}>{profile ? `${profile.name}'s profile` : 'Make or open a profile'}</MenuItem>
            </Menu>
            <Dialog open={isRenaming} onClose={() => setIsRenaming(false)} slotProps={{ paper: { 'aria-label': 'Change nickname', sx: { ...dialogStyles, '& input, & textarea': {}, '& button': {} } } }}>
                <h2>Change nickname</h2>
                <p>This is how the other players see you.</p>
                <NicknameForm
                    initialNickname={nickname}
                    submitLabel="Save"
                    onSaved={(saved) => {
                        onNickname(saved);
                        setIsRenaming(false);
                    }}
                />
            </Dialog>
        </Box>
    );
};

export default HomeHeader;
