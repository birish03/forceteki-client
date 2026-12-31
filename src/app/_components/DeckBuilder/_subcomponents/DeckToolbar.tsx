import React, { useState } from 'react';
import { Box, Dialog, Divider, ListItemText, Menu, MenuItem } from '@mui/material';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import HomeIcon from '@mui/icons-material/Home';
import RedoIcon from '@mui/icons-material/Redo';
import StyleIcon from '@mui/icons-material/Style';
import UndoIcon from '@mui/icons-material/Undo';
import AutoAwesomeMotionIcon from '@mui/icons-material/AutoAwesomeMotion';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import Link from 'next/link';
import type { ICardLibrary } from '@/app/_utils/deckBuilder/cardLibrary';
import { type IDeckDraft, mainDeckCards, TidyBy } from '@/app/_utils/deckBuilder/deckDraft';
import { Palette, smallButton } from '../deckBuilderStyles';

interface IDeckToolbarProps {
    library: ICardLibrary;
    draft: IDeckDraft;
    canUndo: boolean;
    canRedo: boolean;
    canPlay: boolean;
    zoom: number;
    onZoom: (zoom: number) => void;
    onUndo: () => void;
    onRedo: () => void;
    onTidy: (by: TidyBy) => void;
    onRename: (name: string) => void;
    onNew: () => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onOpen: (draft: IDeckDraft) => void;

    /** Every saved deck, read when the menu opens */
    getDrafts: () => IDeckDraft[];

    /** Null when it worked, else what went wrong */
    onImport: (input: string) => Promise<string | null>;
    onCopy: () => void;
    onPlay: () => void;

    /** Gives the table the whole page, or shares it again */
    sizeButton: React.ReactNode;
}

const tidyNames: [TidyBy, string][] = [
    [TidyBy.Straighten, 'Line up my piles'],
    [TidyBy.Cost, 'Sort by cost'],
    [TidyBy.Aspect, 'Sort by aspect'],
    [TidyBy.Type, 'Sort by type'],
    [TidyBy.Highlighted, 'Highlighted in one pile'],
];

export const ZoomRange = { min: 0.6, max: 1.8 };

