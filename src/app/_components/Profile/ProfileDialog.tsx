import React, { useEffect, useState } from 'react';
import { Box, Dialog } from '@mui/material';
import { useOpenProfile } from '@/app/_hooks/useOpenProfile';
import { closeOpenProfileAsync, openProfileAsync } from '@/app/_utils/deckBuilder/deckSync';
import { changeLockAsync, createProfileAsync, fetchProfilesAsync, type IListedProfile, type IProfileList, ProfileError, unlockProfileAsync } from '@/app/_utils/profiles/profileApi';
import { dialogStyles, Palette } from '../DeckBuilder/deckBuilderStyles';
import LockPicker from './LockPicker';
import { type IProfileDialogProps, LockLength } from './ProfileTypes';

enum Page {

    /** What a profile is for, or what can be done with the one that is open */
    Start,
    Create,
    Choose,
    Unlock,
    ChangeLock,
}

/**
 * The player's profile, which keeps their Twin Suns decks on the server: to make one, to open one on this device with the
 * cards of its picture lock, or to close the one that is open here.
 */
const ProfileDialog: React.FC<IProfileDialogProps> = ({ isOpen, onClose, ...props }) => (
    <Dialog open={isOpen} onClose={onClose} slotProps={{ paper: { sx: { ...dialogStyles, maxHeight: 'calc(100dvh - 32px)' }, 'aria-label': 'Your profile' } }}>
        {isOpen && <ProfileDialogContent onClose={onClose} {...props} />}
    </Dialog>
);

const ProfileDialogContent: React.FC<Omit<IProfileDialogProps, 'isOpen'>> = ({ onClose, nickname, onMessage, onOpened, onClosed }) => {
    const profile = useOpenProfile();
    const [list, setList] = useState<IProfileList | null>(null);
    const [page, setPage] = useState(Page.Start);
    const [chosen, setChosen] = useState<IListedProfile | null>(null);
    const [name, setName] = useState(nickname);
    const [picks, setPicks] = useState<string[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [isBusy, setIsBusy] = useState(false);

    const run = async (work: () => Promise<void>) => {
        setIsBusy(true);
        setError(null);
        try {
            await work();
        } catch (caught) {
            setError(caught instanceof ProfileError ? caught.message : 'The server doesn\'t answer. Try again in a moment.');
            setPicks([]);
        } finally {
            setIsBusy(false);
        }
    };
    useEffect(() => {
        void run(async () => setList(await fetchProfilesAsync()));
    }, []);

    const goTo = (next: Page) => {
        setPage(next);
        setPicks([]);
        setError(null);
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        void run(async () => {
            if (page === Page.ChangeLock && profile) {
                await changeLockAsync(profile.token, picks);
                onMessage?.('Your three cards are changed.');
            } else {
                const opened = page === Page.Create ? await createProfileAsync(name, picks) : await unlockProfileAsync(chosen?.id ?? '', picks);
                const result = await openProfileAsync(opened);
                onOpened?.(opened.name);
                onMessage?.(result?.keptBoth.length
                    ? `Some decks were different here and in your profile. Both are kept: ${result.keptBoth.join(', ')}.`
                    : `This is ${opened.name}'s profile now. Decks you build are saved to it.`);
            }
            onClose();
        });
    };
    const close = () => run(async () => {
        await closeOpenProfileAsync();
        onClosed?.();
        onMessage?.('Your profile is closed on this device.');
        onClose();
    });

    // ----------------Styles----------------//
    const styles = {
        content: {
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            '& h2, & p': { margin: 0 },
            '& label': { display: 'grid', gap: '4px', fontSize: '14px', fontWeight: 600 },
            '& .names': { display: 'flex', flexWrap: 'wrap', gap: '8px' },
            '& .names button': { fontSize: '16px' },
            '& .buttons': { marginTop: 0, flexWrap: 'wrap' },
            '& .status': { color: Palette.muted },
        },
    };

    const pickerPage = (heading: string, text: React.ReactNode, submitLabel: string, onBack: () => void) => (
        <Box component="form" sx={styles.content} onSubmit={submit}>
            <h2>{heading}</h2>
            {page === Page.Create && (
                <label>
                    Name
                    <input value={name} maxLength={20} autoComplete="off" onChange={(event) => setName(event.target.value)} />
                </label>
            )}
            <p>{text}</p>
            <LockPicker cards={list?.lockCards ?? []} picks={picks} onChange={setPicks} isDisabled={isBusy} />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="buttons">
                <button type="button" onClick={onBack}>Back</button>
                <button type="submit" className="main" disabled={isBusy || picks.length < LockLength || (page === Page.Create && !name.trim())}>{isBusy ? 'One moment…' : submitLabel}</button>
            </div>
        </Box>
    );

    switch (page) {
        case Page.Create:
            return pickerPage('Make a profile', 'Pick three cards, in an order you will remember. They open your profile on your other devices.', 'Make it', () => goTo(Page.Start));
        case Page.ChangeLock:
            return pickerPage('Change your three cards', 'Pick three cards, in an order you will remember.', 'Change', () => goTo(Page.Start));
        case Page.Unlock:
            return pickerPage(
                `Open ${chosen?.name}'s profile`,
                chosen?.needsNewLock ? 'Its cards were reset by the host. Pick three new ones, in an order you will remember.' : 'Pick your three cards in order.',
                'Open', () => goTo(Page.Choose)
            );
        case Page.Choose:
            return (
                <Box sx={styles.content}>
                    <h2>Which is yours?</h2>
                    <div className="names">
                        {list?.profiles.map((listed) => (
                            <button
                                key={listed.id}
                                type="button"
                                onClick={() => {
                                    setChosen(listed);
                                    goTo(Page.Unlock);
                                }}
                            >
                                {listed.name}
                            </button>
                        ))}
                    </div>
                    <div className="buttons"><button type="button" onClick={() => goTo(Page.Start)}>Back</button></div>
                </Box>
            );
        default:
            return (
                <Box sx={styles.content}>
                    <h2>{profile ? `${profile.name}'s profile` : 'Your decks on any device'}</h2>
                    {profile ? (
                        <p>Your decks are saved in it, with their piles, cuts and drawer. To go on with them on another device, open the profile there with your three cards.</p>
                    ) : list && !list.isAvailable ? (
                        <p>This server has no profiles, so your decks are kept in this browser only.</p>
                    ) : (
                        <p>Without a profile, your decks are kept in this browser only. With one they are saved on the server too, and friends can look at them and take copies. It takes a name and three cards instead of a password.</p>
                    )}
                    {error && <p className="error" role="alert">{error}</p>}
                    {!list && !error && <p className="status" role="status">One moment…</p>}
                    <div className="buttons">
                        {profile ? (
                            <>
                                <button type="button" disabled={isBusy} onClick={() => void close()}>Close on this device</button>
                                <button type="button" disabled={isBusy || !list} onClick={() => goTo(Page.ChangeLock)}>Change my cards</button>
                                <button type="button" className="main" onClick={onClose}>Done</button>
                            </>
                        ) : (
                            <>
                                <button type="button" onClick={onClose}>{list && !list.isAvailable ? 'Close' : 'Not now'}</button>
                                {list?.isAvailable && list.profiles.length > 0 && <button type="button" onClick={() => goTo(Page.Choose)}>I have one</button>}
                                {list?.isAvailable && <button type="button" className="main" onClick={() => goTo(Page.Create)}>Make a profile</button>}
                            </>
                        )}
                    </div>
                </Box>
            );
    }
};

export default ProfileDialog;
