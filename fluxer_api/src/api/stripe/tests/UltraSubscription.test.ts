// SPDX-License-Identifier: AGPL-3.0-or-later

import {createTestAccount, setUserACLs} from '@app/api/auth/tests/AuthTestUtils';
import {createUserID} from '@app/api/BrandedTypes';
import {Config} from '@app/api/Config';
import {setCachedInstancePremiumMode} from '@app/api/limits/InstancePremiumModeCache';
import {getInstanceConfigRepository, getLimitConfigService} from '@app/api/middleware/ServiceSingletons';
import {ProductRegistry} from '@app/api/stripe/ProductRegistry';
import {applyPaidSubscriptionTier, applyTierFlag} from '@app/api/stripe/SubscriptionTier';
import {sendStripeWebhook, setupSyncStripeWebhookWorker} from '@app/api/stripe/tests/StripeWebhookTestUtils';
import {type ApiTestHarness, createApiTestHarness} from '@app/api/test/ApiTestHarness';
import {createPwnedPasswordsRangeHandler} from '@app/api/test/msw/handlers/PwnedPasswordsHandlers';
import {
	createStripeApiHandlers,
	createSubscriptionDeletedEvent,
	createSubscriptionUpdatedEvent,
	type StripeApiHandlers,
} from '@app/api/test/msw/handlers/StripeApiHandlers';
import {server} from '@app/api/test/msw/server';
import {createBuilder} from '@app/api/test/TestRequestBuilder';
import {UserRepository} from '@app/api/user/repositories/UserRepository';
import {AdminACLs} from '@fluxer/constants/src/AdminACLs';
import {PremiumFlags, UserPremiumTypes} from '@fluxer/constants/src/UserConstants';
import type Stripe from 'stripe';
import {afterAll, beforeAll, beforeEach, describe, expect, test} from 'vitest';

const PRICES = {
	monthly_usd: 'price_monthly_usd',
	yearly_usd: 'price_yearly_usd',
	ultra_monthly_usd: 'price_ultra_monthly_usd',
	ultra_yearly_usd: 'price_ultra_yearly_usd',
};
const DAY = 24 * 60 * 60;
const SUB = 'sub_test_ultra';

