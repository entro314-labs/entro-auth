import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
	accountId: "fc9f69a19d272bb45bb05a4e1b923c6d",
	worker: defineWorker({
		name: "entro-auth-docs",
		entrypoint: "vinext/server/fetch-handler",
		compatibilityDate: "2026-12-03",
		domains: ["entroauth.com", "auth.entro314.com"],
		assets: {
			htmlHandling: "none",
			notFoundHandling: "none",
			runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
		},
		env: {
			ASSETS: bindings.assets(),
		},
	}),
});
