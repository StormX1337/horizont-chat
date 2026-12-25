// SPDX-License-Identifier: AGPL-3.0-or-later

import {createUserID} from '@app/api/BrandedTypes';
import {DefaultUserOnly, LoginRequired} from '@app/api/middleware/AuthMiddleware';
import {RateLimitMiddleware} from '@app/api/middleware/RateLimitMiddleware';
import {OpenAPI} from '@app/api/middleware/ResponseTypeMiddleware';
import {getKVClient} from '@app/api/middleware/ServiceRegistry';
import {getUserRepository} from '@app/api/middleware/ServiceSingletons';
import {RateLimitConfigs} from '@app/api/RateLimitConfig';
import type {HonoApp} from '@app/api/types/HonoEnv';
import {clearGameActivity, getGameActivity, setGameActivity} from '@app/api/user/GameActivity';
import {isProfileHidden} from '@app/api/user/ProfileVisibility';
import {Validator} from '@app/api/Validator';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {TargetIdParam} from '@fluxer/schema/src/domains/common/CommonParamSchemas';
import {UpdateGameActivityRequest, UserGameActivityResponse} from '@fluxer/schema/src/domains/user/GameActivitySchemas';

export function UserGameActivityController(app: HonoApp) {
	app.put(
		'/users/@me/game-activity',
		RateLimitMiddleware(RateLimitConfigs.USER_GAME_ACTIVITY_UPDATE),
		LoginRequired,
		DefaultUserOnly,
		Validator('json', UpdateGameActivityRequest),
		OpenAPI({
			operationId: 'update_game_activity',
			summary: 'Update game activity',
			responseSchema: null,
			statusCode: 204,
			security: ['sessionToken'],
			tags: ['Users'],
			description:
				'Publishes the game the current user is playing. It disappears on its own unless the client repeats the request.',
		}),
		async (ctx) => {
			await setGameActivity(getKVClient(), ctx.get('user').id, ctx.req.valid('json'));
			return ctx.body(null, 204);
		},
	);
	app.delete(
		'/users/@me/game-activity',
		RateLimitMiddleware(RateLimitConfigs.USER_GAME_ACTIVITY_UPDATE),
		LoginRequired,
		DefaultUserOnly,
		OpenAPI({
			operationId: 'clear_game_activity',
			summary: 'Clear game activity',
			responseSchema: null,
			statusCode: 204,
			security: ['sessionToken'],
			tags: ['Users'],
			description: 'Removes the game activity of the current user.',
		}),
		async (ctx) => {
			await clearGameActivity(getKVClient(), ctx.get('user').id);
			return ctx.body(null, 204);
		},
	);
	app.get(
		'/users/:target_id/game-activity',
		RateLimitMiddleware(RateLimitConfigs.USER_GAME_ACTIVITY_GET),
		LoginRequired,
		DefaultUserOnly,
		Validator('param', TargetIdParam),
		OpenAPI({
			operationId: 'get_game_activity',
			summary: 'Get game activity',
			responseSchema: UserGameActivityResponse,
			statusCode: 200,
			security: ['sessionToken'],
			tags: ['Users'],
			description:
				'Returns the game a user is playing. It is null when their profile is limited for you or they appear offline.',
		}),
		async (ctx) => {
			const userId = ctx.get('user').id;
			const targetId = createUserID(ctx.req.valid('param').target_id);
			const {user, restrictProfile} = await ctx.get('userService').accountService.lookupService.getUserProfile({
				userId,
				targetId,
				requestCache: ctx.get('requestCache'),
			});
			if (userId !== targetId) {
				if (restrictProfile || isProfileHidden(user)) return ctx.json({activity: null});
				const settings = await getUserRepository().findSettings(targetId);
				if (settings?.status === StatusTypes.INVISIBLE) return ctx.json({activity: null});
			}
			return ctx.json({activity: await getGameActivity(getKVClient(), targetId)});
		},
	);
}
