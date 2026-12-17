import { NodeConnectionTypes } from 'n8n-workflow';

import { NODE_TYPE_DENYLIST } from './node-type-denylist';

export const AI_AGENT_NODE_TYPE = '@n8n/n8n-nodes-langchain.agent';

/** Versions before 3 run the agent loop inside the node, so engine v2 cannot spawn its tools. */
export const MIN_AI_AGENT_VERSION = 3;

export const TOOL_WORKFLOW_NODE_TYPE = '@n8n/n8n-nodes-langchain.toolWorkflow';

/**
 * The sub-node types that engine v2 runs, for each connection type. In an entry, `*`
 * matches any text. Every other sub-node is refused, whatever its package. Add a type
 * here in the PR that tests it on engine v2.
 */
export const SUPPORTED_SUB_NODE_TYPES: Readonly<Record<string, readonly string[]>> = {
	[NodeConnectionTypes.AiLanguageModel]: ['@n8n/n8n-nodes-langchain.lmChat*'],
	// Simple Memory (`memoryBufferWindow`) keeps its state in the process, and two rounds
	// of one conversation can run on different step workers.
	[NodeConnectionTypes.AiMemory]: [
		'@n8n/n8n-nodes-langchain.memoryMongoDbChat',
		'@n8n/n8n-nodes-langchain.memoryPostgresChat',
		'@n8n/n8n-nodes-langchain.memoryRedisChat',
	],
	[NodeConnectionTypes.AiOutputParser]: ['@n8n/n8n-nodes-langchain.outputParserStructured'],
	// Not here: the Call n8n Workflow tool (sub-workflow calls), the AI Agent tool (an
	// agent in an agent), the Vector Store tool and the vector stores as tools (their
	// own sub-nodes), and the deprecated HTTP Request tool of the langchain package.
	[NodeConnectionTypes.AiTool]: [
		'@n8n/n8n-nodes-langchain.mcpClientTool',
		'@n8n/n8n-nodes-langchain.mcpRegistryClientTool',
		'@n8n/n8n-nodes-langchain.toolCalculator',
		'@n8n/n8n-nodes-langchain.toolCode',
		'@n8n/n8n-nodes-langchain.toolSearXng',
		'@n8n/n8n-nodes-langchain.toolThink',
		'@n8n/n8n-nodes-langchain.toolWikipedia',
		'@n8n/n8n-nodes-langchain.toolWolframAlpha',
		// Every node of n8n-nodes-base that is `usableAsTool`, as a tool.
		'n8n-nodes-base.*Tool',
	],
};

/**
 * Types that match an entry of `SUPPORTED_SUB_NODE_TYPES`, but that engine v2 does not
 * run yet.
 */
const UNSUPPORTED_SUB_NODE_TYPES: readonly string[] = [
	// The human review tools wait for an approval. TODO(CET-1304).
	'n8n-nodes-base.*HitlTool',
];

function matchesType(nodeType: string, entry: string): boolean {
	const parts = entry.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
	return new RegExp(`^${parts.join('.*')}$`).test(nodeType);
}

const APP_TOOL_PATTERN = /^(n8n-nodes-base\.\w+)Tool$/;

/**
 * Reports whether the type is a node of n8n-nodes-base as a tool, and engine v2 does not
 * run that node (`node-type-denylist.ts`).
 */
function isToolOfDeniedNode(nodeType: string): boolean {
	const baseType = APP_TOOL_PATTERN.exec(nodeType)?.[1];
	return baseType !== undefined && NODE_TYPE_DENYLIST.some((entry) => entry.type === baseType);
}

function isSupportedType(nodeType: string, entries: readonly string[]): boolean {
	return (
		entries.some((entry) => matchesType(nodeType, entry)) &&
		!UNSUPPORTED_SUB_NODE_TYPES.some((entry) => matchesType(nodeType, entry)) &&
		!isToolOfDeniedNode(nodeType)
	);
}

/** Reports whether engine v2 runs a sub-node of this type on this connection type. */
export function isSupportedSubNodeType(nodeType: string, connectionType: string): boolean {
	return isSupportedType(nodeType, SUPPORTED_SUB_NODE_TYPES[connectionType] ?? []);
}

/**
 * Reports whether engine v2 runs this AI node type in some place of a workflow. This is a
 * type-only check: it does not look at the node version or at where the node connects.
 */
export function isSupportedAiNodeType(nodeType: string): boolean {
	return (
		nodeType === AI_AGENT_NODE_TYPE ||
		Object.values(SUPPORTED_SUB_NODE_TYPES).some((entries) => isSupportedType(nodeType, entries))
	);
}
