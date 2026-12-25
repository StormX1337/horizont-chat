// SPDX-License-Identifier: AGPL-3.0-or-later

import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import type {RunningGameStatus} from '@electron/common/Types';
import {parseWindowsCsvLine} from '@electron/main/StreamerModeProcessDetection';
import {
	type DetectedGame,
	detectGame,
	type GameActivityId,
	type GameProcess,
	gameProcessNeedsWindowTitle,
} from '@fluxer/constants/src/GameActivities';

const execFileAsync = promisify(execFile);
const TASKLIST_MAX_BUFFER_BYTES = 4 * 1024 * 1024;
const TASKLIST_TIMEOUT_MS = 10_000;
const RUNNING_GAME_REUSE_MS = 10_000;

export type RunTasklist = (args: ReadonlyArray<string>) => Promise<string>;

function readRows(stdout: string): Array<Array<string>> {
	return stdout
		.split(/\r?\n/)
		.filter((line) => line.startsWith('"'))
		.map(parseWindowsCsvLine);
}

export async function detectWindowsGame(
	runTasklist: RunTasklist,
	current: GameActivityId | null,
): Promise<DetectedGame | null> {
	const names = new Set(readRows(await runTasklist(['/fo', 'csv', '/nh'])).map(([name]) => name.toLowerCase()));
	const processes: Array<GameProcess> = [];
	for (const name of names) {
		if (!gameProcessNeedsWindowTitle(name)) {
			processes.push({name});
			continue;
		}
		const rows = readRows(await runTasklist(['/v', '/fi', `IMAGENAME eq ${name}`, '/fo', 'csv', '/nh']));
		for (const row of rows) processes.push({name, windowTitle: row.at(-1)});
	}
	return detectGame(processes, current);
}

async function runWindowsTasklist(args: ReadonlyArray<string>): Promise<string> {
	const {stdout} = await execFileAsync('tasklist', [...args], {
		windowsHide: true,
		maxBuffer: TASKLIST_MAX_BUFFER_BYTES,
		timeout: TASKLIST_TIMEOUT_MS,
	});
	return stdout;
}

interface RunningGame {
	readonly game: GameActivityId;
	readonly version: string | null;
	readonly startedAt: number;
}

/** The start time stays with a game for as long as it runs, also when its window title changes. */
export function nextRunningGame(
	previous: RunningGame | null,
	detected: DetectedGame | null,
	now: number,
): RunningGame | null {
	if (detected === null) return null;
	const same = previous?.game === detected.game ? previous : null;
	return {
		game: detected.game,
		version: detected.version ?? same?.version ?? null,
		startedAt: same?.startedAt ?? now,
	};
}

let runningGame: RunningGame | null = null;
let recent: {readonly startedAt: number; readonly result: Promise<RunningGameStatus | null>} | null = null;

async function refreshRunningGame(): Promise<RunningGameStatus | null> {
	try {
		const detected = await detectWindowsGame(runWindowsTasklist, runningGame?.game ?? null);
		runningGame = nextRunningGame(runningGame, detected, Date.now());
	} catch {
		return runningGame;
	}
	return runningGame;
}

export function getRunningGame(): Promise<RunningGameStatus | null> {
	if (process.platform !== 'win32') return Promise.resolve(null);
	const now = Date.now();
	if (recent !== null && now - recent.startedAt < RUNNING_GAME_REUSE_MS) return recent.result;
	recent = {startedAt: now, result: refreshRunningGame()};
	return recent.result;
}
