import { ModuleMetadata } from '@n8n/decorators';
import { Container } from '@n8n/di';

import { CustomPropertiesModule } from '../custom-properties.module';

describe('CustomPropertiesModule', () => {
	const originalValue = process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES;

	afterEach(() => {
		if (originalValue === undefined) delete process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES;
		else process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES = originalValue;
	});

	it('registers the module entrypoint for main instances only', () => {
		const entry = Container.get(ModuleMetadata).get('custom-properties');

		expect(entry?.class).toBe(CustomPropertiesModule);
		expect(entry?.instanceTypes).toEqual(['main']);
	});

	describe('settings()', () => {
		it('reports the feature as off when the variable is not set', async () => {
			delete process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES;

			expect(await new CustomPropertiesModule().settings()).toEqual({ enabled: false });
		});

		it('reports the feature as on when the variable is true', async () => {
			process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES = 'true';

			expect(await new CustomPropertiesModule().settings()).toEqual({ enabled: true });
		});

		it.each(['false', '1', 'TRUE', ''])(
			'reports the feature as off when the variable is %j',
			async (value) => {
				process.env.N8N_ENV_FEAT_CUSTOM_PROPERTIES = value;

				expect(await new CustomPropertiesModule().settings()).toEqual({ enabled: false });
			},
		);
	});
});
