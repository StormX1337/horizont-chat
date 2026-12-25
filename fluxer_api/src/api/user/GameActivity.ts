// SPDX-License-Identifier: AGPL-3.0-or-later

import type {UserID} from '@app/api/BrandedTypes';
import {
	GAME_ACTIVITY_CATALOG,
	GAME_ACTIVITY_TTL_SECONDS,
	type GameActivityId,
} from '@fluxer/constants/src/GameActivities';
import type {
	GameActivityResponse,
	UpdateGameActivityRequest,
} from '@fluxer/schema/src/domains/user/GameActivitySchemas';
import type {IKVProvider} from '@pkgs/kv_client/src/IKVProvider';
import {ms} from 'itty-time';

const MAX_SESSION_MS = ms('7 days');

interface StoredGameActivity {
	game: string;
	version: string | null;
	startedAt: number;
}

function activityKey(userId: UserID): string {
	return `game_activity:${userId}`;
}

function parseStored(value: string | null): StoredGameActivity | null {
	if (value === null) return null;
	try {
		return JSON.parse(value) as StoredGameActivity;
	} catch {
		return null;
	}
}

export async function setGameActivity(
	kv: IKVProvider,
	userId: UserID,
	request: UpdateGameActivityRequest,
	now = Date.now(),
): Promise<void> {
	const startedAt = Date.parse(request.started_at);
	const stored: StoredGameActivity = {
		game: request.game,
		version: request.version ?? null,
		startedAt: startedAt <= now && startedAt >= now - MAX_SESSION_MS ? startedAt : now,
	};
	await kv.setex(activityKey(userId), GAME_ACTIVITY_TTL_SECONDS, JSON.stringify(stored));
}

export async function clearGameActivity(kv: IKVProvider, userId: UserID): Promise<void> {
	await kv.del(activityKey(userId));
}

export async function getGameActivity(kv: IKVProvider, userId: UserID): Promise<GameActivityResponse | null> {
	const stored = parseStored(await kv.get(activityKey(userId)));
	if (stored === null || !Object.hasOwn(GAME_ACTIVITY_CATALOG, stored.game)) return null;
	return {
		game: stored.game,
		name: GAME_ACTIVITY_CATALOG[stored.game as GameActivityId].name,
		version: stored.version,
		started_at: new Date(stored.startedAt).toISOString(),
	};
}
