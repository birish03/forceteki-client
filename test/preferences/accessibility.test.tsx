import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AccessibilityTab from '@/app/_components/_sharedcomponents/Preferences/PreferencesSubElementVariants/AccessibilityTab';
import {
    loadClarityPreferences,
    saveClarityPreferences,
    useClarityPreferences,
} from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityPreferences';
import { publishGameState, subscribeToGameStates } from '@/app/_utils/gameStateFeed';
import { theme } from '@/app/_theme/theme';

// A player's own accessibility choices are kept on their device and need nothing from the server: the arrows at the
// Twin Suns table are off until they turn them on, and every part of the page sees the change at once
describe('Accessibility settings', () => {
    afterEach(() => {
        localStorage.clear();
    });

    it('have the arrows off until the player turns them on', () => {
        expect(loadClarityPreferences()).toEqual({ arrows: false });

        saveClarityPreferences({ arrows: true });
        expect(loadClarityPreferences()).toEqual({ arrows: true });
    });

    it('read anything unexpected on the device as the arrows off', () => {
        localStorage.setItem('twinSunsClarityPreferences', '{not json');
        expect(loadClarityPreferences()).toEqual({ arrows: false });

        localStorage.setItem('twinSunsClarityPreferences', JSON.stringify({ arrows: 'yes' }));
        expect(loadClarityPreferences()).toEqual({ arrows: false });
    });

    it('turn the arrows on from the Accessibility tab, for every part of the page at once', () => {
        const { result } = renderHook(() => useClarityPreferences());
        render(<ThemeProvider theme={theme}><AccessibilityTab /></ThemeProvider>);

        expect(result.current[0].arrows).toBe(false);
        fireEvent.click(screen.getByRole('checkbox'));
        expect(result.current[0].arrows).toBe(true);

        act(() => result.current[1]({ arrows: false }));
        expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(false);
    });
});

// Every game state the socket receives reaches what reads them all, even if one of them fails
describe('The game state feed', () => {
    it('gives each state to every listener, whatever another does', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const received: unknown[] = [];
        const stopFailing = subscribeToGameStates(() => {
            throw new Error('listener failed');
        });
        const stop = subscribeToGameStates((state) => received.push(state));

        publishGameState({ id: 1 });
        stop();
        publishGameState({ id: 2 });
        stopFailing();

        expect(received).toEqual([{ id: 1 }]);
        expect(error).toHaveBeenCalledTimes(2);
    });
});
