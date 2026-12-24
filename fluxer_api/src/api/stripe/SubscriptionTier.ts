// SPDX-License-Identifier: AGPL-3.0-or-later

import {getProductRegistry, type ProductInfo, type SubscriptionTier} from '@app/api/stripe/ProductRegistry';
import {canProvisionPremiumFromSubscriptionStatus} from '@app/api/stripe/StripeSubscriptionAccessPolicy';
import {getPrimarySubscriptionItem} from '@app/api/stripe/StripeSubscriptionPeriod';
import {PremiumFlags} from '@fluxer/constants/src/UserConstants';
import type Stripe from 'stripe';

interface ProductLookup {
	getProduct(priceId: string): ProductInfo | null;
}

export function getProductTier(product: ProductInfo | null): SubscriptionTier | null {
	return product && !product.isGift ? (product.tier ?? 'plus') : null;
}

export function resolveSubscriptionTier(
	subscription: Stripe.Subscription,
	products: ProductLookup = getProductRegistry(),
): SubscriptionTier | null {
	const priceId = getPrimarySubscriptionItem(subscription)?.price?.id;
	return priceId ? getProductTier(products.getProduct(priceId)) : null;
}

export function applyTierFlag(premiumFlags: number, tier: SubscriptionTier | null): number {
	if (tier === null) return premiumFlags;
	return tier === 'ultra' ? premiumFlags | PremiumFlags.ULTRA : premiumFlags & ~PremiumFlags.ULTRA;
}

export function applyPaidSubscriptionTier(
	premiumFlags: number,
	subscription: Stripe.Subscription,
	products?: ProductLookup,
): number {
	if (!canProvisionPremiumFromSubscriptionStatus(subscription.status)) return premiumFlags;
	return applyTierFlag(premiumFlags, resolveSubscriptionTier(subscription, products));
}
