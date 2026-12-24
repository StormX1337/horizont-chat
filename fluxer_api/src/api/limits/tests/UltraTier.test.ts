// SPDX-License-Identifier: AGPL-3.0-or-later

import {createDefaultLimitConfig, sanitizeLimitConfigForInstance} from '@app/api/constants/LimitConfig';
import {resolveEffectiveUserTraits} from '@app/api/limits/EffectiveUserTraits';
import {PremiumFlags} from '@fluxer/constants/src/UserConstants';
import {describe, expect, test} from 'vitest';

describe('Ultra tier', () => {
	test('the trait needs active premium and the flag', () => {
		expect([...resolveEffectiveUserTraits(new Set(), true, PremiumFlags.ULTRA)]).toEqual(
			expect.arrayContaining(['premium', 'ultra']),
		);
		expect([...resolveEffectiveUserTraits(new Set(), true, 0)]).not.toContain('ultra');
		expect([...resolveEffectiveUserTraits(new Set(), false, PremiumFlags.ULTRA)]).not.toContain('ultra');
	});

	test('the rule exists only on self-hosted instances that sell premium', () => {
		const ids = (selfHosted: boolean, premiumMode: 'mirror' | 'everyone') =>
			createDefaultLimitConfig({selfHosted, premiumMode}).rules.map((rule) => rule.id);
		expect(ids(true, 'mirror')).toContain('ultra');
		expect(ids(true, 'everyone')).not.toContain('ultra');
		expect(ids(false, 'mirror')).not.toContain('ultra');
		const hidden = sanitizeLimitConfigForInstance(createDefaultLimitConfig({selfHosted: true, premiumMode: 'mirror'}), {
			selfHosted: true,
			premiumMode: 'everyone',
		});
		expect(hidden.traitDefinitions).toEqual([]);
		expect(hidden.rules.map((rule) => rule.id)).not.toContain('ultra');
	});
});
