import type { ModuleInterface } from '@n8n/decorators';
import { BackendModule } from '@n8n/decorators';

import { isCustomPropertiesFeatureEnabled } from './custom-properties-flag';

/**
 * Custom properties for workflows and agents. The tables are in `@n8n/db`,
 * because the workflow list filter in `@n8n/db` reads them.
 */
@BackendModule({ name: 'custom-properties', instanceTypes: ['main'] })
export class CustomPropertiesModule implements ModuleInterface {
	// No `init()` yet. When routes and services come, `init()` must return first
	// when `isCustomPropertiesFeatureEnabled()` is false, like the service accounts module.

	async settings() {
		return { enabled: isCustomPropertiesFeatureEnabled() };
	}
}
