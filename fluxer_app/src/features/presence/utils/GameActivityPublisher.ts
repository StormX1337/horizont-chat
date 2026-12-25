// SPDX-License-Identifier: AGPL-3.0-or-later

import type {RunningGameStatus} from '@fluxer/desktop_ipc/src/DesktopBridgeTypes';

const POLL_INTERVAL_MS = 15_000;
const REPEAT_INTERVAL_MS = 60_000;

interface GameActivityPublisherOptions {
	readRunningGame(): Promise<RunningGameStatus | null>;
	publish(game: RunningGameStatus): Promise<void>;
	clear(): Promise<void>;
	isUnsupported(error: unknown): boolean;
}

/** Tells the server which game runs, repeats it before the server forgets it, and takes it back when the game ends. */
export class GameActivityPublisher {
	private published: {readonly key: string; readonly at: number} | null = null;
	private timer: ReturnType<typeof setInterval> | null = null;
	private busy = false;
	private stopped = false;

	constructor(private readonly options: GameActivityPublisherOptions) {}

	start(): void {
		this.timer = setInterval(() => void this.refresh(), POLL_INTERVAL_MS);
		void this.refresh();
	}

	stop(): void {
		this.stopped = true;
		if (this.timer !== null) clearInterval(this.timer);
		if (!this.busy) void this.takeBack();
	}

	async refresh(now = Date.now()): Promise<void> {
		if (this.busy || this.stopped) return;
		this.busy = true;
		try {
			const game = await this.options.readRunningGame();
			if (game !== null && !this.stopped) await this.publish(game, now);
			else await this.takeBack();
			if (this.stopped) await this.takeBack();
		} catch (error) {
			if (this.options.isUnsupported(error)) this.stop();
		} finally {
			this.busy = false;
		}
	}

	private async publish(game: RunningGameStatus, now: number): Promise<void> {
		const key = `${game.game}:${game.version}:${game.startedAt}`;
		if (this.published?.key === key && now - this.published.at < REPEAT_INTERVAL_MS) return;
		await this.options.publish(game);
		this.published = {key, at: now};
	}

	private async takeBack(): Promise<void> {
		if (this.published === null) return;
		this.published = null;
		await this.options.clear().catch(() => undefined);
	}
}
