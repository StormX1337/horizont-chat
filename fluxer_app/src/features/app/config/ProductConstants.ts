// SPDX-License-Identifier: AGPL-3.0-or-later

export const UPSTREAM_PRODUCT_NAME = 'Fluxer';
const isHorizontDesktop = typeof location !== 'undefined' && location.protocol === 'fluxer-app:';
export const PRODUCT_NAME: string = isHorizontDesktop ? 'Horizont' : UPSTREAM_PRODUCT_NAME;
export const LOCKED_INSTANCE_HOST: string | null = isHorizontDesktop ? 'chat.horizontmc.eu' : null;
export const DEFAULT_PREMIUM_PRODUCT_NAME = 'Premium';
