import * as React from 'react';
import Grid from '@mui/material/Grid';
import { useUser } from '@/app/_contexts/User.context';
import { useEffect, useState } from 'react';
import { savePreferencesGeneric } from '@/app/_utils/genericPreferenceFunctions';
import CosmeticItem from '@/app/_components/_sharedcomponents/Preferences/_subComponents/CosmeticItem';
import OwnImageItem from '@/app/_components/_sharedcomponents/Preferences/_subComponents/OwnImageItem';
import { Accordion, AccordionSummary, AccordionDetails, Typography, Box, FormControlLabel, Checkbox, Link, Radio, RadioGroup } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useCosmetics } from '@/app/_contexts/CosmeticsContext';
import { useGameOptional } from '@/app/_contexts/Game.context';
import { CardArtChoice, ICosmeticsPreferences } from '@/app/_contexts/UserTypes';
import { isSelfHosted } from '@/app/_utils/selfHosted';
import { loadPreferencesFromLocalStorage } from '@/app/_utils/ServerAndLocalStorageUtils';
import { LocalCosmeticType } from '@/app/_utils/localCosmetics';

import { ICosmeticEntity } from '../Preferences.types';

/** Stands for a player who has made no choice: the server knows them by its being absent */
const NoCardArtChoice = 'default';

/** The card art choices, as the player reads them */
const cardArtOptions: { choice: CardArtChoice | typeof NoCardArtChoice, label: string, description: string }[] = [
    {
        choice: NoCardArtChoice,
        label: 'Default',
        description: 'Each card in its finest art. In Sealed and Draft your cards look as you opened them, with Showcase leaders and Prestige cards to find in the packs.',
    },
    {
        choice: CardArtChoice.BestAvailable,
        label: 'Best available',
        description: 'Each card in its finest art, in Sealed and Draft too: a leader\'s Showcase, another card\'s Prestige, or else its Hyperspace art.',
    },
    {
        choice: CardArtChoice.Random,
        label: 'Random alt',
        description: 'Each copy in one of its arts at random, Weekly Play and other promos included, or in its standard art.',
    },
    {
        choice: CardArtChoice.Standard,
        label: 'Standard',
        description: 'Every card in its standard art, except the Showcase and Prestige cards you open in Sealed and Draft.',
    },
];

