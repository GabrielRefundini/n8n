import { Column, Entity, Index, OneToMany } from '@n8n/typeorm';

import { JsonColumn, WithTimestampsAndStringId } from './abstract-entity';
import type { CustomPropertyOption } from './custom-property-option';

export const customPropertyTypes = ['single-select', 'multi-select', 'user'] as const;

export type CustomPropertyType = (typeof customPropertyTypes)[number];

export const customPropertyResourceTypes = ['workflow', 'agent'] as const;

export type CustomPropertyResourceType = (typeof customPropertyResourceTypes)[number];

/**
 * A custom property that workflows, agents or both can have.
 *
 * - `key` is lowercase, unique and immutable. A check constraint makes sure that it is lowercase.
 * - `type` is immutable, because the value rules depend on it (see `singleValueKey` on the value entities).
 * - `appliesTo` selects the value tables that the property uses.
 */
@Entity({ name: 'property_definition' })
@Index('IDX_property_definition_key', ['key'], { unique: true })
export class CustomPropertyDefinition extends WithTimestampsAndStringId {
	@Column({ type: 'varchar', length: 64 })
	key: string;

	@Column({ type: 'varchar', length: 128 })
	label: string;

	@Column({ type: 'varchar', length: 32 })
	type: CustomPropertyType;

	@Column({ type: 'boolean', default: false })
	required: boolean;

	/** The resource types that the property applies to. Never empty. */
	@JsonColumn()
	appliesTo: CustomPropertyResourceType[];

	@OneToMany('CustomPropertyOption', 'definition')
	options: CustomPropertyOption[];
}
