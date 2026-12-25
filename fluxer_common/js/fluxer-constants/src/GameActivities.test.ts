// SPDX-License-Identifier: AGPL-3.0-or-later

import {
	detectGame,
	GAME_ACTIVITY_CATALOG,
	type GameDefinition,
	gameProcessNeedsWindowTitle,
} from '@fluxer/constants/src/GameActivities';
import {describe, expect, it} from 'vitest';

describe('detectGame', () => {
	it.each([
		['Minecraft 1.21.11', 'minecraft', '1.21.11'],
		['Minecraft* 1.21.11 - Multiplayer (3rd-party Server)', 'minecraft', '1.21.11'],
		['Minecraft 26.3', 'minecraft', '26.3'],
		['Storm Client', 'storm_client', null],
		['Storm Client v1.2 | Minecraft 1.21.11', 'storm_client', '1.21.11'],
		['Lunar Client 1.8.9 (v2.18.3)', 'lunar_client', '1.8.9'],
	])('reads the window title %s', (windowTitle, game, version) => {
		expect(detectGame([{name: 'javaw.exe', windowTitle}])).toEqual({game, version});
	});

	it('leaves other Java programs and the launcher out', () => {
		for (const windowTitle of ['IntelliJ IDEA', 'My Minecraft notes', 'Minecraft Launcher', '', undefined]) {
			expect(detectGame([{name: 'javaw.exe', windowTitle}])).toBeNull();
		}
	});

	it('knows a game by its process alone, in any letter case', () => {
		expect(detectGame([{name: 'explorer.exe'}, {name: 'VALORANT-Win64-Shipping.exe'}])).toEqual({
			game: 'valorant',
			version: null,
		});
		expect(detectGame([{name: 'explorer.exe'}, {name: 'chrome.exe'}])).toBeNull();
	});

	it('stays with the game already shown while it runs', () => {
		const processes = [{name: 'cs2.exe'}, {name: 'RocketLeague.exe'}];
		expect(detectGame(processes)?.game).toBe('counter_strike_2');
		expect(detectGame(processes, 'rocket_league')?.game).toBe('rocket_league');
		expect(detectGame([{name: 'cs2.exe'}], 'rocket_league')?.game).toBe('counter_strike_2');
	});

	it('asks for a window title only where a process is shared', () => {
		expect(gameProcessNeedsWindowTitle('JAVAW.EXE')).toBe(true);
		expect(gameProcessNeedsWindowTitle('cs2.exe')).toBe(false);
		expect(gameProcessNeedsWindowTitle('chrome.exe')).toBe(false);
	});

	it('lists every process name in lowercase', () => {
		for (const definition of Object.values(GAME_ACTIVITY_CATALOG) as Array<GameDefinition>) {
			for (const name of definition.processes) expect(name).toBe(name.toLowerCase());
		}
	});
});
