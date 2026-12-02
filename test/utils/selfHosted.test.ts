import { describe, expect, it } from 'vitest';
import { checkNickname } from '@/app/_utils/selfHosted';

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
