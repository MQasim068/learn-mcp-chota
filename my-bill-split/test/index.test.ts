import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

// Calls split_bill the way Claude does: a JSON message sent to /mcp.
async function splitBill(args: Record<string, unknown>) {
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
			id: 1,
			method: "tools/call",
			params: { name: "split_bill", arguments: args },
		}),
	});
	expect(response.status).toBe(200);
	return await response.text();
}

const friends = ["Ali", "Qasim", "Bilal", "Hamza", "Noor"];

it("splits 5000 equally between 5 people", async () => {
	expect(await splitBill({ total: 5000, names: friends })).toContain("Qasim: 1000");
});

it("makes only Ali pay for his own ice cream", async () => {
	const reply = await splitBill({ total: 5500, names: friends, extras: [{ name: "Ali", amount: 500 }] });
	expect(reply).toContain("Ali: 1500");
	expect(reply).toContain("Qasim: 1000");
});

it("rounds up when the bill is not equal, and calls the rest a tip", async () => {
	const reply = await splitBill({ total: 1000, names: ["Ali", "Qasim", "Bilal"] });
	expect(reply).toContain("Ali: 334");
	expect(reply).toContain("Tip: 2");
});

it("explains when an extra belongs to someone who is not in the list", async () => {
	const reply = await splitBill({ total: 1000, names: ["Ali"], extras: [{ name: "Zara", amount: 100 }] });
	expect(reply).toContain("Zara is not in the list");
});
