/* eslint-disable @typescript-eslint/no-explicit-any */
import { ICardData } from '@/app/_components/_sharedcomponents/Cards/CardTypes';
import { actingPlayerOf, ArenaName, boardCardsOf, changedCards, IBoardCard } from './clarityBoard';
import {
    ARROWS_DIM_AFTER_MS,
    clarityColorOf,
    DEFAULT_IN_ORDER_STEP_MS,
    DEFEAT_FADE_MS,
    PAST_PICKS_MS,
    POP_MS,
} from './clarityConfig';
import {
    AnimationKind,
    AnimationRecord,
    BotPickRole,
    DamageType,
    IClarityState,
    IDamageRecord,
    IDefeatRecord,
    ISlowModeClientSettings,
} from './clarityTypes';

export enum PopKind {
    Damage = 'damage',
    Defeat = 'defeat',
}

/** A number or word that floats up from a card for a moment */
export interface IClarityPop {
    id: number;
    text: string;
    kind: PopKind;
}

/** A card a bot picked, lit in its colour */
export interface IClarityPick {
    role: BotPickRole;
    color: string;
}

/** A defeated unit, still drawn where it was until its defeat is shown (with in order on), then fading out */
export interface IClarityGhost {
    card: ICardData;
    playerId: string;
    arena: ArenaName;
    index: number;
    fading: boolean;
}

export enum ArrowKind {
    Attack = 'attack',
    Ability = 'ability',
}

/** An arrow from a card to another: an attack, or (dashed) an ability's damage */
export interface IClarityArrow {
    id: number;
    from: string;
    to: string;
    color: string;
    kind: ArrowKind;

    /** An action's arrows dim after a while, and go when the next action changes something */
    dim: boolean;
}

/** What the board draws over its cards, at one moment */
export interface IClaritySnapshot {

    /** The cards the bots picked in the action under way (or just over), by uuid */
    picks: ReadonlyMap<string, IClarityPick>;

    /** The cards the latest action changed, by uuid, with the colour of the player who took it */
    marks: ReadonlyMap<string, string>;
    pops: ReadonlyMap<string, readonly IClarityPop[]>;

    /** Damage already dealt that is not shown yet (in order), by the uuid of the card dealt it */
    pendingDamage: ReadonlyMap<string, number>;

    /** The damage each defeated unit drawn as a ghost had when it was defeated, by uuid */
    ghostDamage: ReadonlyMap<string, number>;
    ghosts: readonly IClarityGhost[];
    arrows: readonly IClarityArrow[];
}

export const emptyClaritySnapshot: IClaritySnapshot = {
    picks: new Map(),
    marks: new Map(),
    pops: new Map(),
    pendingDamage: new Map(),
    ghostDamage: new Map(),
    ghosts: [],
    arrows: [],
};

type DamageOrDefeat = IDamageRecord | IDefeatRecord;

/** The records that resolved together, in the order they resolved: each is a step of what one click did */
export const stepsOf = (records: readonly AnimationRecord[]): DamageOrDefeat[][] => {
    const steps: DamageOrDefeat[][] = [];
    let batch: number | null = null;
    for (const record of records) {
        if (record.kind !== AnimationKind.Damage && record.kind !== AnimationKind.Defeat) {
            continue;
        }
        if (record.batch !== batch || steps.length === 0) {
            steps.push([]);
            batch = record.batch;
        }
        steps[steps.length - 1].push(record);
    }
    return steps;
};

/**
 * Clarity at the Twin Suns table: reads each game state the socket receives (with its animation records) and keeps what
 * the board draws over its cards: the bots' picks, the marks on what the latest action changed, the damage numbers,
 * the damage still to be shown one step at a time, the defeated units still to fade out, and the arrows. Each state is
 * read once, in order (see `gameStateFeed`), so no record is missed when two states arrive together.
 */
export class ClarityStore {
    private snapshot: IClaritySnapshot = emptyClaritySnapshot;
    private readonly listeners = new Set<() => void>();
    private readonly timers = new Set<ReturnType<typeof setTimeout>>();
    private nextId = 1;
    private arrowsEnabled = false;

