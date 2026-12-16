import { Column, Entity, Index, JoinColumn, ManyToOne } from '@n8n/typeorm';

import { WithStringId } from './abstract-entity';
import type { CustomPropertyDefinition } from './custom-property-definition';

/** An option of a `single-select` or `multi-select` custom property. */
@Entity({ name: 'property_option' })
@Index('IDX_property_option_definitionId_labelKey', ['definitionId', 'labelKey'], {
	unique: true,
})
export class CustomPropertyOption extends WithStringId {
	@Column({ type: 'varchar', length: 36 })
	definitionId: string;

	@ManyToOne('CustomPropertyDefinition', 'options', { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'definitionId' })
	definition: CustomPropertyDefinition;

	@Column({ type: 'varchar', length: 128 })
	label: string;

	/** The lowercase `label`. It makes labels unique in a definition without regard to case. */
	@Column({ type: 'varchar', length: 128 })
	labelKey: string;

	@Column({ type: 'int' })
	position: number;
}