describe('Ultra subscriptions', () => {
	let harness: ApiTestHarness;
	let stripe: StripeApiHandlers;
	let users: UserRepository;
	let originalPrices: typeof Config.stripe.prices | undefined;
	let originalWebhookSecret: string | undefined;
	beforeAll(async () => {
		harness = await createApiTestHarness();
		setupSyncStripeWebhookWorker();
		originalPrices = Config.stripe.prices;
		originalWebhookSecret = Config.stripe.webhookSecret;
		Config.stripe.prices = PRICES;
		Config.stripe.webhookSecret = 'whsec_test_secret';
		users = new UserRepository();
	});
	afterAll(async () => {
		await harness.shutdown();
		Config.stripe.prices = originalPrices;
		Config.stripe.webhookSecret = originalWebhookSecret;
	});
	beforeEach(async () => {
		await harness.resetData();
	});

	async function subscriber(options: {
		price: string;
		interval?: 'month' | 'year';
		status?: 'active' | 'trialing' | 'past_due';
		trialEnd?: number;
		ultra?: boolean;
	}) {
		const interval = options.interval ?? 'month';
		const start = Math.floor(Date.now() / 1000) - 3 * DAY;
		const end = start + (interval === 'year' ? 365 : 30) * DAY;
		stripe = createStripeApiHandlers({
			subscriptions: {
				[SUB]: {
					price_id: options.price,
					interval,
					item_id: 'si_ultra',
					current_period_start: start,
					current_period_end: end,
					status: options.status ?? 'active',
					trial_end: options.trialEnd ?? null,
				},
			},
		});
		server.use(...stripe.handlers, createPwnedPasswordsRangeHandler());
		const account = await createTestAccount(harness);
		const userId = createUserID(BigInt(account.userId));
		await users.patchUpsert(
			userId,
			{
				premium_type: UserPremiumTypes.SUBSCRIPTION,
				premium_since: new Date(),
				premium_until: new Date(end * 1000),
				premium_billing_cycle: interval === 'year' ? 'yearly' : 'monthly',
				stripe_subscription_id: SUB,
				stripe_customer_id: 'cus_test_1',
				premium_flags: options.ultra ? PremiumFlags.ULTRA : 0,
			},
			(await users.findUnique(userId))!.toRow(),
		);
		const change = (body: Record<string, string>, status = 204) =>
			createBuilder(harness, account.token).post('/premium/change-subscription').body(body).expect(status).execute();
		const isUltra = async () => ((await users.findUnique(userId))!.premiumFlags & PremiumFlags.ULTRA) !== 0;
		const load = async () => (await users.findUnique(userId))!;
		return {change, isUltra, end, load, token: account.token};
	}

	const immediate = () =>
		stripe.spies.updatedSubscriptions.filter((update) => update.params.proration_behavior === 'always_invoice');
	const scheduledPrice = () => stripe.spies.updatedSubscriptionSchedules.at(-1)?.params.phases?.[1]?.items?.[0]?.price;

	test('upgrades at once and charges the difference', async () => {
		const user = await subscriber({price: PRICES.monthly_usd});
		await user.change({billing_cycle: 'monthly', tier: 'ultra'});
		expect(immediate()).toHaveLength(1);
		expect(immediate()[0]?.params.payment_behavior).toBe('error_if_incomplete');
		expect(immediate()[0]?.params.items).toEqual([{id: 'si_ultra', price: PRICES.ultra_monthly_usd, quantity: '1'}]);
		expect(await user.isUltra()).toBe(true);
	});

	test('upgrades a yearly subscription at once', async () => {
		const user = await subscriber({price: PRICES.yearly_usd, interval: 'year'});
		await user.change({billing_cycle: 'yearly', tier: 'ultra'});
		expect(immediate()[0]?.params.items).toMatchObject([{price: PRICES.ultra_yearly_usd}]);
		expect(await user.isUltra()).toBe(true);
	});

	test('releases a scheduled change before an upgrade', async () => {
		const user = await subscriber({price: PRICES.monthly_usd});
		await user.change({billing_cycle: 'yearly', effective_at: 'period_end'});
		await user.change({billing_cycle: 'monthly', tier: 'ultra'});
		expect(stripe.spies.releasedSubscriptionSchedules).toHaveLength(1);
		expect(immediate()).toHaveLength(1);
		expect(await user.isUltra()).toBe(true);
	});

	test('does not give Ultra away during gift time', async () => {
		const user = await subscriber({
			price: PRICES.monthly_usd,
			status: 'trialing',
			trialEnd: Math.floor(Date.now() / 1000) + 20 * DAY,
		});
		await user.change({billing_cycle: 'monthly', tier: 'ultra'});
		expect(immediate()).toHaveLength(0);
		expect(scheduledPrice()).toBe(PRICES.ultra_monthly_usd);
		expect(await user.isUltra()).toBe(false);
	});

	test('gift time does not make a running Ultra subscription free', async () => {
		const selfHosted = Config.instance.selfHosted;
		Config.instance.selfHosted = true;
		try {
			await getInstanceConfigRepository().setAppPublicConfig({setup: {configured: true}});
			await getLimitConfigService().updatePolicyConfig({premium_mode: 'mirror'});
			setCachedInstancePremiumMode('mirror');
			const user = await subscriber({price: PRICES.ultra_monthly_usd, ultra: true});
			const admin = await setUserACLs(harness, await createTestAccount(harness), [
				AdminACLs.AUTHENTICATE,
				AdminACLs.GIFT_CODES_GENERATE,
			]);
			const {codes} = await createBuilder<{codes: Array<string>}>(harness, admin.token)
				.post('/admin/gift-codes')
				.body({count: 1, duration_type: 'months', duration_quantity: 1})
				.execute();
			await createBuilder(harness, user.token)
				.post(`/gifts/${codes[0]?.split('/').pop()}/redeem`)
				.expect(204)
				.execute();
			expect(stripe.spies.updatedSubscriptions).toHaveLength(0);
			const after = await user.load();
			expect(after.premiumGiftExtensionEndsAt!.getTime()).toBeGreaterThan(user.end * 1000);
			expect(await user.isUltra()).toBe(true);
		} finally {
			Config.instance.selfHosted = selfHosted;
			setCachedInstancePremiumMode('everyone');
		}
	});

	test('refuses to upgrade an unpaid subscription', async () => {
		const user = await subscriber({price: PRICES.monthly_usd, status: 'past_due'});
		await user.change({billing_cycle: 'monthly', tier: 'ultra'}, 400);
		expect(immediate()).toHaveLength(0);
		expect(await user.isUltra()).toBe(false);
	});

	test('keeps Ultra until the paid period ends when moving down', async () => {
		const user = await subscriber({price: PRICES.ultra_monthly_usd, ultra: true});
		await user.change({billing_cycle: 'monthly', tier: 'plus', effective_at: 'now'});
		expect(immediate()).toHaveLength(0);
		expect(scheduledPrice()).toBe(PRICES.monthly_usd);
		expect(await user.isUltra()).toBe(true);
	});

	test('a billing cycle change keeps the tier', async () => {
		const user = await subscriber({price: PRICES.ultra_monthly_usd, ultra: true});
		await user.change({billing_cycle: 'yearly', effective_at: 'period_end'});
		expect(scheduledPrice()).toBe(PRICES.ultra_yearly_usd);
	});

	test('webhooks set the tier from the price and clear it when the subscription ends', async () => {
		const user = await subscriber({price: PRICES.ultra_monthly_usd});
		const updated = createSubscriptionUpdatedEvent({subscriptionId: SUB});
		const object = updated.data.object as Record<string, unknown>;
		object['items'] = {
			data: [
				{
					id: 'si_ultra',
					current_period_end: user.end,
					price: {id: PRICES.ultra_monthly_usd, currency: 'usd', recurring: {interval: 'month', interval_count: 1}},
				},
			],
		};
		await sendStripeWebhook(harness, updated);
		expect(await user.isUltra()).toBe(true);
		await sendStripeWebhook(harness, createSubscriptionDeletedEvent({subscriptionId: SUB}));
		expect(await user.isUltra()).toBe(false);
	});

	test('unknown prices and unpaid subscriptions leave the flag alone', () => {
		const products = new ProductRegistry();
		const subscription = (price: string, status: string) =>
			({status, items: {data: [{price: {id: price}}]}}) as unknown as Stripe.Subscription;
		expect(applyPaidSubscriptionTier(0, subscription(PRICES.ultra_yearly_usd, 'active'), products)).toBe(
			PremiumFlags.ULTRA,
		);
		expect(applyPaidSubscriptionTier(0, subscription(PRICES.ultra_yearly_usd, 'incomplete'), products)).toBe(0);
		expect(applyPaidSubscriptionTier(PremiumFlags.ULTRA, subscription('price_other', 'active'), products)).toBe(
			PremiumFlags.ULTRA,
		);
		expect(applyTierFlag(PremiumFlags.ULTRA | 1, 'plus')).toBe(1);
	});
});