const dialogPaper = {
    sx: {
        width: 'min(460px, calc(100vw - 32px))', margin: 0, padding: '20px', borderRadius: '14px', background: Palette.bar, backgroundImage: 'none', color: Palette.ink, border: `1px solid ${Palette.line}`,
        '& h2': { margin: '0 0 6px', fontSize: '20px', fontWeight: 600 },
        '& p': { margin: '0 0 12px', color: Palette.muted, fontSize: '15px', lineHeight: 1.4 },
        '& .error': { color: Palette.cut },
        '& input, & textarea': { width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: '8px', border: `1px solid ${Palette.line}`, background: 'rgba(0, 0, 0, 0.35)', color: Palette.ink, font: 'inherit', fontSize: '16px', resize: 'vertical' },
        '& .buttons': { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' },
        '& button': { ...smallButton, height: '42px', padding: '0 16px' },
        '& button.main': { background: Palette.accent, color: '#00131c' },
    },
};

/** The deck's name and the other decks, and what can be done with the whole table */
const DeckToolbar: React.FC<IDeckToolbarProps> = ({
    library, draft, canUndo, canRedo, canPlay, zoom, onZoom, onUndo, onRedo, onTidy, onRename, onNew, onDuplicate, onDelete, onOpen, getDrafts, onImport, onCopy, onPlay, sizeButton,
}) => {
    const [deckMenu, setDeckMenu] = useState<{ anchor: HTMLElement; drafts: IDeckDraft[] } | null>(null);
    const [tidyMenu, setTidyMenu] = useState<HTMLElement | null>(null);
    const [dialog, setDialog] = useState<'rename' | 'import' | 'delete' | null>(null);
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isImporting, setIsImporting] = useState(false);

    const openDialog = (next: 'rename' | 'import' | 'delete', value = '') => {
        setDeckMenu(null);
        setText(value);
        setError(null);
        setDialog(next);
    };
    const fromMenu = (action: () => void) => () => {
        setDeckMenu(null);
        action();
    };
    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (dialog === 'rename') {
            onRename(text.trim() || draft.name);
        } else if (dialog === 'delete') {
            onDelete();
        } else {
            setIsImporting(true);
            const problem = await onImport(text);
            setIsImporting(false);
            if (problem) {
                setError(problem);
                return;
            }
        }
        setDialog(null);
    };

    // ----------------Styles----------------//
    const styles = {
        bar: {
            flex: 'none',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 12px',
            background: Palette.bar,
            '& button, & a': { ...smallButton, textDecoration: 'none' },
            '& .deckName': { flex: '0 1 auto', maxWidth: '230px', fontSize: '17px', justifyContent: 'flex-start', '& span': { overflow: 'hidden', textOverflow: 'ellipsis' } },
            '& .play': { background: Palette.accent, color: '#00131c', '@media (hover: hover)': { '&:hover:not(:disabled)': { background: '#5bd4ff' } } },
            '& label': { display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto', color: Palette.muted, '& svg': { fontSize: '20px' } },
            '& input[type=range]': { width: '76px', height: '32px', accentColor: Palette.accent },
        },
        menuPaper: { sx: { minWidth: '250px', maxHeight: '70vh', background: '#1a2430', backgroundImage: 'none', color: Palette.ink, border: `1px solid ${Palette.line}` } },
    };

    return (
        <Box sx={styles.bar}>
            <Link href="/" aria-label="Home" title="Home"><HomeIcon /></Link>
            <button type="button" className="deckName" aria-haspopup="menu" onClick={(event) => setDeckMenu({ anchor: event.currentTarget, drafts: getDrafts() })}>
                <span>{draft.name}</span> <ArrowDropDownIcon />
            </button>
            <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={onUndo}><UndoIcon /></button>
            <button type="button" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={!canRedo} onClick={onRedo}><RedoIcon /></button>
            <button type="button" aria-haspopup="menu" disabled={draft.piles.length === 0} onClick={(event) => setTidyMenu(event.currentTarget)}><AutoAwesomeMotionIcon /> Tidy</button>
            <label title="Card size">
                <StyleIcon />
                <input type="range" aria-label="Card size" min={ZoomRange.min} max={ZoomRange.max} step={0.05} value={zoom} onChange={(event) => onZoom(Number(event.target.value))} />
            </label>
            <button type="button" className="play" disabled={!canPlay} title={canPlay ? 'Start a game with this deck' : 'The deck isn\'t complete yet'} onClick={onPlay}><PlayArrowIcon /> Play</button>
            {sizeButton}

            <Menu anchorEl={tidyMenu} open={tidyMenu !== null} onClose={() => setTidyMenu(null)} slotProps={{ paper: styles.menuPaper }}>
                {tidyNames.map(([by, name]) => (
                    <MenuItem
                        key={by}
                        onClick={() => {
                            setTidyMenu(null);
                            onTidy(by);
                        }}
                    >
                        {name}
                    </MenuItem>
                ))}
            </Menu>

            <Menu anchorEl={deckMenu?.anchor} open={deckMenu !== null} onClose={() => setDeckMenu(null)} slotProps={{ paper: styles.menuPaper }}>
                <MenuItem onClick={() => openDialog('rename', draft.name)}>Rename</MenuItem>
                <MenuItem onClick={fromMenu(onCopy)}>Copy decklist</MenuItem>
                <MenuItem onClick={fromMenu(onDuplicate)}>Duplicate</MenuItem>
                <MenuItem onClick={() => openDialog('delete')}>Delete</MenuItem>
                <Divider />
                <MenuItem onClick={fromMenu(onNew)}>New deck</MenuItem>
                <MenuItem onClick={() => openDialog('import')}>Import a decklist</MenuItem>
                {deckMenu && deckMenu.drafts.some((other) => other.id !== draft.id) && <Divider />}
                {deckMenu?.drafts.filter((other) => other.id !== draft.id).map((other) => (
                    <MenuItem key={other.id} onClick={fromMenu(() => onOpen(other))}>
                        <ListItemText primary={other.name} secondary={`${mainDeckCards(other, library).length} cards`} />
                    </MenuItem>
                ))}
            </Menu>

            <Dialog open={dialog !== null} onClose={() => setDialog(null)} slotProps={{ paper: dialogPaper }}>
                <form onSubmit={submit}>
                    {dialog === 'rename' && (
                        <>
                            <h2>Rename deck</h2>
                            <input autoFocus aria-label="Deck name" value={text} maxLength={60} onChange={(event) => setText(event.target.value)} />
                        </>
                    )}
                    {dialog === 'delete' && (
                        <>
                            <h2>Delete “{draft.name}”?</h2>
                            <p>Its cards, piles and cuts are removed from this browser. This can&apos;t be undone.</p>
                        </>
                    )}
                    {dialog === 'import' && (
                        <>
                            <h2>Import a decklist</h2>
                            <p>Paste a deck link, such as one from SWUDB, or the decklist&apos;s JSON. It opens as a new deck, sorted by cost.</p>
                            <textarea autoFocus rows={5} aria-label="Deck link or JSON" value={text} onChange={(event) => setText(event.target.value)} />
                        </>
                    )}
                    {error && <p className="error" role="alert">{error}</p>}
                    <div className="buttons">
                        <button type="button" onClick={() => setDialog(null)}>Cancel</button>
                        <button type="submit" className="main" disabled={isImporting || (dialog === 'import' && !text.trim())}>
                            {dialog === 'rename' ? 'Rename' : dialog === 'delete' ? 'Delete' : isImporting ? 'Importing…' : 'Import'}
                        </button>
                    </div>
                </form>
            </Dialog>
        </Box>
    );
};

export default DeckToolbar;
