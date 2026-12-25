// SPDX-License-Identifier: AGPL-3.0-or-later

import {ConfirmModal} from '@app/features/app/components/dialogs/ConfirmModal';
import {getPremiumProductName, getUltraProductName} from '@app/features/premium/utils/PremiumUtils';
import * as ModalCommands from '@app/features/ui/commands/ModalCommands';
import {modal} from '@app/features/ui/commands/ModalCommands';
import type {I18n} from '@lingui/core';
import {msg} from '@lingui/core/macro';

const UPGRADE_TIER_TITLE_DESCRIPTOR = msg({
	message: 'Upgrade to {planName}?',
	comment:
		'Billing confirmation title for moving an active subscription up to the Ultra tier. {planName} is the plan name.',
});
const DOWNGRADE_TIER_TITLE_DESCRIPTOR = msg({
	message: 'Switch to {planName}?',
	comment: 'Billing confirmation title for moving an active subscription down a tier. {planName} is the plan name.',
});
const UPGRADE_TIER_BODY_DESCRIPTOR = msg({
	message:
		'The upgrade starts now. You are charged today for the difference for the rest of your billing period, then {price} at each renewal.',
	comment:
		'Billing confirmation body for moving up to the Ultra tier. {price} is a localized currency amount for one billing period.',
});
const DOWNGRADE_TIER_BODY_DESCRIPTOR = msg({
	message: 'Nothing is charged today. You keep your current plan until the next renewal, which will cost {price}.',
	comment:
		'Billing confirmation body for moving down from the Ultra tier. {price} is a localized currency amount for one billing period.',
});
export const UPGRADE_TIER_DESCRIPTOR = msg({
	message: 'Upgrade to {planName}',
	comment: 'Billing button that moves an active subscription up to the Ultra tier. {planName} is the plan name.',
});
export const DOWNGRADE_TIER_DESCRIPTOR = msg({
	message: 'Switch to {planName}',
	comment: 'Billing button that moves an active subscription down a tier. {planName} is the plan name.',
});
const NOT_NOW_DESCRIPTOR = msg({
	message: 'Not now',
	comment: 'Button that cancels a subscription billing change.',
});

interface TierChange {
	tier: 'plus' | 'ultra';
	price: string;
	onConfirm: () => Promise<void>;
}

export function openTierChangeModal(i18n: I18n, {tier, price, onConfirm}: TierChange): void {
	const upgrading = tier === 'ultra';
	const planName = upgrading ? getUltraProductName() : getPremiumProductName();
	ModalCommands.push(
		modal(() => (
			<ConfirmModal
				title={i18n._(upgrading ? UPGRADE_TIER_TITLE_DESCRIPTOR : DOWNGRADE_TIER_TITLE_DESCRIPTOR, {planName})}
				description={i18n._(upgrading ? UPGRADE_TIER_BODY_DESCRIPTOR : DOWNGRADE_TIER_BODY_DESCRIPTOR, {price})}
				primaryText={i18n._(upgrading ? UPGRADE_TIER_DESCRIPTOR : DOWNGRADE_TIER_DESCRIPTOR, {planName})}
				primaryVariant="primary"
				secondaryText={i18n._(NOT_NOW_DESCRIPTOR)}
				onPrimary={onConfirm}
				data-flx="app.plutonium.tier-change-modal.confirm-modal"
			/>
		)),
	);
}
