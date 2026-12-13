/**
 * Clarity at the Twin Suns table: the kill switch and the timings. `NEXT_PUBLIC_TWIN_SUNS_CLARITY=off` turns every
 * clarity feature off on a server (the board draws as it did before them); otherwise each is switched on its own: the
 * slow mode's by the lobby's host, the arrows by each player in their accessibility settings.
 */
export const clarityEnabled = process.env.NEXT_PUBLIC_TWIN_SUNS_CLARITY !== 'off';

/** How long a damage number or "Defeated" floats over its card */
export const POP_MS = 1600;

/** How long a defeated unit takes to fade out, once its defeat is shown */
export const DEFEAT_FADE_MS = 650;

/** How long a bot's picks stay lit once the action they were made in is over */
export const PAST_PICKS_MS = 3000;

/** How long an action's arrows stay at full strength before they dim */
export const ARROWS_DIM_AFTER_MS = 4000;

/** The step between what resolved together, with in order on, when the server does not say */
export const DEFAULT_IN_ORDER_STEP_MS = 600;

/** Each seat's colour, by its place in the turn order: everyone at the table sees a player in the same colour */
const SEAT_COLORS = ['#4cb4ff', '#ff8a5c', '#c9a0ff', '#5fd394'];

/** The colour a player's picks, marks and arrows are drawn in */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const clarityColorOf = (gameState: any, playerId: string | null | undefined): string => {
    if (!playerId) {
        return '#ffffff';
    }
    const seatOrder: string[] = gameState?.seatOrder ?? Object.keys(gameState?.players ?? {});
    const index = seatOrder.indexOf(playerId);
    return index >= 0 ? SEAT_COLORS[index % SEAT_COLORS.length] : '#ffffff';
};
