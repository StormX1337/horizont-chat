// SPDX-License-Identifier: AGPL-3.0-or-later

import {formatElapsed} from '@app/features/desktop_tabs/components/TabStripLayout';
import {useGameActivity} from '@app/features/presence/hooks/useGameActivity';
import styles from '@app/features/user/components/profile/GameActivityCard.module.css';
import type {User} from '@app/features/user/models/User';
import {msg} from '@lingui/core/macro';
import {useLingui} from '@lingui/react/macro';
import {CubeIcon, GameControllerIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';
import type React from 'react';
import {useEffect, useState} from 'react';

const PLAYING_DESCRIPTOR = msg({
	message: 'Playing',
	comment: 'Heading above the game a person is playing right now, on their profile. Followed by the name of the game.',
});
const MINECRAFT_VERSION_DESCRIPTOR = msg({
	message: 'On Minecraft {version}',
	comment:
		'Second line under a Minecraft client such as Lunar Client on a profile. {version} is a number like 1.21.11.',
});
const GAME_VERSION_DESCRIPTOR = msg({
	message: 'Version {version}',
	comment: 'Second line under Minecraft on a profile. {version} is a number like 1.21.11.',
});

const BLOCK_GAMES = new Set([
	'minecraft',
	'minecraft_bedrock',
	'storm_client',
	'lunar_client',
	'badlion_client',
	'feather_client',
]);

const GameElapsed: React.FC<{startedAt: string}> = ({startedAt}) => {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const interval = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(interval);
	}, []);
	return (
		<span className={styles.elapsed} data-flx="user.profile.game-activity-card.game-elapsed.elapsed">
			<GameControllerIcon
				weight="fill"
				className={styles.elapsedIcon}
				data-flx="user.profile.game-activity-card.game-elapsed.elapsed-icon"
			/>
			{formatElapsed(now - Date.parse(startedAt))}
		</span>
	);
};

export const GameActivityCard: React.FC<{user: User}> = observer(({user}) => {
	const {i18n} = useLingui();
	const activity = useGameActivity(user.id, !user.bot);
	if (activity === null) return null;
	const isBlockGame = BLOCK_GAMES.has(activity.game);
	const TileIcon = isBlockGame ? CubeIcon : GameControllerIcon;
	const versionDescriptor = activity.game === 'minecraft' ? GAME_VERSION_DESCRIPTOR : MINECRAFT_VERSION_DESCRIPTOR;
	return (
		<section className={styles.card} data-flx="user.profile.game-activity-card.card">
			<span className={styles.heading} data-flx="user.profile.game-activity-card.heading">
				{i18n._(PLAYING_DESCRIPTOR)}
			</span>
			<div className={styles.row} data-flx="user.profile.game-activity-card.row">
				<div
					className={clsx(styles.tile, isBlockGame && styles.tileBlock)}
					data-flx="user.profile.game-activity-card.tile"
				>
					<TileIcon weight="fill" className={styles.tileIcon} data-flx="user.profile.game-activity-card.tile-icon" />
				</div>
				<div className={styles.text} data-flx="user.profile.game-activity-card.text">
					<span className={styles.name} data-flx="user.profile.game-activity-card.name">
						{activity.name}
					</span>
					{activity.version !== null && (
						<span className={styles.detail} data-flx="user.profile.game-activity-card.detail">
							{i18n._(versionDescriptor, {version: activity.version})}
						</span>
					)}
					<GameElapsed startedAt={activity.started_at} data-flx="user.profile.game-activity-card.game-elapsed" />
				</div>
			</div>
		</section>
	);
});
