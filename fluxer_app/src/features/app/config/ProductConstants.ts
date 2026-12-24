// SPDX-License-Identifier: AGPL-3.0-or-later

export const UPSTREAM_PRODUCT_NAME = 'Fluxer';
export const PRODUCT_NAME: string =
	typeof location !== 'undefined' && location.protocol === 'fluxer-app:' ? 'Horizont' : UPSTREAM_PRODUCT_NAME;
export const DEFAULT_PREMIUM_PRODUCT_NAME = 'Premium';
