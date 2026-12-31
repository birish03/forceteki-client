import { afterEach, describe, expect, it, vi } from 'vitest';
import { CardArtChoice } from '@/app/_contexts/UserTypes';
import { savePreferencesGeneric } from '@/app/_utils/genericPreferenceFunctions';
import { loadPreferencesFromLocalStorage } from '@/app/_utils/ServerAndLocalStorageUtils';
import { anonymousIdentityFields, checkNickname } from '@/app/_utils/selfHosted';

// The client's nickname check, which matches the engine's (AnonymousUser.normalizeNickname) apart from profanity
describe('checkNickname', () => {
    it('trims and collapses spaces', () => {
        expect(checkNickname('  Chewie   the Wookiee ')).toEqual({ nickname: 'Chewie the Wookiee' });
    });

    it('accepts letters of any language, digits and _ - . \'', () => {
        expect(checkNickname('Ahsoka_T-0.\'s')).toEqual({ nickname: 'Ahsoka_T-0.\'s' });
        expect(checkNickname('Zoë')).toEqual({ nickname: 'Zoë' });
    });

    it('refuses names that are too short or too long', () => {
        expect(checkNickname('H')).toHaveProperty('error');
        expect(checkNickname('x'.repeat(21))).toHaveProperty('error');
    });

    it('refuses other characters', () => {
        expect(checkNickname('<script>')).toHaveProperty('error');
    });
});

// What an anonymous player's identity carries to the server: on a self-hosted server, their nickname and cosmetics choice
describe('anonymousIdentityFields', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        localStorage.clear();
    });

    it('carries the stored nickname and the card back and background chosen in this browser, on a self-hosted server', () => {
        vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', 'true');
        localStorage.setItem('nickname', 'Han');

        expect(anonymousIdentityFields({ cardback: 'cardback-black-sleeves', background: 'background-chimera-playmat' })).toEqual({
            nickname: 'Han',
            cosmetics: { cardback: 'cardback-black-sleeves', background: 'background-chimera-playmat' },
        });
        expect(anonymousIdentityFields({})).toEqual({ nickname: 'Han' });
    });

    it('carries the card art chosen in this browser, which counts as a choice on its own, and keeps it through a reload', async () => {
        vi.stubEnv('NEXT_PUBLIC_SELF_HOSTED', 'true');

        expect(anonymousIdentityFields({ cardArt: CardArtChoice.Random })).toEqual({ cosmetics: { cardArt: CardArtChoice.Random } });

        await savePreferencesGeneric(null, { cosmetics: { cardArt: CardArtChoice.Standard } }, vi.fn());
        expect(anonymousIdentityFields(loadPreferencesFromLocalStorage().cosmetics)).toEqual({ cosmetics: { cardArt: CardArtChoice.Standard } });

        // back to the default, which the server knows by there being no choice
        await savePreferencesGeneric(null, { cosmetics: { cardArt: undefined } }, vi.fn());
        expect(anonymousIdentityFields(loadPreferencesFromLocalStorage().cosmetics)).toEqual({});
    });

    it('carries nothing on any other server', () => {
        localStorage.setItem('nickname', 'Han');

        expect(anonymousIdentityFields({ cardback: 'cardback-black-sleeves' })).toEqual({});
    });
});
