import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from '@mui/material/styles';
import { describe, expect, it, vi } from 'vitest';
import {
    canChangeSlowMode,
    secondsLabel,
    SlowModeControls,
    slowModeMessage,
    slowModeOf,
} from '@/app/_components/Lobby/_subcomponents/SlowModeSettings/SlowModeSettings';
import { ISlowModeSettings } from '@/app/_components/Gameboard/TwinSunsBoard/clarity/clarityTypes';
import { theme } from '@/app/_theme/theme';

// the server's defaults (forceteki's `defaultSlowModeSettings`)
const defaults: ISlowModeSettings = { enabled: false, waitMs: 1000, pauseAfterDamageMs: 750, botPicks: true, numbers: true, inOrder: true };
const on: ISlowModeSettings = { ...defaults, enabled: true };

const withTheme = (element: React.ReactElement) => render(<ThemeProvider theme={theme}>{element}</ThemeProvider>);

// The host of a private Twin Suns lobby slows the bots down and has the board show what they do, in the lobby or during
// a game; the server says where it is offered (`slowModeAllowed`) and what it is (`settings.slowMode`)
describe('The slow mode', () => {
    it('is offered where the server allows it, and changed only by the lobby\'s owner', () => {
        const lobby = { slowModeAllowed: true, lobbyOwnerId: 'owner', settings: { slowMode: defaults } };

        expect(slowModeOf(lobby)).toEqual(defaults);
        expect(slowModeOf({ ...lobby, slowModeAllowed: false })).toBeNull();
        expect(slowModeOf(null)).toBeNull();
        expect(canChangeSlowMode(lobby, 'owner')).toBe(true);
        expect(canChangeSlowMode(lobby, 'guest')).toBe(false);
        expect(canChangeSlowMode({ ...lobby, slowModeAllowed: false }, 'owner')).toBe(false);
    });

    it('sends only what the host changed', () => {
        expect(slowModeMessage({ enabled: true })).toEqual(['updateSetting', 'slowMode', { enabled: true }]);
        expect(slowModeMessage({ waitMs: 1500 })).toEqual(['updateSetting', 'slowMode', { waitMs: 1500 }]);
    });

    it('shows its waits in seconds', () => {
        expect(secondsLabel(1000)).toBe('1 s');
        expect(secondsLabel(750)).toBe('0.75 s');
        expect(secondsLabel(0)).toBe('0 s');
    });

    it('is turned on by the host, and shows its parts and waits only while on', () => {
        const onChange = vi.fn();
        const { rerender } = withTheme(<SlowModeControls slowMode={defaults} disabled={false} onChange={onChange} />);

        expect(screen.queryByLabelText('Wait per click')).toBeNull();
        fireEvent.click(screen.getByRole('checkbox', { name: /Slow Mode \(beta\)/ }));
        expect(onChange).toHaveBeenLastCalledWith({ enabled: true });

        rerender(<ThemeProvider theme={theme}><SlowModeControls slowMode={on} disabled={false} onChange={onChange} /></ThemeProvider>);
        expect(screen.getByText('1 s')).toBeTruthy();
        expect(screen.getByText('0.75 s')).toBeTruthy();
        fireEvent.click(screen.getByRole('checkbox', { name: /In order/ }));
        expect(onChange).toHaveBeenLastCalledWith({ inOrder: false });
        fireEvent.click(screen.getByRole('checkbox', { name: /Bot's clicks/ }));
        expect(onChange).toHaveBeenLastCalledWith({ botPicks: false });
    });

    it('sends a wait once the host lets go of its slider', () => {
        const onChange = vi.fn();
        withTheme(<SlowModeControls slowMode={on} disabled={false} onChange={onChange} />);

        // a key press moves the slider a step and lets go at once
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Wait per click' }), { key: 'ArrowRight' });
        expect(onChange).toHaveBeenLastCalledWith({ waitMs: 1250 });
        fireEvent.keyDown(screen.getByRole('slider', { name: 'Pause after damage' }), { key: 'ArrowLeft' });
        expect(onChange).toHaveBeenLastCalledWith({ pauseAfterDamageMs: 500 });
    });

    it('shows everyone else what it is, without letting them change it', () => {
        withTheme(<SlowModeControls slowMode={on} disabled={true} onChange={vi.fn()} />);

        expect((screen.getByRole('checkbox', { name: /Slow Mode \(beta\)/ }) as HTMLInputElement).disabled).toBe(true);
        expect((screen.getByRole('checkbox', { name: /Numbers & marks/ }) as HTMLInputElement).checked).toBe(true);
        expect(screen.getByText('Only the host can change the slow mode.')).toBeTruthy();
    });
});
