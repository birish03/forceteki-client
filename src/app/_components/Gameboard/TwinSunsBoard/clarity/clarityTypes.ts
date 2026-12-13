/**
 * Clarity at the Twin Suns table (roadmap phase 6): what the server tells a Twin Suns game's clients so they can show
 * what happens, and the animation records every game state carries. These mirror forceteki's `server/gamenode/SlowMode.ts`,
 * `server/game/bots/BotMoveWatch.ts` and `server/game/core/animation/AnimationTypes.ts`.
 */

/** A lobby's slow mode, as its lobby state's `settings.slowMode` tells its players */
export interface ISlowModeSettings {
    enabled: boolean;

    /** How long a bot waits before each click */
    waitMs: number;

    /** How much longer a bot waits after a click that dealt damage or defeated a card */
    pauseAfterDamageMs: number;
    botPicks: boolean;
    numbers: boolean;
    inOrder: boolean;
}

/** A change to the slow mode, as the host sends it: any of its fields */
export type SlowModeChange = Partial<ISlowModeSettings>;

/** What the slow mode shows, as a game state's `clarity` says while it is on */
export interface ISlowModeClientSettings {
    botPicks: boolean;
    numbers: boolean;
    inOrder: boolean;

    /** How long each step shows, with in order on */
    inOrderStepMs: number;
}

/** What a card a bot clicked is to the action it is taking */
export enum BotPickRole {
    Using = 'using',
    Attacker = 'attacker',
    Defender = 'defender',
    Target = 'target',
}

export interface IBotPick {
    uuid: string;
    role: BotPickRole;

    /** The bot that clicked it */
    playerId: string;
}

export interface IBotPicks {

    /** The game's action number when the bots clicked them */
    actionNumber: number;
    picks: IBotPick[];
}

/** A Twin Suns game state's `clarity` */
export interface IClarityState {
    actionNumber: number;
    slowMode: ISlowModeClientSettings | null;
    botPicks: IBotPicks | null;
}

export enum AnimationKind {
    Attack = 'attack',
    Damage = 'damage',
    Defeat = 'defeat',
}

export enum DamageType {
    Combat = 'combat',
    Ability = 'ability',
    Excess = 'excess',
    Overwhelm = 'overwhelm',
}

interface IAnimationRecordBase {
    seq: number;

    /** Records that resolved together share a batch */
    batch: number;
}

export interface IAttackRecord extends IAnimationRecordBase {
    kind: AnimationKind.Attack;
    attackerId: string;
    targetIds: string[];
}

export interface IDamageRecord extends IAnimationRecordBase {
    kind: AnimationKind.Damage;
    cardId: string;
    sourceCardIds: string[];
    amount: number;

    /** Absent from a server older than the attack records */
    damageType?: DamageType;
}

export interface IDefeatRecord extends IAnimationRecordBase {
    kind: AnimationKind.Defeat;
    cardId: string;
}

export type AnimationRecord = IAttackRecord | IDamageRecord | IDefeatRecord;
