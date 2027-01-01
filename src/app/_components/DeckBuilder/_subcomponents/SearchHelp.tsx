import React from 'react';
import { Box, Dialog } from '@mui/material';
import { dialogStyles, Palette } from '../deckBuilderStyles';

interface ISearchHelpProps {
    isOpen: boolean;
    onClose: () => void;

    /** Puts an example in the search box */
    onTry: (search: string) => void;
}

/** What `parseCardQuery` reads, as examples to try */
const sections: { title: string; rows: { examples: string[]; text: string }[] }[] = [
    {
        title: 'Putting a search together',
        rows: [
            { examples: ['ambush trooper'], text: 'Plain words can be anywhere on the card.' },
            { examples: ['"when defeated"'], text: 'Quotes keep words together.' },
            { examples: ['c:r cost<=3'], text: 'Parts beside each other must all match.' },
            { examples: ['kw:hidden or kw:ambush', '(c:b or c:g) t:event'], text: 'Either one will do. Parentheses group parts.' },
        ],
    },
    {
        title: 'What you can ask for',
        rows: [
            { examples: ['c:red', 'c:rk', 'c=r', 'c!=k'], text: 'Aspects, by name, color or letter: b, g, r, y, w for Heroism and k for Villainy. With = the card has nothing else, and bb asks for two of them.' },
            { examples: ['c<=rk'], text: 'Cards that need no other aspects, so they fit a deck of these.' },
            { examples: ['cost<=2', 'power>=6', 'hp>power'], text: 'Numbers, with =, !=, <, <=, > and >=. They can be compared with each other.' },
            { examples: ['powerbonus>=3', 'hponly=1'], text: 'Only what an upgrade or Pilot adds, or only what a unit has.' },
            { examples: ['t:event', 'l:space', 'tr:trooper'], text: 'Type, arena and trait.' },
            { examples: ['kw:sentinel', 'kw=sentinel'], text: 'Cards that have a keyword or can gain it, or only those that always have it.' },
            { examples: ['a:"draw a card"'], text: 'The card\'s abilities, without the reminders in parentheses.' },
            { examples: ['name:vader', 'title:jedi'], text: 'The name, or the line below it.' },
            { examples: ['set:jtl rarity:l', 'set:sor cn:95'], text: 'Set, rarity and card number.' },
            { examples: ['is:unique', 'is:double', 'is:vanilla', 'isnot:unit'], text: 'Unique cards, two of the same aspect, and no abilities. Types and rarities work here too.' },
            { examples: ['legal:premier'], text: 'Cards you can also play in premier or eternal. legal:released leaves out previews.' },
            { examples: ['v:showcase'], text: 'Cards with this alternate art: hyperspace, showcase, prestige or organizedplay.' },
        ],
    },
];

/** How to search for more than words, with examples that can be clicked */
const SearchHelp: React.FC<ISearchHelpProps> = ({ isOpen, onClose, onTry }) => {
    // ----------------Styles----------------//
    const styles = {
        paper: {
            ...dialogStyles,
            width: 'min(680px, calc(100vw - 32px))',
            maxWidth: 'none',
            maxHeight: 'calc(100dvh - 32px)',
            '& h3': { margin: '18px 0 4px', fontSize: '15px', fontWeight: 600, color: Palette.ink },
            '& a': { color: Palette.accent },
        },
        row: {
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '230px 1fr' },
            gap: '4px 14px',
            alignItems: 'center',
            padding: '7px 0',
            borderBottom: `1px solid ${Palette.line}`,
            fontSize: '14px',
            lineHeight: 1.35,
            '& .examples': { display: 'flex', flexWrap: 'wrap', gap: '4px' },
            '& .examples button': { height: '30px', padding: '0 9px', fontFamily: 'ui-monospace, Consolas, monospace', fontSize: '13px', fontWeight: 500 },
        },
    };

    return (
        <Dialog open={isOpen} onClose={onClose} slotProps={{ paper: { sx: styles.paper, 'aria-label': 'How to search' } }}>
            <h2>How to search</h2>
            <p>
                This works like the search on <a href="https://swudb.com/syntax" target="_blank" rel="noreferrer">SWUDB</a>, so what you know from there works here.
                Pick an example to try it.
            </p>
            {sections.map(({ title, rows }) => (
                <section key={title}>
                    <h3>{title}</h3>
                    {rows.map(({ examples, text }) => (
                        <Box key={text} sx={styles.row}>
                            <span className="examples">
                                {examples.map((example) => <button key={example} type="button" onClick={() => onTry(example)}>{example}</button>)}
                            </span>
                            <span>{text}</span>
                        </Box>
                    ))}
                </section>
            ))}
            <p style={{ margin: '14px 0 0' }}>Artists, languages, foils, stamps, the Trilogy format and the cards you own only work on SWUDB.</p>
            <div className="buttons"><button type="button" className="main" onClick={onClose}>Done</button></div>
        </Dialog>
    );
};

export default SearchHelp;
