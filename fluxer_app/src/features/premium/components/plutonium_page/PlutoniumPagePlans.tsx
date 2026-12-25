// SPDX-License-Identifier: AGPL-3.0-or-later

import {LimitContext} from '@app/features/app/utils/LimitContext';
import {LimitResolver} from '@app/features/app/utils/LimitResolverAdapter';
import {formatNumber} from '@app/features/i18n/utils/IntlCache';
import {formatFileSize} from '@app/features/messaging/utils/FileUtils';
import styles from '@app/features/premium/components/plutonium_page/PlutoniumPage.module.css';
import {
	COMPARE_PLANS_DESCRIPTOR,
	FREE_COLUMN_DESCRIPTOR,
	PERK_ANIMATED_PROFILE_DESCRIPTOR,
	PERK_COMMUNITIES_DESCRIPTOR,
	PERK_GLOBAL_EXPRESSIONS_DESCRIPTOR,
	PERK_MESSAGE_CHARACTERS_DESCRIPTOR,
	PERK_POLL_ANSWERS_DESCRIPTOR,
	PERK_PROFILE_BADGE_DESCRIPTOR,
	PERK_SCREEN_SHARE_DESCRIPTOR,
	PERK_UPLOAD_SIZE_DESCRIPTOR,
	PERK_VIDEO_BACKGROUNDS_DESCRIPTOR,
	PLAN_INCLUDES_DESCRIPTOR,
	PLAN_LACKS_DESCRIPTOR,
	VIDEO_QUALITY_VALUE_DESCRIPTOR,
	YOUR_PLAN_DESCRIPTOR,
} from '@app/features/premium/components/plutonium_page/PlutoniumPageMessages';
import {getPremiumProductName} from '@app/features/premium/utils/PremiumUtils';
import {FULL_VIDEO_QUALITY_CAPS} from '@app/features/voice/utils/VideoQualityCaps';
import type {LimitKey} from '@fluxer/constants/src/LimitConfigMetadata';
import {DEFAULT_RESTRICTED_LIMITS, DEFAULT_STOCK_LIMITS, DEFAULT_ULTRA_LIMITS} from '@fluxer/limits/src/LimitDefaults';
import type {I18n, MessageDescriptor} from '@lingui/core';
import {useLingui} from '@lingui/react/macro';
import {CheckIcon, MinusIcon} from '@phosphor-icons/react';
import {clsx} from 'clsx';
import {observer} from 'mobx-react-lite';

export type PlanTier = 'free' | 'premium' | 'ultra';

const PLAN_TIERS: ReadonlyArray<PlanTier> = ['free', 'premium', 'ultra'];
const DEFAULT_LIMITS: Record<PlanTier, Record<LimitKey, number>> = {
	free: DEFAULT_RESTRICTED_LIMITS,
	premium: DEFAULT_STOCK_LIMITS,
	ultra: {...DEFAULT_STOCK_LIMITS, ...DEFAULT_ULTRA_LIMITS},
};

type PlanValue = string | boolean;

interface PlanRow {
	id: string;
	label: MessageDescriptor;
	values: Record<PlanTier, PlanValue>;
}

function limitFor(tier: PlanTier, key: LimitKey): number {
	return LimitResolver.resolve({key, fallback: DEFAULT_LIMITS[tier][key], context: LimitContext[tier]()});
}

function screenShareFor(i18n: I18n, tier: PlanTier): string {
	const full = limitFor(tier, 'feature_higher_video_quality') > 0;
	const height = full ? FULL_VIDEO_QUALITY_CAPS.screenShareMaxHeight : limitFor(tier, 'max_screen_share_resolution');
	const fps = full ? FULL_VIDEO_QUALITY_CAPS.screenShareMaxFrameRate : limitFor(tier, 'max_screen_share_frame_rate');
	return i18n._(VIDEO_QUALITY_VALUE_DESCRIPTOR, {
		resolution: height >= 2160 ? '4K' : `${height}p`,
		fps: formatNumber(fps, i18n.locale),
	});
}

