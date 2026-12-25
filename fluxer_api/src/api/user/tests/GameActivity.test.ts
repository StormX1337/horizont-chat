// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount, type TestAccount} from '@app/api/auth/tests/AuthTestUtils';
import {createUserID} from '@app/api/BrandedTypes';
import {createFriendship} from '@app/api/channel/tests/ChannelTestUtils';
import {acceptInvite, createChannelInvite, createGuild, getChannel} from '@app/api/guild/tests/GuildTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {HTTP_STATUS} from '@app/api/test/TestConstants';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {getGameActivity, setGameActivity} from '@app/api/user/GameActivity';
import {GAME_ACTIVITY_TTL_SECONDS} from '@fluxer/constants/src/GameActivities';
import {ProfilePrivacyLevels} from '@fluxer/constants/src/UserConstants';
import type {UserGameActivityResponse} from '@fluxer/schema/src/domains/user/GameActivitySchemas';
import {MockKVProvider} from '@pkgs/kv_client/src/testing/MockKVProvider';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';

const STARTED_AT = new Date(Date.now() - 90_000).toISOString();
const MINECRAFT = {game: 'minecraft', version: '1.21.11', started_at: STARTED_AT};

describe('game activity', () => {
	let harness: ApiTestHarness;
	beforeAll(async () => {
		harness = await createApiTestHarness();
	});
	beforeEach(async () => {
		await harness.reset();
	});
	afterAll(async () => {
		await harness?.shutdown();
	});

	async function publish(account: TestAccount, body: object): Promise<void> {
		await createBuilder(harness, account.token)
			.put('/users/@me/game-activity')
			.body(body)
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
	}

	async function read(viewer: TestAccount, target: TestAccount): Promise<UserGameActivityResponse['activity']> {
		const response = await createBuilder<UserGameActivityResponse>(harness, viewer.token)
			.get(`/users/${target.userId}/game-activity`)
			.execute();
		return response.activity;
	}

	async function updateSettings(account: TestAccount, body: object): Promise<void> {
		await createBuilder(harness, account.token).patch('/users/@me/settings').body(body).execute();
	}

	async function createFriends(): Promise<[TestAccount, TestAccount]> {
		const player = await createTestAccount(harness);
		const friend = await createTestAccount(harness);
		await createFriendship(harness, player, friend);
		return [player, friend];
	}

	it('shows a friend the game until it ends', async () => {
		const [player, friend] = await createFriends();
		expect(await read(friend, player)).toBeNull();
		await publish(player, MINECRAFT);
		const expected = {game: 'minecraft', name: 'Minecraft', version: '1.21.11', started_at: STARTED_AT};
		expect(await read(friend, player)).toEqual(expected);
		expect(await read(player, player)).toEqual(expected);
		await createBuilder(harness, player.token)
			.delete('/users/@me/game-activity')
			.expect(HTTP_STATUS.NO_CONTENT)
			.execute();
		expect(await read(friend, player)).toBeNull();
	});

	it('follows the profile privacy setting', async () => {
		const [player, friend] = await createFriends();
		const stranger = await createTestAccount(harness);
		await updateSettings(player, {profile_privacy: ProfilePrivacyLevels.FRIENDS_ONLY});
		await publish(player, MINECRAFT);
		expect(await read(friend, player)).not.toBeNull();
		const guild = await createGuild(harness, player.token, 'Game Night');
		const channel = await getChannel(harness, player.token, guild.system_channel_id!);
		const invite = await createChannelInvite(harness, player.token, channel.id);
		await acceptInvite(harness, stranger.token, invite.code);
		expect(await read(stranger, player)).toBeNull();
		await updateSettings(player, {profile_privacy: ProfilePrivacyLevels.ALL_GUILDS});
		expect(await read(stranger, player)).not.toBeNull();
	});

	it('hides it while the player appears offline', async () => {
		const [player, friend] = await createFriends();
		await publish(player, MINECRAFT);
		await updateSettings(player, {status: 'invisible'});
		expect(await read(friend, player)).toBeNull();
		expect(await read(player, player)).not.toBeNull();
	});

	it('accepts only known games and a plain version', async () => {
		const player = await createTestAccount(harness);
		for (const body of [
			{...MINECRAFT, game: 'free text'},
			{...MINECRAFT, version: 'visit example.com'},
			{...MINECRAFT, started_at: 'yesterday'},
		]) {
			await createBuilder(harness, player.token)
				.put('/users/@me/game-activity')
				.body(body)
				.expect(HTTP_STATUS.BAD_REQUEST)
				.execute();
		}
	});

	it('starts now when the start time makes no sense, and expires', async () => {
		const kv = new MockKVProvider();
		const userId = createUserID(1174109840998400001n);
		const now = Date.parse('2026-12-25T18:00:00.000Z');
		for (const started_at of ['2027-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z']) {
			await setGameActivity(kv, userId, {game: 'valorant', started_at}, now);
			expect(await getGameActivity(kv, userId)).toEqual({
				game: 'valorant',
				name: 'VALORANT',
				version: null,
				started_at: '2026-12-25T18:00:00.000Z',
			});
		}
		const ttl = await kv.ttl(`game_activity:${userId}`);
		expect(ttl).toBeGreaterThan(0);
		expect(ttl).toBeLessThanOrEqual(GAME_ACTIVITY_TTL_SECONDS);
	});
});
