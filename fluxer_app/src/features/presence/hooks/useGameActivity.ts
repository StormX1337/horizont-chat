// SPDX-License-Identifier: AGPL-3.0-or-later

import {Endpoints} from '@app/features/app/constants/Endpoints';
import {http} from '@app/features/platform/transport/RestTransport';
import type {GameActivityResponse, UserGameActivityResponse} from '@fluxer/schema/src/domains/user/GameActivitySchemas';
import {useEffect, useState} from 'react';

const REFRESH_INTERVAL_MS = 30_000;

interface LoadedGameActivity {
	readonly userId: string;
	readonly activity: GameActivityResponse | null;
}

async function loadGameActivity(userId: string): Promise<GameActivityResponse | null> {
	try {
		const response = await http.get<UserGameActivityResponse>(Endpoints.USER_GAME_ACTIVITY(userId));
		return response.body?.activity ?? null;
	} catch {
		return null;
	}
}

/** Reads the game of a user while something on screen shows it. */
export function useGameActivity(userId: string, enabled: boolean): GameActivityResponse | null {
	const [loaded, setLoaded] = useState<LoadedGameActivity | null>(null);
	useEffect(() => {
		if (!enabled) return;
		let cancelled = false;
		const load = async () => {
			const activity = await loadGameActivity(userId);
			if (!cancelled) setLoaded({userId, activity});
		};
		void load();
		const interval = window.setInterval(() => void load(), REFRESH_INTERVAL_MS);
		return () => {
			cancelled = true;
			window.clearInterval(interval);
		};
	}, [userId, enabled]);
	return enabled && loaded?.userId === userId ? loaded.activity : null;
}
