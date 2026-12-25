// SPDX-License-Identifier: AGPL-3.0-or-later

import {makePersistent} from '@app/features/platform/utils/MobXPersistence';
import {initializeStore} from '@app/features/platform/utils/StoreInitialization';
import {makeAutoObservable} from 'mobx';

class GameActivitySharing {
	enabled = true;

	constructor() {
		makeAutoObservable(this, {}, {autoBind: true});
		initializeStore(this, () => makePersistent(this, 'GameActivitySharing', ['enabled'], {syncAcrossTabs: true}));
	}

	setEnabled(enabled: boolean): void {
		this.enabled = enabled;
	}
}

export default new GameActivitySharing();
