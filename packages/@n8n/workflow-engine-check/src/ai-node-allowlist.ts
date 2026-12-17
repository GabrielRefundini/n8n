import { NodeConnectionTypes } from 'n8n-workflow';

export const AI_AGENT_NODE_TYPE = '@n8n/n8n-nodes-langchain.agent';

/** Versions before 3 run the agent loop inside the node, so engine v2 cannot spawn its tools. */
export const MIN_AI_AGENT_VERSION = 3;

export const TOOL_WORKFLOW_NODE_TYPE = '@n8n/n8n-nodes-langchain.toolWorkflow';

/** An AI Agent as a tool. It declares its own tool calls like the AI Agent, from the same version. */
export const AGENT_TOOL_NODE_TYPE = '@n8n/n8n-nodes-langchain.agentTool';

/**
 * The approval tools: the send-and-wait nodes as tools that gate the tools behind them.
 * They all wait through the same send-and-wait code. The Chat approval tool is not here,
 * because engine v2 cannot send a chat reply to a step yet (CET-1187).
 */
const APPROVAL_TOOL_NODE_TYPES = [
	'n8n-nodes-base.discordHitlTool',
	'n8n-nodes-base.emailSendHitlTool',
	'n8n-nodes-base.gmailHitlTool',
	'n8n-nodes-base.googleChatHitlTool',
	'n8n-nodes-base.microsoftOutlookHitlTool',
	'n8n-nodes-base.microsoftTeamsHitlTool',
	'n8n-nodes-base.slackHitlTool',
	'n8n-nodes-base.telegramHitlTool',
	'n8n-nodes-base.whatsAppHitlTool',
];

/**
 * The sub-node types that engine v2 runs, for each connection type. An entry that ends
 * in `*` is a prefix. Every other sub-node is refused, whatever its package. Add a type
 * here in the PR that tests it on engine v2.
 */
export const SUPPORTED_SUB_NODE_TYPES: Readonly<Record<string, readonly string[]>> = {
	[NodeConnectionTypes.AiLanguageModel]: ['@n8n/n8n-nodes-langchain.lmChat*'],
	[NodeConnectionTypes.AiTool]: [
		'@n8n/n8n-nodes-langchain.toolCalculator',
		'n8n-nodes-base.httpRequestTool',
		AGENT_TOOL_NODE_TYPE,
		...APPROVAL_TOOL_NODE_TYPES,
	],
};

function matchesType(nodeType: string, entry: string): boolean {
	return entry.endsWith('*') ? nodeType.startsWith(entry.slice(0, -1)) : nodeType === entry;
}

/** Reports whether engine v2 runs a sub-node of this type on this connection type. */
export function isSupportedSubNodeType(nodeType: string, connectionType: string): boolean {
	return (SUPPORTED_SUB_NODE_TYPES[connectionType] ?? []).some((entry) =>
		matchesType(nodeType, entry),
	);
}

/**
 * Reports whether engine v2 runs this AI node type in some place of a workflow. This is a
 * type-only check: it does not look at the node version or at where the node connects.
 */
export function isSupportedAiNodeType(nodeType: string): boolean {
	return (
		nodeType === AI_AGENT_NODE_TYPE ||
		Object.values(SUPPORTED_SUB_NODE_TYPES).some((entries) =>
			entries.some((entry) => matchesType(nodeType, entry)),
		)
	);
}
