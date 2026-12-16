import {
	createTestMigrationContext,
	initDbUpToMigration,
	runSingleMigration,
	type TestMigrationContext,
	undoLastSingleMigration,
} from '@n8n/backend-test-utils';
import { DbConnection } from '@n8n/db';
import { Container } from '@n8n/di';
import { DataSource } from '@n8n/typeorm';
import { randomUUID } from 'node:crypto';

const MIGRATION_NAME = 'CreateCustomPropertyTables1797422738673';
const TABLES = [
	'property_definition',
	'property_option',
	'workflow_property_value',
	'agent_property_value',
];

type Value = {
	optionId?: string | null;
	userId?: string | null;
	singleValueKey?: string | null;
};

describe('CreateCustomPropertyTables migration', () => {
	let dataSource: DataSource;

	beforeAll(async () => {
		const dbConnection = Container.get(DbConnection);
		await dbConnection.init();
		dataSource = Container.get(DataSource);
	});

	beforeEach(async () => {
		const context = createTestMigrationContext(dataSource);
		await context.queryRunner.clearDatabase();
		await context.queryRunner.release();
		await initDbUpToMigration(MIGRATION_NAME);
		await runSingleMigration(MIGRATION_NAME);
	});

	afterAll(async () => {
		await Container.get(DbConnection).close();
	});

	async function withContext(fn: (context: TestMigrationContext) => Promise<void>) {
		const context = createTestMigrationContext(dataSource);
		try {
			await fn(context);
		} finally {
			await context.queryRunner.release();
		}
	}

	const newId = () => randomUUID().slice(0, 16);

	async function insertWorkflow(context: TestMigrationContext) {
		const id = newId();
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('workflow_entity')} ("id", "name", "active", "nodes", "connections", "versionId", "triggerCount") VALUES (:id, 'wf', false, '[]', '{}', :versionId, 0)`,
			{ id, versionId: randomUUID() },
		);
		return id;
	}

	async function insertAgent(context: TestMigrationContext) {
		const projectId = newId();
		const identityId = randomUUID();
		const id = newId();
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('project')} ("id", "name", "type") VALUES (:id, 'p', 'team')`,
			{ id: projectId },
		);
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('user')} ("id", "kind", "roleSlug") VALUES (:id, 'service', :roleSlug)`,
			{ id: identityId, roleSlug: 'global:agent' },
		);
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('agents')} ("id", "name", "projectId", "identityId", "integrations", "tools", "skills") VALUES (:id, 'a', :projectId, :identityId, '[]', '{}', '{}')`,
			{ id, projectId, identityId },
		);
		return id;
	}

	async function insertUser(context: TestMigrationContext) {
		const id = randomUUID();
		const now = new Date();
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('user')} ("id", "email", "firstName", "lastName", "password", "createdAt", "updatedAt") VALUES (:id, :email, 'A', 'B', 'x', :now, :now)`,
			{ id, email: `${id}@example.com`, now },
		);
		return id;
	}

	async function insertDefinition(
		context: TestMigrationContext,
		{ key = `key_${newId()}`, type = 'single-select' }: { key?: string; type?: string } = {},
	) {
		const id = newId();
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('property_definition')} ("id", "key", "label", "type", "appliesTo") VALUES (:id, :key, 'Label', :type, '["workflow","agent"]')`,
			{ id, key, type },
		);
		return id;
	}

	async function insertOption(context: TestMigrationContext, definitionId: string, label: string) {
		const id = newId();
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName('property_option')} ("id", "definitionId", "label", "labelKey", "position") VALUES (:id, :definitionId, :label, :labelKey, 0)`,
			{ id, definitionId, label, labelKey: label.toLowerCase() },
		);
		return id;
	}

	async function insertValue(
		context: TestMigrationContext,
		table: 'workflow_property_value' | 'agent_property_value',
		resourceId: string,
		definitionId: string,
		{ optionId = null, userId = null, singleValueKey = null }: Value,
	) {
		const resourceColumn = table === 'workflow_property_value' ? 'workflowId' : 'agentId';
		await context.runQuery(
			`INSERT INTO ${context.escape.tableName(table)} ("id", "definitionId", "${resourceColumn}", "optionId", "userId", "singleValueKey") VALUES (:id, :definitionId, :resourceId, :optionId, :userId, :singleValueKey)`,
			{ id: newId(), definitionId, resourceId, optionId, userId, singleValueKey },
		);
	}

	async function countRows(context: TestMigrationContext, table: string) {
		const [{ count }] = await context.runQuery<Array<{ count: number | string }>>(
			`SELECT COUNT(*) AS "count" FROM ${context.escape.tableName(table)}`,
		);
		return Number(count);
	}

	it('rejects an uppercase key, a duplicate key and an unknown type', async () => {
		await withContext(async (context) => {
			await insertDefinition(context, { key: 'team' });

			await expect(insertDefinition(context, { key: 'team' })).rejects.toThrow();
			await expect(insertDefinition(context, { key: 'Team2' })).rejects.toThrow();
			await expect(insertDefinition(context, { type: 'text' })).rejects.toThrow();
		});
	});

	it('defaults required to false', async () => {
		await withContext(async (context) => {
			const id = await insertDefinition(context);
			const [row] = await context.runQuery<Array<{ required: boolean | number }>>(
				`SELECT "required" FROM ${context.escape.tableName('property_definition')} WHERE "id" = :id`,
				{ id },
			);
			expect(Boolean(row.required)).toBe(false);
		});
	});

	it('rejects a duplicate option label key in one definition', async () => {
		await withContext(async (context) => {
			const definitionId = await insertDefinition(context);
			await insertOption(context, definitionId, 'Finance');

			await expect(insertOption(context, definitionId, 'FINANCE')).rejects.toThrow();
			// Another definition can use the same label.
			await insertOption(context, await insertDefinition(context), 'Finance');
		});
	});

	it.each(['workflow_property_value', 'agent_property_value'] as const)(
		'%s: holds exactly one of option and user',
		async (table) => {
			await withContext(async (context) => {
				const resourceId =
					table === 'workflow_property_value'
						? await insertWorkflow(context)
						: await insertAgent(context);
				const definitionId = await insertDefinition(context);
				const optionId = await insertOption(context, definitionId, 'One');
				const userId = await insertUser(context);

				await expect(insertValue(context, table, resourceId, definitionId, {})).rejects.toThrow();
				await expect(
					insertValue(context, table, resourceId, definitionId, { optionId, userId }),
				).rejects.toThrow();

				await insertValue(context, table, resourceId, definitionId, { optionId });
				await insertValue(context, table, resourceId, definitionId, { userId });
				expect(await countRows(context, table)).toBe(2);
			});
		},
	);

	it.each(['workflow_property_value', 'agent_property_value'] as const)(
		'%s: permits one single value but many multi-select values',
		async (table) => {
			await withContext(async (context) => {
				const resourceId =
					table === 'workflow_property_value'
						? await insertWorkflow(context)
						: await insertAgent(context);
				const single = await insertDefinition(context);
				const first = await insertOption(context, single, 'First');
				const second = await insertOption(context, single, 'Second');
				const multi = await insertDefinition(context, { type: 'multi-select' });
				const a = await insertOption(context, multi, 'A');
				const b = await insertOption(context, multi, 'B');

				await insertValue(context, table, resourceId, single, {
					optionId: first,
					singleValueKey: single,
				});
				await expect(
					insertValue(context, table, resourceId, single, {
						optionId: second,
						singleValueKey: single,
					}),
				).rejects.toThrow();

				await insertValue(context, table, resourceId, multi, { optionId: a });
				await insertValue(context, table, resourceId, multi, { optionId: b });
				await expect(
					insertValue(context, table, resourceId, multi, { optionId: a }),
				).rejects.toThrow();
				expect(await countRows(context, table)).toBe(3);
			});
		},
	);

	it('deletes values with their option, definition, user and resource', async () => {
		await withContext(async (context) => {
			const workflowId = await insertWorkflow(context);
			const agentId = await insertAgent(context);
			const definitionId = await insertDefinition(context, { type: 'multi-select' });
			const kept = await insertOption(context, definitionId, 'Kept');
			const removed = await insertOption(context, definitionId, 'Removed');
			const userDefinitionId = await insertDefinition(context, { type: 'user' });
			const userId = await insertUser(context);

			await insertValue(context, 'workflow_property_value', workflowId, definitionId, {
				optionId: kept,
			});
			await insertValue(context, 'workflow_property_value', workflowId, definitionId, {
				optionId: removed,
			});
			await insertValue(context, 'agent_property_value', agentId, definitionId, {
				optionId: kept,
			});
			await insertValue(context, 'agent_property_value', agentId, userDefinitionId, {
				userId,
				singleValueKey: userDefinitionId,
			});

			await context.runQuery(
				`DELETE FROM ${context.escape.tableName('property_option')} WHERE "id" = :id`,
				{ id: removed },
			);
			expect(await countRows(context, 'workflow_property_value')).toBe(1);

			await context.runQuery(`DELETE FROM ${context.escape.tableName('user')} WHERE "id" = :id`, {
				id: userId,
			});
			expect(await countRows(context, 'agent_property_value')).toBe(1);

			await context.runQuery(
				`DELETE FROM ${context.escape.tableName('workflow_entity')} WHERE "id" = :id`,
				{ id: workflowId },
			);
			expect(await countRows(context, 'workflow_property_value')).toBe(0);

			await context.runQuery(
				`DELETE FROM ${context.escape.tableName('property_definition')} WHERE "id" = :id`,
				{ id: definitionId },
			);
			expect(await countRows(context, 'property_option')).toBe(0);
			expect(await countRows(context, 'agent_property_value')).toBe(0);
		});
	});

	it('drops the tables on rollback and creates them again', async () => {
		await undoLastSingleMigration();
		await withContext(async (context) => {
			for (const table of TABLES) {
				expect(await context.queryRunner.hasTable(`${context.tablePrefix}${table}`)).toBe(false);
			}
		});

		await runSingleMigration(MIGRATION_NAME);
		await withContext(async (context) => {
			for (const table of TABLES) {
				expect(await context.queryRunner.hasTable(`${context.tablePrefix}${table}`)).toBe(true);
			}
		});
	});
});
