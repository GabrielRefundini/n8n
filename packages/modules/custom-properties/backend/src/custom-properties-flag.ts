import { isEnvFeatureEnabled } from '@n8n/backend-common';

/**
 * Whether the custom properties feature is on. This is the one switch for the
 * feature: each backend entry checks it, and the UI reads the result from the
 * module settings, so the API and the UI always agree.
 *
 * Off by default. Set `N8N_ENV_FEAT_CUSTOM_PROPERTIES=true` to turn it on. The
 * flag is temporary, so it is an `N8N_ENV_FEAT_` variable and not a documented
 * `@Env` setting.
 */
export function isCustomPropertiesFeatureEnabled(): boolean {
	return isEnvFeatureEnabled('N8N_ENV_FEAT_CUSTOM_PROPERTIES');
}
