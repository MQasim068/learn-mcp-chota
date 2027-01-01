import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// The factory: it builds a fresh MCP server for every request,
// so two people calling at the same time never share anything.
function createServer() {
	const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

	server.registerTool(
		"greet",
		{
			// Claude reads this line to decide when to use the tool.
			description: "Greet a person by name. Use it when the user wants to say hello to someone.",
			inputSchema: z.object({
				name: z.string().min(1).max(100).describe("The name of the person to greet"),
			}),
			annotations: { readOnlyHint: true },
		},
		async ({ name }) => ({
			// This is the answer that goes back to Claude. ${name} becomes the real name.
			content: [{ type: "text", text: `kya haal chal hai ${name}` }],
		}),
	);

	server.registerTool(
		"get_time",
		{
			description: "Tells the current time in a city. Use it when someone asks what time it is.",
			inputSchema: z.object({
				timezone: z
					.string()
					.max(64)
					.optional()
					.describe("IANA time zone, for example Asia/Karachi. Defaults to UTC."),
			}),
			annotations: { readOnlyHint: true },
		},
		async ({ timezone = "UTC" }) => {
			try {
				const time = new Date().toLocaleString("en-GB", {
					timeZone: timezone,
					dateStyle: "full",
					timeStyle: "short",
				});
				return { content: [{ type: "text", text: `${time} (${timezone})` }] };
			} catch {
				// A wrong zone name lands here. Say how to fix it, so Claude can try again.
				return {
					content: [{ type: "text", text: `Unknown time zone: ${timezone}. Use a name like Asia/Karachi.` }],
					isError: true,
				};
			}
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
