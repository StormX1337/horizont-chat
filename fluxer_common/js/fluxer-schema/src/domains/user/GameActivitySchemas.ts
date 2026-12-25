// SPDX-License-Identifier: AGPL-3.0-or-later

import {GAME_ACTIVITY_IDS, GAME_ACTIVITY_VERSION_PATTERN} from '@fluxer/constants/src/GameActivities';
import {z} from 'zod';

export const UpdateGameActivityRequest = z.object({
	game: z.enum(GAME_ACTIVITY_IDS).describe('The game being played'),
	version: z
		.string()
		.regex(GAME_ACTIVITY_VERSION_PATTERN)
		.nullish()
		.describe('The Minecraft version, for Minecraft and its clients'),
	started_at: z.iso.datetime().describe('ISO8601 timestamp of when the game was started'),
});

export type UpdateGameActivityRequest = z.infer<typeof UpdateGameActivityRequest>;

export const GameActivityResponse = z.object({
	game: z.string().describe('The identifier of the game'),
	name: z.string().describe('The name of the game'),
	version: z.string().nullable().describe('The Minecraft version, or null'),
	started_at: z.string().describe('ISO8601 timestamp of when the game was started'),
});

export type GameActivityResponse = z.infer<typeof GameActivityResponse>;

export const UserGameActivityResponse = z.object({
	activity: GameActivityResponse.nullable().describe(
		'The game the user is playing, or null when there is none to show',
	),
});

export type UserGameActivityResponse = z.infer<typeof UserGameActivityResponse>;