    private previous: any = null;
    private previousBoard = new Map<string, IBoardCard>();
    private slowMode: ISlowModeClientSettings | null = null;

    /** The action the marks and arrows are of: the latest that changed something */
    private marksAction: number | null = null;
    private marks = new Map<string, string>();
    private arrows: IClarityArrow[] = [];

    private picks = new Map<string, IClarityPick>();
    private pastPicksAction: number | null = null;
    private pastPicksExpired = false;

    /** The action whose picks are shown, if any are */
    private shownPicksAction: number | null = null;

    private queue: DamageOrDefeat[][] = [];
    private stepTimer: ReturnType<typeof setTimeout> | null = null;
    private pending = new Map<string, number>();
    private ghosts: IClarityGhost[] = [];
    private ghostDamage = new Map<string, number>();
    private pops = new Map<string, IClarityPop[]>();

    public readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    };

    public readonly getSnapshot = (): IClaritySnapshot => this.snapshot;

    /** The player's own choice: arrows for attacks and abilities' damage */
    public setArrowsEnabled(enabled: boolean): void {
        if (this.arrowsEnabled === enabled) {
            return;
        }
        this.arrowsEnabled = enabled;
        if (!enabled) {
            this.arrows = [];
            this.emit();
        }
    }

    /** Reads the next game state the socket received */
    public receive(state: any): void {
        if (!state?.players) {
            return;
        }
        const clarity: IClarityState | undefined = state.clarity;
        this.slowMode = clarity?.slowMode ?? null;
        const board = boardCardsOf(state);

        // another game, an undo, or records the server no longer had: nothing on the board so far can be trusted
        if (this.previous && (state.id !== this.previous.id || state.animationEpoch !== this.previous.animationEpoch || state.animationsTruncated)) {
            this.startAfresh();
        }

        // the first state read (on joining, after a reconnect, or after starting afresh) is where the board starts: its
        // records are of what happened before it, so they show nothing
        const previous = this.previous;
        const records: AnimationRecord[] = previous && Array.isArray(state.newAnimations) ? state.newAnimations : [];

        // what a state changed belongs to the action under way before it: the click that ends an action leads to the next
        const actionNumber = previous?.clarity?.actionNumber ?? clarity?.actionNumber ?? null;
        const actor = (previous ? actingPlayerOf(previous) : null) ?? actingPlayerOf(state);
        const changed = this.previous ? changedCards(this.previousBoard, board) : [];
        const arrows = this.arrowsEnabled ? this.arrowsFrom(records, board, state) : [];
        if (changed.length > 0 || arrows.length > 0) {
            if (actionNumber !== this.marksAction) {
                this.marks = new Map();
                this.arrows = [];
                this.marksAction = actionNumber;
            }
            if (this.slowMode?.numbers) {
                const color = clarityColorOf(state, actor);
                changed.forEach((uuid) => this.marks.set(uuid, color));
            }
            this.addArrows(arrows);
        }
        if (!this.slowMode?.numbers) {
            this.marks = new Map();
        }

        const steps = stepsOf(records);
        if (steps.length > 0 && this.slowMode && (this.slowMode.numbers || this.slowMode.inOrder)) {
            this.enqueue(steps, records, board);
        } else if (!this.slowMode?.inOrder) {
            this.flushQueue();
        }

        this.updatePicks(clarity, state);
        this.previous = state;
        this.previousBoard = board;
        this.emit();
    }

    /** Stops every timer: nothing changes afterwards until the next state */
    public dispose(): void {
        this.timers.forEach((timer) => clearTimeout(timer));
        this.timers.clear();
        this.stepTimer = null;
        this.queue = [];
        this.pending = new Map();
        this.ghosts = [];
        this.pops = new Map();
    }

    private startAfresh(): void {
        this.dispose();
        this.ghostDamage = new Map();
        this.marks = new Map();
        this.arrows = [];
        this.marksAction = null;
        this.previous = null;
        this.previousBoard = new Map();
    }

    private arrowsFrom(records: AnimationRecord[], board: Map<string, IBoardCard>, state: any): IClarityArrow[] {
        const playerOf = (uuid: string) => board.get(uuid)?.playerId ?? this.previousBoard.get(uuid)?.playerId;
        const arrows: IClarityArrow[] = [];
        const add = (from: string, to: string, kind: ArrowKind) => {
            if (from !== to && !arrows.some((arrow) => arrow.from === from && arrow.to === to && arrow.kind === kind)) {
                arrows.push({ id: this.nextId++, from, to, kind, color: clarityColorOf(state, playerOf(from)), dim: false });
            }
        };
        for (const record of records) {
            if (record.kind === AnimationKind.Attack) {
                record.targetIds.forEach((target) => add(record.attackerId, target, ArrowKind.Attack));
            } else if (record.kind === AnimationKind.Damage && record.damageType === DamageType.Ability && record.sourceCardIds.length > 0) {
                add(record.sourceCardIds[0], record.cardId, ArrowKind.Ability);
            }
        }
        return arrows;
    }

    private addArrows(arrows: IClarityArrow[]): void {
        if (arrows.length === 0) {
            return;
        }
        this.arrows = [...this.arrows, ...arrows];
        const ids = new Set(arrows.map((arrow) => arrow.id));
        this.schedule(() => {
            this.arrows = this.arrows.map((arrow) => (ids.has(arrow.id) ? { ...arrow, dim: true } : arrow));
        }, ARROWS_DIM_AFTER_MS);
    }

    /**
     * Queues what the state's click did, a step for each batch: until a step is shown its damage is held back and the
     * units it defeats are still drawn. With in order on, the steps show one at a time; otherwise all at once.
     */
    private enqueue(steps: DamageOrDefeat[][], records: AnimationRecord[], board: Map<string, IBoardCard>): void {
        for (const step of steps) {
            for (const record of step) {
                if (record.kind === AnimationKind.Damage) {
                    this.pending.set(record.cardId, (this.pending.get(record.cardId) ?? 0) + record.amount);
                } else {
                    this.addGhost(record.cardId, records, board);
                }
            }
            this.queue.push(step);
        }

        if (!this.slowMode?.inOrder) {
            this.flushQueue();
        } else if (this.stepTimer === null) {
            this.playNextStep();
        }
    }

    /** A unit defeated by the click, drawn where it was until its defeat shows */
    private addGhost(uuid: string, records: AnimationRecord[], board: Map<string, IBoardCard>): void {
        const before = this.previousBoard.get(uuid);
        if (!before?.arena || board.has(uuid) || this.ghosts.some((ghost) => ghost.card.uuid === uuid)) {
            return;
        }
        const damageDealt = records
            .filter((record): record is IDamageRecord => record.kind === AnimationKind.Damage && record.cardId === uuid)
            .reduce((total, record) => total + record.amount, 0);
        this.ghostDamage.set(uuid, Number(before.card.damage ?? 0) + damageDealt);
        this.ghosts.push({
            card: { ...before.card, selectable: false, selected: false, selectionState: 'viewOnly' },
            playerId: before.playerId,
            arena: before.arena,
            index: before.index,
            fading: false,
        });
    }

    private playNextStep = (): void => {
        this.stepTimer = null;
        const step = this.queue.shift();
        if (!step) {
            return;
        }
        this.playStep(step);
        if (this.queue.length > 0) {
            const stepMs = this.slowMode?.inOrderStepMs ?? DEFAULT_IN_ORDER_STEP_MS;
            this.stepTimer = this.schedule(this.playNextStep, stepMs);
        }
        this.emit();
    };

    private flushQueue(): void {
        if (this.stepTimer !== null) {
            clearTimeout(this.stepTimer);
            this.timers.delete(this.stepTimer);
            this.stepTimer = null;
        }
        while (this.queue.length > 0) {
            this.playStep(this.queue.shift()!);
        }
    }

    private playStep(step: DamageOrDefeat[]): void {
        const numbers = !!this.slowMode?.numbers;
        for (const record of step) {
            if (record.kind === AnimationKind.Damage) {
                const left = (this.pending.get(record.cardId) ?? 0) - record.amount;
                if (left > 0) {
                    this.pending.set(record.cardId, left);
                } else {
                    this.pending.delete(record.cardId);
                }
                if (numbers) {
                    this.addPop(record.cardId, `−${record.amount}`, PopKind.Damage);
                }
            } else {
                if (numbers) {
                    this.addPop(record.cardId, 'Defeated', PopKind.Defeat);
                }
                this.fadeGhost(record.cardId);
            }
        }
    }

    /**
     * Fades out a defeated unit once its defeat shows. It keeps its place until its "Defeated" is over (the number floats
     * over its place), and then the units beside it close up.
     */
    private fadeGhost(uuid: string): void {
        if (!this.ghosts.some((ghost) => ghost.card.uuid === uuid)) {
            return;
        }
        this.ghosts = this.ghosts.map((ghost) => (ghost.card.uuid === uuid ? { ...ghost, fading: true } : ghost));
        this.schedule(() => {
            this.ghosts = this.ghosts.filter((ghost) => ghost.card.uuid !== uuid);
            this.ghostDamage.delete(uuid);
        }, this.slowMode?.numbers ? Math.max(DEFEAT_FADE_MS, POP_MS) : DEFEAT_FADE_MS);
    }

    private addPop(uuid: string, text: string, kind: PopKind): void {
        const pop: IClarityPop = { id: this.nextId++, text, kind };
        this.pops = new Map(this.pops).set(uuid, [...(this.pops.get(uuid) ?? []), pop]);
        this.schedule(() => {
            const left = (this.pops.get(uuid) ?? []).filter((other) => other.id !== pop.id);
            this.pops = new Map(this.pops);
            if (left.length > 0) {
                this.pops.set(uuid, left);
            } else {
                this.pops.delete(uuid);
            }
        }, POP_MS);
    }

    /**
     * The bots' picks, while the slow mode shows them: those of the action under way, and those of the action just over
     * for a moment (its last click, the target of its attack, ends it), until the next action changes something.
     */
    private updatePicks(clarity: IClarityState | undefined, state: any): void {
        const botPicks = this.slowMode?.botPicks ? clarity?.botPicks ?? null : null;
        this.picks = new Map();
        this.shownPicksAction = null;
        if (!botPicks || !clarity) {
            return;
        }
        if (botPicks.actionNumber < clarity.actionNumber) {
            const pastAction = botPicks.actionNumber;
            if (this.pastPicksAction !== pastAction) {
                this.pastPicksAction = pastAction;
                this.pastPicksExpired = false;
                // only these picks expire: by then another action's may be shown, or have become past themselves
                this.schedule(() => {
                    if (this.pastPicksAction === pastAction) {
                        this.pastPicksExpired = true;
                        if (this.shownPicksAction === pastAction) {
                            this.picks = new Map();
                        }
                    }
                }, PAST_PICKS_MS);
            }
            const overtaken = this.marksAction !== null && this.marksAction > botPicks.actionNumber;
            if (this.pastPicksExpired || overtaken) {
                return;
            }
        }
        for (const pick of botPicks.picks) {
            this.picks.set(pick.uuid, { role: pick.role, color: clarityColorOf(state, pick.playerId) });
        }
        this.shownPicksAction = botPicks.actionNumber;
    }

    /** Runs `callback` after `ms`, then tells the board */
    private schedule(callback: () => void, ms: number): ReturnType<typeof setTimeout> {
        const timer = setTimeout(() => {
            this.timers.delete(timer);
            callback();
            this.emit();
        }, ms);
        this.timers.add(timer);
        return timer;
    }

    private emit(): void {
        this.snapshot = {
            picks: this.picks,
            marks: new Map(this.marks),
            pops: this.pops,
            pendingDamage: new Map(this.pending),
            ghostDamage: new Map(this.ghostDamage),
            ghosts: this.ghosts,
            arrows: this.arrows,
        };
        this.listeners.forEach((listener) => listener());
    }
}