function CosmeticsTab() {
    const { user, updateUserPreferences } = useUser();
    const { cosmetics, fetchCosmetics, isContributor, localCosmetics, setLocalImageInUse } = useCosmetics();
    const game = useGameOptional();
    // a self-hosted server has no accounts: its players choose here too, and the choice is kept in their browser
    const choosesInBrowser = !user && isSelfHosted();
    // there they can also upload their own card back and background, kept in their browser and seen by them alone
    const ownImagesAllowed = isSelfHosted();
    const usesOwnCardback = ownImagesAllowed && !!localCosmetics.cardback?.inUse;
    const usesOwnBackground = ownImagesAllowed && !!localCosmetics.background?.inUse;
    const [selectedCardback, setSelectedCardback] = useState<string|null>(null);
    const [selectedBackground, setSelectedBackground] = useState<string|null>(null);
    const [selectedCardArt, setSelectedCardArt] = useState<CardArtChoice | undefined>(undefined);
    // const [selectedPlaymat, setSelectedPlaymat] = useState<string|null>(null);
    // const [disablePlaymats, setDisablePlaymats] = useState<boolean>(false);
    const [expandedAccordion, setExpandedAccordion] = useState<string>('cardbacks'); // Default to cardbacks expanded


    useEffect(() => {
        const cosmetics = user ? user.preferences.cosmetics : (choosesInBrowser ? loadPreferencesFromLocalStorage().cosmetics : undefined);
        if (cosmetics) {
            setSelectedCardback(cosmetics.cardback ?? 'Default');
            setSelectedBackground(cosmetics.background ?? 'Default');
            setSelectedCardArt(cosmetics.cardArt);

            /* setSelectedPlaymat(cosmetics.playmat ?? 'none');
            setDisablePlaymats(cosmetics.disablePlaymats ?? false);*/
        }
    }, [user, choosesInBrowser]);

    useEffect(() => {
        if (user?.id || choosesInBrowser) {
            fetchCosmetics();
        }
    }, [user?.id, choosesInBrowser, fetchCosmetics]);

    // in a game or lobby, a browser-kept choice is also sent to the server, which shows it to the table at once
    const sendBrowserChoice = (chosen?: ICosmeticsPreferences) => {
        if (choosesInBrowser && game) {
            game.sendLobbyMessage(['setCosmetics', { cardback: chosen?.cardback, background: chosen?.background, cardArt: chosen?.cardArt }]);
        }
    };

    const onCardbackClick = async (is: string) => {
        setLocalImageInUse(LocalCosmeticType.Cardback, false);
        try {
            const { updatedPreferences } = await savePreferencesGeneric(user, {
                cosmetics: {
                    ...user?.preferences.cosmetics,
                    cardback: is
                }
            }, updateUserPreferences)
            setSelectedCardback(is);
            sendBrowserChoice(updatedPreferences.cosmetics);
        } catch (error) {
            console.error('Failed to save cardback preferences:', error);
        }
    }

    const onBackgroundClick = async (id: string) => {
        setLocalImageInUse(LocalCosmeticType.Background, false);
        try {
            const { updatedPreferences } = await savePreferencesGeneric(user, {
                cosmetics: {
                    ...user?.preferences.cosmetics,
                    background: id
                }
            }, updateUserPreferences)
            setSelectedBackground(id);
            sendBrowserChoice(updatedPreferences.cosmetics);
        } catch (error) {
            console.error('Failed to save background preferences:', error);
        }
    }

    // a card's art is picked when its deck is loaded, so a new choice is for the next game. None: back to the default
    const onCardArtChange = async (choice?: CardArtChoice) => {
        try {
            const { updatedPreferences } = await savePreferencesGeneric(user, {
                cosmetics: {
                    ...user?.preferences.cosmetics,
                    cardArt: choice
                }
            }, updateUserPreferences)
            setSelectedCardArt(choice);
            sendBrowserChoice(updatedPreferences.cosmetics);
        } catch (error) {
            console.error('Failed to save the card art choice:', error);
        }
    }

    // The player's own image is never sent anywhere: the server is told they chose nothing there, so everyone else sees
    // the default card back.
    const onOwnImageChosen = async (type: LocalCosmeticType) => {
        setLocalImageInUse(type, true);
        try {
            const { updatedPreferences } = await savePreferencesGeneric(user, {
                cosmetics: {
                    ...user?.preferences.cosmetics,
                    [type]: undefined
                }
            }, updateUserPreferences)
            if (type === LocalCosmeticType.Cardback) {
                setSelectedCardback('Default');
            } else {
                setSelectedBackground('Default');
            }
            sendBrowserChoice(updatedPreferences.cosmetics);
        } catch (error) {
            console.error('Failed to save the choice of an uploaded image:', error);
        }
    }

    /* const onPlaymatClick = async (id: string) => {
        try {
            const updatedCosmetics = {
                ...user?.preferences.cosmetics,
                playmat: id,
            };
            if (id !== 'none' && disablePlaymats) {
                updatedCosmetics.disablePlaymats = false;
                setDisablePlaymats(false);
            }
            await savePreferencesGeneric(user, {
                cosmetics: updatedCosmetics
            }, updateUserPreferences)
            setSelectedPlaymat(id);
        } catch (error) {
            console.error('Failed to save playmat preferences:', error);
        }
    }*/

    /* const onDisablePlaymatsChange = async (checked: boolean) => {
        try {
            const updatedCosmetics = {
                ...user?.preferences.cosmetics,
                disablePlaymats: checked,
            };
            if (checked && selectedPlaymat !== 'none') {
                updatedCosmetics.playmat = 'none';
                setSelectedPlaymat('none');
            }
            await savePreferencesGeneric(user, {
                cosmetics: updatedCosmetics
            }, updateUserPreferences)
            setDisablePlaymats(checked);
        } catch (error) {
            console.error('Failed to save disable playmats preference:', error);
        }
    }*/

    const handleAccordionChange = (panel: string) => (event: React.SyntheticEvent, isExpanded: boolean) => {
        setExpandedAccordion(isExpanded ? panel : '');
    };

    const filterSelectableCosmetics = (cosmeticsList: ICosmeticEntity[]): ICosmeticEntity[] => {
        if (isContributor) {
            return cosmeticsList;
        }
        return cosmeticsList.filter(cosmetic => cosmetic.title !== 'Karabast Developer');
    };

    // Utility function to sort cosmetics by title, ignoring articles
    const sortCosmeticsByTitle = (cosmetics: ICosmeticEntity[]) => {
        return [...cosmetics].sort((a, b) => {
            // Always put "Default" first
            if (a.title === 'Default') return -1;
            if (b.title === 'Default') return 1;

            // Remove articles 'The', 'A', 'An' from the beginning of titles for sorting
            const cleanTitle = (title: string) => {
                return title.replace(/^(The|A|An)\s+/i, '').toLowerCase();
            };

            const titleA = cleanTitle(a.title);
            const titleB = cleanTitle(b.title);

            return titleA.localeCompare(titleB);
        });
    };
    // Create playmats list with 'None' option
    /* const getPlaymatOptions = () => {
        const noneOption: ICosmeticEntity = {
            id: 'none',
            title: 'None',
            type: RegisteredCosmeticType.Playmat,
            path: '' // Empty path for none option
        };

        return [noneOption, ...sortCosmeticsByTitle(cosmetics.playmats)];
    };*/

    const styles = {
        typographyContainer: {
            mb: '0.5rem',
        },
        contentContainer: {
            display: 'flex',
            flexDirection: 'column',
            height: 'calc(90vh - 240px)',
            overflowY: 'auto',
        },
        functionContainer: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(10.5rem, 1fr))',
            rowGap: '14px',
            columnGap: '10px',
        },
        accordionContainer: {
            mb: '1rem',
            width: '98%',
        },
        accordionStyle: {
            backgroundColor: 'rgba(59, 66, 82, 0.07)',
            border: '1px solid #4C566A',
            borderRadius: '8px',
            '&:before': {
                display: 'none',
            },
            '&.Mui-expanded': {
                margin: '0 0 16px 0',
            },
        },
        accordionSummaryStyle: {
            backgroundColor: 'rgba(67, 76, 94, 0.07)',
            borderRadius: '8px 8px 0 0',
            '&.Mui-expanded': {
                borderRadius: '8px 8px 0 0',
            },
        },
        accordionDetailsStyle: {
            backgroundColor: 'rgba(46, 52, 64, 0..07)',
            padding: '16px',
        },
        sectionTitle: {
            color: '#ECEFF4',
            fontSize: '1.1rem',
            fontWeight: 600,
        },
        ownImageNote: {
            color: '#8892b0',
            fontSize: '0.9rem',
            mb: '0.75rem',
        },
        cardArtOption: {
            alignItems: 'flex-start',
            mb: '0.5rem',
        },
        cardArtRadio: {
            color: '#ECEFF4',
            pt: '0.2rem',
            '&.Mui-checked': {
                color: '#00D4FF',
            },
        },
        cardArtLabel: {
            color: '#ECEFF4',
            fontWeight: 600,
        },
        cardArtDescription: {
            color: '#8892b0',
            fontSize: '0.9rem',
        },
    }

    return (
        <Box sx={styles.contentContainer} data-testid="cosmetics-tab">
            <Box sx={styles.accordionContainer}>
                <Accordion
                    sx={styles.accordionStyle}
                    expanded={expandedAccordion === 'cardbacks'}
                    onChange={handleAccordionChange('cardbacks')}
                >
                    <AccordionSummary
                        expandIcon={<ExpandMoreIcon sx={{ color: '#ECEFF4' }} />}
                        sx={styles.accordionSummaryStyle}
                    >
                        <Typography sx={styles.sectionTitle}>
                            Card Sleeves
                        </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{
                        ...styles.accordionDetailsStyle,
                        maxHeight: '50vh',
                        overflowY: 'auto',
                        '::-webkit-scrollbar': {
                            width: '6px',
                        },
                        '::-webkit-scrollbar-thumb': {
                            backgroundColor: '#D3D3D3B3',
                            borderRadius: '3px',
                        },
                        '::-webkit-scrollbar-track': {
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            borderRadius: '3px',
                        },
                    }}>
                        {!isSelfHosted() && (
                            <Typography>Submit a card sleeve request for your team on our <Link href='https://discord.com/channels/1220057752961814568/1444390668331126874' sx={{ color: '#00D4FF', pb: 1 }}>Discord Server</Link>.</Typography>
                        )}
                        {ownImagesAllowed && (
                            <Typography sx={styles.ownImageNote}>
                                Everyone at the table sees the sleeve you choose here. An image of your own stays in this
                                browser and only you see it: the others see the Default.
                            </Typography>
                        )}
                        <Grid sx={styles.functionContainer}>
                            {
                                cosmetics.cardbacks.length > 0 && sortCosmeticsByTitle(filterSelectableCosmetics(cosmetics.cardbacks)).map((cardback) => (
                                    <CosmeticItem
                                        key={cardback.id}
                                        id={cardback.id}
                                        path={cardback.path}
                                        onClick={() => onCardbackClick(cardback.id)}
                                        title={cardback.title}
                                        selected={!usesOwnCardback && (selectedCardback === 'Default' ? cardback.title === 'Default' : selectedCardback === cardback.id)}
                                    />
                                ))
                            }
                            {ownImagesAllowed && (
                                <OwnImageItem
                                    type={LocalCosmeticType.Cardback}
                                    selected={usesOwnCardback}
                                    onChosen={() => onOwnImageChosen(LocalCosmeticType.Cardback)}
                                />
                            )}
                        </Grid>
                    </AccordionDetails>
                </Accordion>
            </Box>
            <Box sx={styles.accordionContainer}>
                <Accordion
                    sx={styles.accordionStyle}
                    expanded={expandedAccordion === 'backgrounds'}
                    onChange={handleAccordionChange('backgrounds')}
                >
                    <AccordionSummary
                        expandIcon={<ExpandMoreIcon sx={{ color: '#ECEFF4' }} />}
                        sx={styles.accordionSummaryStyle}
                    >
                        <Typography sx={styles.sectionTitle}>
                            Game Backgrounds
                        </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{
                        ...styles.accordionDetailsStyle,
                        maxHeight: '50vh',
                        overflowY: 'auto',
                        '::-webkit-scrollbar': {
                            width: '6px',
                        },
                        '::-webkit-scrollbar-thumb': {
                            backgroundColor: '#D3D3D3B3',
                            borderRadius: '3px',
                        },
                        '::-webkit-scrollbar-track': {
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            borderRadius: '3px',
                        },
                    }}>
                        {ownImagesAllowed && (
                            <Typography sx={styles.ownImageNote}>
                                Your background is behind your own view of the table. An image of your own stays in this
                                browser.
                            </Typography>
                        )}
                        <Grid sx={styles.functionContainer}>
                            {
                                cosmetics.backgrounds.length > 0 && sortCosmeticsByTitle(filterSelectableCosmetics(cosmetics.backgrounds)).map((background) => (
                                    <CosmeticItem
                                        key={background.id}
                                        id={background.id}
                                        path={background.path}
                                        onClick={() => onBackgroundClick(background.id)}
                                        title={background.title}
                                        selected={!usesOwnBackground && (selectedBackground === 'Default' ? background.title === 'Default' : selectedBackground === background.id)}
                                    />
                                ))
                            }
                            {ownImagesAllowed && (
                                <OwnImageItem
                                    type={LocalCosmeticType.Background}
                                    selected={usesOwnBackground}
                                    onChosen={() => onOwnImageChosen(LocalCosmeticType.Background)}
                                />
                            )}
                        </Grid>
                    </AccordionDetails>
                </Accordion>
            </Box>
            {choosesInBrowser && (
                <Box sx={styles.accordionContainer}>
                    <Accordion
                        sx={styles.accordionStyle}
                        expanded={expandedAccordion === 'cardArt'}
                        onChange={handleAccordionChange('cardArt')}
                    >
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon sx={{ color: '#ECEFF4' }} />}
                            sx={styles.accordionSummaryStyle}
                        >
                            <Typography sx={styles.sectionTitle}>
                                Card Art
                            </Typography>
                        </AccordionSummary>
                        <AccordionDetails sx={styles.accordionDetailsStyle}>
                            <Typography sx={styles.ownImageNote}>
                                Everyone at the table sees your cards in the art you choose here. A change is for your next
                                game. The alternate arts are in English only.
                            </Typography>
                            <RadioGroup
                                aria-label="Card art"
                                value={selectedCardArt ?? NoCardArtChoice}
                                onChange={(event) => onCardArtChange(Object.values(CardArtChoice).find((choice) => choice === event.target.value))}
                            >
                                {cardArtOptions.map(({ choice, label, description }) => (
                                    <FormControlLabel
                                        key={choice}
                                        value={choice}
                                        control={<Radio sx={styles.cardArtRadio} />}
                                        sx={styles.cardArtOption}
                                        label={
                                            <Box>
                                                <Typography sx={styles.cardArtLabel}>{label}</Typography>
                                                <Typography sx={styles.cardArtDescription}>{description}</Typography>
                                            </Box>
                                        }
                                    />
                                ))}
                            </RadioGroup>
                        </AccordionDetails>
                    </Accordion>
                </Box>
            )}
            {/* <Box sx={styles.accordionContainer}>
                <Accordion
                    sx={styles.accordionStyle}
                    expanded={expandedAccordion === 'playmats'}
                    onChange={handleAccordionChange('playmats')}
                >
                    <AccordionSummary
                        expandIcon={<ExpandMoreIcon sx={{ color: '#ECEFF4' }} />}
                        sx={styles.accordionSummaryStyle}
                    >
                        <Typography sx={styles.sectionTitle}>
                            Playmats
                        </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{
                        ...styles.accordionDetailsStyle,
                        maxHeight: '50vh',
                        overflowY: 'auto',
                        '::-webkit-scrollbar': {
                            width: '6px',
                        },
                        '::-webkit-scrollbar-thumb': {
                            backgroundColor: '#D3D3D3B3',
                            borderRadius: '3px',
                        },
                        '::-webkit-scrollbar-track': {
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            borderRadius: '3px',
                        },
                    }}>
                        <Grid sx={styles.functionContainer}>
                            {
                                getPlaymatOptions().map((playmat) => (
                                    <CosmeticItem
                                        key={playmat.id}
                                        id={playmat.id}
                                        path={playmat.path}
                                        onClick={() => onPlaymatClick(playmat.id)}
                                        title={playmat.title}
                                        selected={selectedPlaymat === playmat.id}
                                        isNoneOption={playmat.id === 'none'}
                                    />
                                ))
                            }
                        </Grid>
                    </AccordionDetails>
                </Accordion>
            </Box>*/}
            {/* <Box sx={{
                ...styles.accordionContainer,
                backgroundColor: 'rgba(59, 66, 82, 0.07)',
                border: '1px solid #4C566A',
                borderRadius: '8px',
                padding: '16px',
            }}>
                <FormControlLabel
                    control={
                        <Checkbox
                            checked={disablePlaymats}
                            onChange={(e) => onDisablePlaymatsChange(e.target.checked)}
                            sx={{
                                color: '#ECEFF4',
                                '&.Mui-checked': {
                                    color: '#5E81AC',
                                },
                            }}
                        />
                    }
                    label={
                        <Typography sx={{
                            color: '#ECEFF4',
                            fontSize: '1rem',
                            fontWeight: 500,
                        }}>
                            Disable Playmats
                        </Typography>
                    }
                />
            </Box>*/}
        </Box>
    );
}
export default CosmeticsTab;
