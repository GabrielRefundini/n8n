import type { MigrationContext, ReversibleMigration } from '../migration-types';

const definitionTable = 'property_definition';
const optionTable = 'property_option';

/** The value tables, with the resource that each one references and a short name for constraint names. */
const valueTables = [
	{
		tableName: 'workflow_property_value',
		shortName: 'wf_prop_value',
		resourceColumn: 'workflowId',
		resourceTable: 'workflow_entity',
	},
	{
		tableName: 'agent_property_value',
		shortName: 'agent_prop_value',
		resourceColumn: 'agentId',
		resourceTable: 'agents',
	},
] as const;

/**
 * Custom properties of workflows and agents.
 *
 * A definition (`property_definition`) has options (`property_option`). Each
 * value table holds one value in each row: an option (`optionId`) or a user
 * (`userId`). A check constraint permits exactly one of the two columns.
 *
 * `singleValueKey` is the definition id for `single-select` and `user` values,
 * and NULL for `multi-select` values. With the unique index on
 * `(singleValueKey, <resource id>)`, the database permits only one value for
 * each single-value definition and resource. NULL values do not collide.
 *
 * All foreign keys cascade: a delete of a definition, an option, a user or a
 * resource removes the values that reference it.
 */
export class CreateCustomPropertyTables1797422738673 implements ReversibleMigration {
	async up({
		schemaBuilder: { createTable, createIndex, column },
		escape,
		tablePrefix,
	}: MigrationContext) {
		const key = escape.columnName('key');

		await createTable(definitionTable)
			.withColumns(
				column('id').varchar(36).primary,
				column('key')
					.varchar(64)
					.notNull.comment('Stable key of the property: lowercase, unique and immutable'),
				column('label').varchar(128).notNull.comment('Display name of the property'),
				column('type')
					.varchar(32)
					.notNull.withEnumCheck(['single-select', 'multi-select', 'user'])
					.comment('Value type of the property. Immutable, because the value rules depend on it'),
				column('required')
					.bool.notNull.default(false)
					.comment('Whether each resource that the property applies to must have a value'),
				column('appliesTo').json.notNull.comment(
					'Resource types that the property applies to, as a JSON array of "workflow" and "agent"',
				),
			)
			.withTimestamps.withCheck(
				`CHK_${tablePrefix}${definitionTable}_key`,
				`${key} = LOWER(${key})`,
			);
		await createIndex(definitionTable, ['key'], true, `IDX_${tablePrefix}${definitionTable}_key`);

		await createTable(optionTable)
			.withColumns(
				column('id').varchar(36).primary,
				column('definitionId').varchar(36).notNull,
				column('label').varchar(128).notNull.comment('Display name of the option'),
				column('labelKey')
					.varchar(128)
					.notNull.comment(
						'Lowercase label, for a case-insensitive unique label in each definition',
					),
				column('position').int.notNull.comment('Sort order of the option in its definition'),
			)
			.withForeignKey('definitionId', {
				tableName: definitionTable,
				columnName: 'id',
				onDelete: 'CASCADE',
				name: `FK_${tablePrefix}${optionTable}_definitionId`,
			});
		// Also serves the definition delete cascade, because `definitionId` leads.
		await createIndex(
			optionTable,
			['definitionId', 'labelKey'],
			true,
			`IDX_${tablePrefix}${optionTable}_definitionId_labelKey`,
		);

		for (const { tableName, shortName, resourceColumn, resourceTable } of valueTables) {
			const optionId = escape.columnName('optionId');
			const userId = escape.columnName('userId');

			await createTable(tableName)
				.withColumns(
					column('id').varchar(36).primary,
					column('definitionId').varchar(36).notNull,
					column(resourceColumn).varchar(36).notNull,
					column('optionId')
						.varchar(36)
						.comment('The option of a single-select or multi-select value, else NULL'),
					column('userId').uuid.comment('The user of a user value, else NULL'),
					column('singleValueKey')
						.varchar(36)
						.comment(
							'The definition id for a single-select or user value, NULL for a multi-select value',
						),
				)
				.withCheck(
					`CHK_${tablePrefix}${shortName}_one_value`,
					`(${optionId} IS NOT NULL AND ${userId} IS NULL) OR (${optionId} IS NULL AND ${userId} IS NOT NULL)`,
				)
				.withForeignKey('definitionId', {
					tableName: definitionTable,
					columnName: 'id',
					onDelete: 'CASCADE',
					name: `FK_${tablePrefix}${shortName}_definitionId`,
				})
				.withForeignKey(resourceColumn, {
					tableName: resourceTable,
					columnName: 'id',
					onDelete: 'CASCADE',
					name: `FK_${tablePrefix}${shortName}_${resourceColumn}`,
				})
				.withForeignKey('optionId', {
					tableName: optionTable,
					columnName: 'id',
					onDelete: 'CASCADE',
					name: `FK_${tablePrefix}${shortName}_optionId`,
				})
				.withForeignKey('userId', {
					tableName: 'user',
					columnName: 'id',
					onDelete: 'CASCADE',
					name: `FK_${tablePrefix}${shortName}_userId`,
				});

			// Option values: no duplicate option for a resource, and the filter by option.
			// Also serves the definition delete cascade, because `definitionId` leads.
			await createIndex(
				tableName,
				['definitionId', 'optionId', resourceColumn],
				true,
				`IDX_${tablePrefix}${shortName}_def_option_resource`,
			);
			// User values: no duplicate user for a resource, and the filter by user.
			await createIndex(
				tableName,
				['definitionId', 'userId', resourceColumn],
				true,
				`IDX_${tablePrefix}${shortName}_def_user_resource`,
			);
			// One value for each single-value definition and resource.
			await createIndex(
				tableName,
				['singleValueKey', resourceColumn],
				true,
				`IDX_${tablePrefix}${shortName}_single_value_resource`,
			);
			// The option delete cascade.
			await createIndex(tableName, ['optionId'], false, `IDX_${tablePrefix}${shortName}_optionId`);
			// The load of the values of a resource, and the resource delete cascade.
			await createIndex(
				tableName,
				[resourceColumn],
				false,
				`IDX_${tablePrefix}${shortName}_${resourceColumn}`,
			);
		}
	}

	async down({ schemaBuilder: { dropTable } }: MigrationContext) {
		for (const { tableName } of valueTables) {
			await dropTable(tableName);
		}
		await dropTable(optionTable);
		await dropTable(definitionTable);
	}
}
