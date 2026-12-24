// SPDX-License-Identifier: AGPL-3.0-or-later

import {Config} from '@app/api/Config';
import {PremiumFlags} from '@fluxer/constants/src/UserConstants';

const PREMIUM_TRAIT = 'premium';
const ULTRA_TRAIT = 'ultra';

export function resolveEffectiveUserTraits(
	storedTraits: Iterable<string> | null | undefined,
	isPremium: boolean,
	premiumFlags = 0,
): Set<string> {
	const traits = new Set<string>();
	for (const trait of storedTraits ?? []) {
		const normalized = trait.trim().toLowerCase();
		if (!normalized || (normalized === PREMIUM_TRAIT && !Config.instance.selfHosted)) continue;
		traits.add(normalized);
	}
	if (isPremium) traits.add(PREMIUM_TRAIT);
	if (isPremium && (premiumFlags & PremiumFlags.ULTRA) !== 0) traits.add(ULTRA_TRAIT);
	return traits;
}
