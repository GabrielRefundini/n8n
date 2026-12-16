import { Column, Entity, Index, JoinColumn, ManyToOne } from '@n8n/typeorm';

import { WithStringId } from './abstract-entity';
import type { CustomPropertyDefinition } from './custom-property-definition';
import type { CustomPropertyOption } from './custom-property-option';
import type { User } from './user';
import type { WorkflowEntity } from './workflow-entity';

/**
 * One custom property value of a workflow.
 *
 * Exactly one of `optionId` and `userId` is set. A check constraint enforces this.
 *
 * `singleValueKey` is the definition id for `single-select` and `user` values, and
 * NULL for `multi-select` values. The unique index on `(singleValueKey, workflowId)`
 * then permits only one value for each single-value property of a workflow. The
 * services set this column; the database does not compute it.
 */
@Entity({ name: 'workflow_property_value' })
@Index('IDX_wf_prop_value_def_option_resource', ['definitionId', 'optionId', 'workflowId'], {
	unique: true,
})
@Index('IDX_wf_prop_value_def_user_resource', ['definitionId', 'userId', 'workflowId'], {
	unique: true,
})
@Index('IDX_wf_prop_value_single_value_resource', ['singleValueKey', 'workflowId'], {
	unique: true,
})
@Index('IDX_wf_prop_value_optionId', ['optionId'])
@Index('IDX_wf_prop_value_workflowId', ['workflowId'])
export class WorkflowCustomPropertyValue extends WithStringId {
	@Column({ type: 'varchar', length: 36 })
	definitionId: string;

	@ManyToOne('CustomPropertyDefinition', { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'definitionId' })
	definition: CustomPropertyDefinition;

	@Column({ type: 'varchar', length: 36 })
	workflowId: string;

	@ManyToOne('WorkflowEntity', { onDelete: 'CASCADE' })
	@JoinColumn({ name: 'workflowId' })
	workflow: WorkflowEntity;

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
