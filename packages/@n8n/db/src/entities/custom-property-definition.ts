import { Column, Entity, Index, OneToMany } from '@n8n/typeorm';

import { JsonColumn, WithTimestampsAndStringId } from './abstract-entity';
import type { CustomPropertyOption } from './custom-property-option';

export const customPropertyTypes = ['single-select', 'multi-select', 'user'] as const;

export type CustomPropertyType = (typeof customPropertyTypes)[number];

export const customPropertyResourceTypes = ['workflow', 'agent'] as const;

export type CustomPropertyResourceType = (typeof customPropertyResourceTypes)[number];

@Entity({ name: 'property_definition' })
@Index('IDX_property_definition_key', ['key'], { unique: true })
export class CustomPropertyDefinition extends WithTimestampsAndStringId {
	/** Lowercase and immutable. */
	@Column({ type: 'varchar', length: 64 })
	key: string;

	@Column({ type: 'varchar', length: 128 })
	label: string;

	/** Immutable, because `singleValueKey` on the value rows depends on it. */
	@Column({ type: 'varchar', length: 32 })
	type: CustomPropertyType;

	@Column({ type: 'boolean', default: false })
	required: boolean;

	/** Never empty. */
	@JsonColumn()
	appliesTo: CustomPropertyResourceType[];

	@OneToMany('CustomPropertyOption', 'definition')
	options: CustomPropertyOption[];
}
