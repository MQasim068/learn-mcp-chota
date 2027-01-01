import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// A short way to send an error that Claude can read and fix.
const problem = (text: string) => ({ content: [{ type: "text" as const, text }], isError: true });

function createServer() {
	const server = new McpServer({ name: "my-bill-split", version: "1.0.0" });

	server.registerTool(
		"split_bill",
		{
			// Claude reads this line to decide when to use the tool.
			description:
				"Splits a bill between people and tells how much each person pays. Use it when a group shares a bill and wants to know who owes what.",
			inputSchema: z.object({
				total: z.number().int().positive().describe("The whole bill in rupees"),
				names: z.array(z.string().min(1).max(50)).min(1).max(50).describe("Everyone who shares the bill"),
				extras: z
					.array(
						z.object({
							name: z.string().min(1).max(50).describe("Who ordered it, spelled as in names"),
							amount: z.number().int().positive().describe("Its price in rupees"),
						}),
					)
					.max(50)
					.default([])
					.describe("Things one person ordered only for themselves. Already included in total."),
			}),
			annotations: { readOnlyHint: true },
		},
		async ({ total, names, extras }) => {
			if (new Set(names).size !== names.length) {
				return problem("Two people have the same name. Make each name different, like Ali K and Ali R.");
			}
			const stranger = extras.find((extra) => !names.includes(extra.name));
			if (stranger) return problem(`${stranger.name} is not in the list of names.`);

			// All the extras added together. Example: Ali's ice cream = 500.
			const extraTotal = extras.reduce((sum, extra) => sum + extra.amount, 0);
			if (extraTotal > total) return problem("The extras cost more than the whole bill. Check the amounts.");

			// The part everyone shares. Example: 5500 and 500 give 5000.
			const shared = total - extraTotal;

			// What each person pays. Example: 5000 and 5 people give 1000.
			const each = Math.ceil(shared / names.length);

			// Each person pays the equal share, plus anything they ordered alone.
			const lines = names.map((name) => {
				const own = extras.filter((extra) => extra.name === name).reduce((sum, extra) => sum + extra.amount, 0);
				return `${name}: ${each + own}`;
			});
			const tip = each * names.length - shared;

			return { content: [{ type: "text", text: [...lines, `Tip: ${tip}`].join("\n") }] };
		},
	);

	return server;
}

// Created once, when the Worker starts. It holds no request data.
const handler = createMcpHandler(createServer);

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