function buildPlanRows(i18n: I18n): Array<PlanRow> {
	const row = (id: string, label: MessageDescriptor, value: (tier: PlanTier) => PlanValue): PlanRow => ({
		id,
		label,
		values: {free: value('free'), premium: value('premium'), ultra: value('ultra')},
	});
	const count = (key: LimitKey) => (tier: PlanTier) => formatNumber(limitFor(tier, key), i18n.locale);
	const feature = (key: LimitKey) => (tier: PlanTier) => limitFor(tier, key) > 0;
	const badges: Record<PlanTier, PlanValue> = {free: false, premium: getPremiumProductName(), ultra: 'Ultra'};
	return [
		row('file-size', PERK_UPLOAD_SIZE_DESCRIPTOR, (tier) =>
			formatFileSize(i18n.locale, limitFor(tier, 'max_attachment_file_size')),
		),
		row('message-length', PERK_MESSAGE_CHARACTERS_DESCRIPTOR, count('max_message_length')),
		row('communities', PERK_COMMUNITIES_DESCRIPTOR, count('max_guilds')),
		row('poll-answers', PERK_POLL_ANSWERS_DESCRIPTOR, count('max_poll_answers')),
		row('backgrounds', PERK_VIDEO_BACKGROUNDS_DESCRIPTOR, count('max_custom_backgrounds')),
		row('screen-share', PERK_SCREEN_SHARE_DESCRIPTOR, (tier) => screenShareFor(i18n, tier)),
		row('expressions', PERK_GLOBAL_EXPRESSIONS_DESCRIPTOR, feature('feature_global_expressions')),
		row('animated-profile', PERK_ANIMATED_PROFILE_DESCRIPTOR, feature('feature_animated_avatar')),
		row('badge', PERK_PROFILE_BADGE_DESCRIPTOR, (tier) => badges[tier]),
	].filter(({values}) => values.free !== values.premium || values.premium !== values.ultra);
}

export const PlutoniumPagePlans = observer(function PlutoniumPagePlans({current}: {current: PlanTier}) {
	const {i18n} = useLingui();
	const names: Record<PlanTier, string> = {
		free: i18n._(FREE_COLUMN_DESCRIPTOR),
		premium: getPremiumProductName(),
		ultra: 'Ultra',
	};
	const renderValue = (value: PlanValue) => {
		if (typeof value === 'string') return value;
		const Icon = value ? CheckIcon : MinusIcon;
		return (
			<>
				<Icon
					weight="bold"
					className={clsx(styles.compareIcon, !value && styles.compareIconOff)}
					aria-hidden="true"
					data-flx="premium.plutonium-page.compare.icon"
				/>
				<span className={styles.srOnly} data-flx="premium.plutonium-page.compare.icon-text">
					{i18n._(value ? PLAN_INCLUDES_DESCRIPTOR : PLAN_LACKS_DESCRIPTOR)}
				</span>
			</>
		);
	};
	return (
		<section
			className={styles.section}
			aria-labelledby="plutonium-page-compare-heading"
			data-flx="premium.plutonium-page.compare"
		>
			<h2
				id="plutonium-page-compare-heading"
				className={styles.sectionHeading}
				data-flx="premium.plutonium-page.compare.title"
			>
				{i18n._(COMPARE_PLANS_DESCRIPTOR)}
			</h2>
			<div className={styles.compare} data-flx="premium.plutonium-page.compare.frame">
				<table className={styles.compareTable} data-flx="premium.plutonium-page.compare.table">
					<thead data-flx="premium.plutonium-page.compare.head">
						<tr data-flx="premium.plutonium-page.compare.head-row">
							<td data-flx="premium.plutonium-page.compare.corner" />
							{PLAN_TIERS.map((tier) => (
								<th
									key={tier}
									scope="col"
									className={clsx(tier === current && styles.compareCurrent)}
									data-flx="premium.plutonium-page.compare.plan"
								>
									{names[tier]}
									{tier === current && (
										<span className={styles.compareMark} data-flx="premium.plutonium-page.compare.your-plan">
											{i18n._(YOUR_PLAN_DESCRIPTOR)}
										</span>
									)}
								</th>
							))}
						</tr>
					</thead>
					<tbody data-flx="premium.plutonium-page.compare.body">
						{buildPlanRows(i18n).map((row) => (
							<tr key={row.id} data-flx="premium.plutonium-page.compare.row">
								<th scope="row" data-flx="premium.plutonium-page.compare.label">
									{i18n._(row.label)}
								</th>
								{PLAN_TIERS.map((tier) => (
									<td
										key={tier}
										className={clsx(
											tier === current && styles.compareCurrent,
											tier === 'ultra' && row.values.ultra !== row.values.premium && styles.compareBetter,
										)}
										data-flx="premium.plutonium-page.compare.value"
									>
										{renderValue(row.values[tier])}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</section>
	);
});
