/**
 * CSS variables a board can set to size the numbers and labels drawn on cards to the cards themselves. Without them a
 * card's badges are sized to the window, which suits the 1v1 board, whose cards grow with the window. The Twin Suns table
 * draws many smaller cards, so it sets these on each card's wrapper in container query units (cqw of the wrapper).
 */
export enum CardScaleVariable {
    // a unit's power and HP, and its damage
    Stat = '--card-stat-size',
    // tokens and status icons beside a unit (shields, experience, ...)
    Badge = '--card-badge-size',
    // names on the strips under a card (upgrades, clones, captured cards)
    Label = '--card-label-size',
    // the length the damage counter on a base is measured in, where it would otherwise use rem
    CounterUnit = '--card-counter-unit',
}

/** A CSS value: the variable when a board sets it, otherwise `fallback`, the size the card had before */
export const cardScaled = (variable: CardScaleVariable, fallback: string) => `var(${variable}, ${fallback})`;

/** `multiple` of the damage counter's unit: `multiple` rem unless a board sets the unit */
export const counterUnits = (multiple: number) => `calc(${cardScaled(CardScaleVariable.CounterUnit, '1rem')} * ${multiple})`;
