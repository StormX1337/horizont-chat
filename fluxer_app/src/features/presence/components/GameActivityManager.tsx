// SPDX-License-Identifier: AGPL-3.0-or-later

import {Endpoints} from '@app/features/app/constants/Endpoints';
import Authentication from '@app/features/auth/state/Authentication';
import {http} from '@app/features/platform/transport/RestTransport';
import {HttpError} from '@app/features/platform/types/EndpointError';
import GameActivitySharing from '@app/features/presence/state/GameActivitySharing';
import {GameActivityPublisher} from '@app/features/presence/utils/GameActivityPublisher';
import {getElectronAPI, isNativeWindows} from '@app/features/ui/utils/NativeUtils';
import UserSettings from '@app/features/user/state/UserSettings';
import {HttpStatus} from '@fluxer/constants/src/HttpConstants';
import {StatusTypes} from '@fluxer/constants/src/StatusConstants';
import {observer} from 'mobx-react-lite';
import {useEffect} from 'react';

export const GameActivityManager = observer(() => {
	const userId = Authentication.currentUserId;
	const visible = UserSettings.isHydrated() && UserSettings.status !== StatusTypes.INVISIBLE;
	const active = userId !== null && visible && GameActivitySharing.enabled;
	useEffect(() => {
		const readRunningGame = getElectronAPI()?.getRunningGame;
		if (!active || !isNativeWindows() || !readRunningGame) return;
		const publisher = new GameActivityPublisher({
			readRunningGame,
			publish: async ({game, version, startedAt}) => {
				await http.put(Endpoints.USER_GAME_ACTIVITY(), {
					body: {game, version, started_at: new Date(startedAt).toISOString()},
				});
			},
			clear: async () => {
				if (Authentication.currentUserId === userId) await http.delete(Endpoints.USER_GAME_ACTIVITY());
			},
			isUnsupported: (error) => error instanceof HttpError && error.status === HttpStatus.NOT_FOUND,
		});
		publisher.start();
		return () => publisher.stop();
	}, [active, userId]);
	return null;
});
