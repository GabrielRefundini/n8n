import { Column, Entity, Index, JoinColumn, ManyToOne } from '@n8n/typeorm';

import { WithStringId } from './abstract-entity';
import type { CustomPropertyDefinition } from './custom-property-definition';
import type { CustomPropertyOption } from './custom-property-option';
import type { User } from './user';

/**
 * One custom property value of an agent.
 *
 * Exactly one of `optionId` and `userId` is set. A check constraint enforces this.
 *
 * `singleValueKey` is the definition id for `single-select` and `user` values, and
 * NULL for `multi-select` values. The unique index on `(singleValueKey, agentId)`
 * then permits only one value for each single-value property of an agent. The
 * services set this column; the database does not compute it.
 */
@Entity({ name: 'agent_property_value' })
@Index('IDX_agent_prop_value_def_option_resource', ['definitionId', 'optionId', 'agentId'], {
	unique: true,
})
@Index('IDX_agent_prop_value_def_user_resource', ['definitionId', 'userId', 'agentId'], {
	unique: true,
})
@Index('IDX_agent_prop_value_single_value_resource', ['singleValueKey', 'agentId'], {
	unique: true,
})
@Index('IDX_agent_prop_value_optionId', ['optionId'])
@Index('IDX_agent_prop_value_agentId', ['agentId'])
export class AgentCustomPropertyValue extends WithStringId {
	@Column({ type: 'varchar', length: 36 })
	definitionId: string;

	@ManyToOne('CustomPropertyDefinition', { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'definitionId' })
	definition: CustomPropertyDefinition;

	/**
	 * Plain column, no relation to the `Agent` entity: `Agent` lives in
	 * `packages/cli`, and a cross-package relation target breaks `@n8n/db`-only
	 * test data sources. The migration adds the foreign key to `agents(id)`.
	 */
	@Column({ type: 'varchar', length: 36 })
	agentId: string;

	@Column({ type: 'varchar', length: 36, nullable: true })
	optionId: string | null;

	@ManyToOne('CustomPropertyOption', { onDelete: 'CASCADE', nullable: true })
	@JoinColumn({ name: 'optionId' })
	option: CustomPropertyOption | null;

	@Column({ type: 'uuid', nullable: true })
	userId: string | null;

	@ManyToOne('User', { onDelete: 'CASCADE', nullable: true })
	@JoinColumn({ name: 'userId' })
	user: User | null;

	@Column({ type: 'varchar', length: 36, nullable: true })
	singleValueKey: string | null;
}
