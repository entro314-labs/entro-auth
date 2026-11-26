export const FRAMEWORKS = [
	{
		name: "Astro",
		id: "astro",
		dependencies: ["astro"],
		authClient: {
			importPath: "@entro314labs/entro-auth/react", // assume react is used for astro
		},
		routeHandler: {
			path: "pages/api/auth/[...all].ts",
			code: `import { auth } from "~/auth";
import type { APIRoute } from "astro";

export const ALL: APIRoute = async (ctx) => {
	// If you want to use rate limiting, make sure to set the 'x-forwarded-for' header to the request headers from the context
	// ctx.request.headers.set("x-forwarded-for", ctx.clientAddress);
	return auth.handler(ctx.request);
};`,
		},
		configPaths: [
			"astro.config.mjs",
			"astro.config.ts",
			"astro.config.js",
			"astro.config.cjs",
		],
	},
	// todo: remove in future versions
	{
		name: "Remix",
		id: "remix",
		dependencies: ["@remix-run/server-runtime"],
		authClient: {
			importPath: "@entro314labs/entro-auth/react",
		},
		routeHandler: {
			path: "app/routes/api.auth.$.ts",
			code: `import { auth } from "~/lib/auth.server";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";

export async function loader({ request }: LoaderFunctionArgs) {
	return auth.handler(request);
}

export async function action({ request }: ActionFunctionArgs) {
	return auth.handler(request);
}`,
		},
		configPaths: ["remix.config.js"],
	},
	{
		name: "React Router v7",
		id: "react-router-v7",
		dependencies: ["react-router"],
		authClient: {
			importPath: "@entro314labs/entro-auth/react",
		},
		routeHandler: {
			path: "app/routes/api.auth.$.ts",
			code: `import { auth } from "~/lib/auth.server";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";

export async function loader({ request }: LoaderFunctionArgs) {
	return auth.handler(request);
}

export async function action({ request }: ActionFunctionArgs) {
	return auth.handler(request);
}`,
			nextStep: `Register the route in app/routes.ts unless it uses flatRoutes()`,
		},
		configPaths: ["react-router.config.ts"],
	},
	{
		name: "Next.js",
		id: "next",
		dependencies: ["next"],
		authClient: {
			importPath: "@entro314labs/entro-auth/react",
		},
		routeHandler: {
			path: "api/auth/[...all]/route.ts",
			code: `import { auth } from "@/lib/auth";
import { toNextJsHandler } from "@entro314labs/entro-auth/next-js";
export const { GET, POST } = toNextJsHandler(auth.handler);`,
		},
		configPaths: [
			"next.config.js",
			"next.config.ts",
			"next.config.mjs",
			".next/server/next.config.js",
			".next/server/next.config.ts",
			".next/server/next.config.mjs",
		],
	},
	{
		name: "Nuxt",
		id: "nuxt",
		dependencies: ["nuxt"],
		authClient: {
			importPath: "@entro314labs/entro-auth/vue",
		},
		routeHandler: {
			path: "server/api/auth/[...all].ts",
			code: `import { auth } from "~/lib/auth"; // import your auth config

export default defineEventHandler((event) => {
	return auth.handler(toWebRequest(event));
});`,
		},
		configPaths: [
			"nuxt.config.js",
			"nuxt.config.ts",
			"nuxt.config.mjs",
			"nuxt.config.cjs",
		],
	},
	{
		name: "SvelteKit",
		id: "sveltekit",
		dependencies: ["@sveltejs/kit"],
		authClient: {
			importPath: "@entro314labs/entro-auth/svelte",
		},
		routeHandler: {
			path: `hooks.server.ts`,
			code: `import { auth } from "$lib/auth";
import { svelteKitHandler } from "@entro314labs/entro-auth/svelte-kit";
import { building } from "$app/environment";

export async function handle({ event, resolve }) {
  return svelteKitHandler({ event, resolve, auth, building });
}`,
		},
		configPaths: [
			"svelte.config.js",
			"svelte.config.ts",
			"svelte.config.mjs",
			"svelte.config.cjs",
		],
	},
	{
		name: "Solid Start",
		id: "solid-start",
		dependencies: ["@solidjs/start", "solid-start"],
		authClient: {
			importPath: "@entro314labs/entro-auth/solid",
		},
		routeHandler: {
			path: `src/routes/api/auth/[...auth].ts`,
			code: `import { auth } from "~/lib/auth";
import { toSolidStartHandler } from "@entro314labs/entro-auth/solid-start";

export const { GET, POST } = toSolidStartHandler(auth);`,
		},
		configPaths: ["app.config.ts"],
	},
	{
		name: "Tanstack Start",
		id: "tanstack-start",
		dependencies: ["@tanstack/react-start", "tanstack-start"],
		authClient: {
			importPath: "@entro314labs/entro-auth/react", // assume react is used for tanstack start
		},
		routeHandler: {
			path: `src/routes/api/auth/$.ts`,
			code: `import { auth } from '@/lib/auth'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => {
        return auth.handler(request)
      },
      POST: ({ request }) => {
        return auth.handler(request)
      },
    },
  },
})`,
		},
		configPaths: null,
	},
	{
		name: "Tanstack Start (Solid)",
		id: "tanstack-start-solid",
		dependencies: ["@tanstack/solid-start"],
		authClient: {
			importPath: "@entro314labs/entro-auth/solid",
		},
		routeHandler: {
			path: `src/routes/api/auth/$.ts`,
			code: `import { auth } from '@/lib/auth'
import { createFileRoute } from '@tanstack/solid-router'

export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request }) => {
        return auth.handler(request)
      },
      POST: ({ request }) => {
        return auth.handler(request)
      },
    },
  },
})`,
		},
		configPaths: null,
	},
	{
		name: "Hono",
		id: "hono",
		dependencies: ["hono"],
		authClient: null,
		routeHandler: null,
		configPaths: null,
	},
	{
		name: "Fastify",
		id: "fastify",
		dependencies: ["fastify"],
		authClient: null,
		routeHandler: null,
		configPaths: null,
	},
	{
		name: "Express",
		id: "express",
		dependencies: ["express"],
		authClient: null,
		routeHandler: null,
		configPaths: null,
	},
	{
		name: "Elysia",
		id: "elysia",
		dependencies: ["elysia"],
		authClient: null,
		routeHandler: null,
		configPaths: null,
	},
	{
		name: "Nitro",
		id: "nitro",
		dependencies: ["nitro"],
		authClient: null,
		routeHandler: null,
		configPaths: ["nitro.config.ts"],
	},
] as const satisfies {
	name: string;
	id: string;
	/** Package names that identify the framework, current name first. */
	dependencies: string[];
	authClient: {
		importPath: string;
	} | null;
	routeHandler: {
		path: string;
		code: string;
		nextStep?: string;
	} | null;
	configPaths: string[] | null;
}[];

export type Framework = (typeof FRAMEWORKS)[number];

/**
 * The Next.js Pages Router handler. Pages API routes take Node's request and
 * response, so they mount `toNodeHandler`, and Next's body parser is turned
 * off because the handler reads the body itself.
 */
export const NEXT_PAGES_ROUTE_HANDLER_CODE = `import { auth } from "@/lib/auth";
import { toNodeHandler } from "@entro314labs/entro-auth/node";

// Disallow body parsing, the handler parses the body itself
export const config = { api: { bodyParser: false } };

export default toNodeHandler(auth.handler);`;
