// SPDX-License-Identifier: AGPL-3.0-or-later

import {detectWindowsGame, nextRunningGame, type RunTasklist} from '@electron/main/RunningGameDetection';
import {describe, expect, it, vi} from 'vitest';

const PROCESSES = [
	'"System Idle Process","0","Services","0","8 K"',
	'"explorer.exe","4321","Console","1","210.120 K"',
	'"Discord.exe","5110","Console","1","98.004 K"',
];

function tasklist(rows: ReadonlyArray<string>, verbose: ReadonlyArray<string> = []) {
	return vi.fn<RunTasklist>(async (args) => (args.includes('/v') ? verbose : [...PROCESSES, ...rows]).join('\r\n'));
}

function javaRow(pid: number, title: string): string {
	return `"javaw.exe","${pid}","Console","1","2.104.332 K","Running","PC\\ivo","0:04:12","${title}"`;
}

describe('detectWindowsGame', () => {
	it('finds a game from the plain process list alone', async () => {
		const run = tasklist(['"VALORANT-Win64-Shipping.exe","900","Console","1","3.000.000 K"']);
		expect(await detectWindowsGame(run, null)).toEqual({game: 'valorant', version: null});
		expect(run).toHaveBeenCalledTimes(1);
	});

	it('looks at the window titles of Java programs', async () => {
		const run = tasklist(
			['"javaw.exe","700","Console","1","1 K"', '"javaw.exe","701","Console","1","1 K"'],
			[javaRow(700, 'N/A'), javaRow(701, 'Minecraft 1.21.11 - Multiplayer, ""test""')],
		);
		expect(await detectWindowsGame(run, null)).toEqual({game: 'minecraft', version: '1.21.11'});
		expect(run).toHaveBeenCalledTimes(2);
		expect(run).toHaveBeenLastCalledWith(['/v', '/fi', 'IMAGENAME eq javaw.exe', '/fo', 'csv', '/nh']);
	});

	it('finds nothing without a game or with a message instead of a list', async () => {
		expect(await detectWindowsGame(tasklist([]), null)).toBeNull();
		expect(await detectWindowsGame(async () => 'INFO: No tasks are running.', null)).toBeNull();
	});
});

describe('nextRunningGame', () => {
	it('keeps the start time while the same game runs', () => {
		const first = nextRunningGame(null, {game: 'minecraft', version: '1.21.11'}, 1000);
		expect(first).toEqual({game: 'minecraft', version: '1.21.11', startedAt: 1000});
		expect(nextRunningGame(first, {game: 'minecraft', version: null}, 9000)).toEqual(first);
		expect(nextRunningGame(first, {game: 'valorant', version: null}, 9000)).toEqual({
			game: 'valorant',
			version: null,
			startedAt: 9000,
		});
		expect(nextRunningGame(first, null, 9000)).toBeNull();
	});
});
