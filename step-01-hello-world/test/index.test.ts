import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

// Calls one tool the way Claude does: a JSON message sent to /mcp.
async function callTool(id: number, name: string, args: Record<string, string>) {
	const response = await exports.default.fetch("http://localhost/mcp", {
		method: "POST",
		headers: {
			// Real clients always send this. The server refuses a call without it.
			host: "localhost",
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: { name, arguments: args },
		}),
	});
	expect(response.status).toBe(200);
	return await response.text();
}

it("gives 20 people calling at the same time their own name", async () => {
	const people = Array.from({ length: 20 }, (_, i) => `Person-${i + 1}`);

	// Promise.all sends all 20 calls together instead of one after another.
	const replies = await Promise.all(people.map((name, i) => callTool(i + 1, "greet", { name })));

	replies.forEach((reply, i) => {
		// Each reply must hold exactly one name, and it must be the caller's own.
		expect(reply.match(/Person-\d+/g)).toEqual([people[i]]);
	});
});

it("tells the time, and explains a wrong time zone", async () => {
	expect(await callTool(1, "get_time", { timezone: "Asia/Karachi" })).toContain("(Asia/Karachi)");
	expect(await callTool(2, "get_time", { timezone: "Lahore" })).toContain("Unknown time zone: Lahore");
});
