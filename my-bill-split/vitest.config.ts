import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
	test: {
		// The first call loads the whole server, which can take over 5 seconds on a laptop.
		testTimeout: 30_000,
	},
});
