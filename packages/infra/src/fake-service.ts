import * as z from "zod";

/** A request the fake service received. */
export interface RecordedRequest {
	method: string;
	path: string;
	search: URLSearchParams;
	headers: Headers;
	/** The raw body, to search for what must not be in it. */
	text: string;
	body: unknown;
}

/** The contract's event, strictly: a field it does not name fails the test. */
const eventSchema = z.strictObject({
	id: z.string().max(64),
	type: z.string().regex(/^[a-z0-9._]{1,64}$/),
	occurredAt: z.iso.datetime(),
	user: z
		.strictObject({
			id: z.string().optional(),
			email: z.string().optional(),
			name: z.string().optional(),
		})
		.optional(),
	sessionId: z.string().optional(),
	organizationId: z.string().optional(),
	ip: z.string().optional(),
	userAgent: z.string().optional(),
	country: z.string().length(2).optional(),
	success: z.boolean().optional(),
	metadata: z
		.record(
			z.string(),
			z.union([z.string(), z.number(), z.boolean(), z.null()]),
		)
		.refine((value) => Object.keys(value).length <= 20)
		.optional(),
});

const eventsBodySchema = z.strictObject({
	events: z.array(eventSchema).min(1).max(100),
	/** The app's auth handler: https, or http on localhost, no trailing slash. */
	endpoint: z
		.string()
		.regex(/^(https:\/\/|http:\/\/localhost[:/])[^\s]*[^/]$/)
		.optional(),
});

/**
 * A stand-in for Entro Auth Infrastructure that records every request and
 * answers as the contract says, or as `answer` says.
 */
export function fakeService(
	answer?: (
		request: RecordedRequest,
	) => Response | Promise<Response> | undefined,
) {
	const requests: RecordedRequest[] = [];
	const fetch = async (url: string, init: RequestInit) => {
		const parsed = new URL(url);
		const text = typeof init.body === "string" ? init.body : "";
		const request: RecordedRequest = {
			method: init.method ?? "GET",
			path: parsed.pathname,
			search: parsed.searchParams,
			headers: new Headers(init.headers),
			text,
			body: text ? JSON.parse(text) : undefined,
		};
		requests.push(request);
		const custom = await answer?.(request);
		if (custom) return custom;
		switch (request.path) {
			case "/infra/v1/events":
				return Response.json(
					{ accepted: eventsBodySchema.parse(request.body).events.length },
					{ status: 202 },
				);
			case "/infra/v1/app":
				return Response.json({ id: "ca_test", name: "Test app" });
			case "/infra/v1/command-keys":
				return Response.json({ keys: [] });
			case "/infra/v1/sentinel/check":
				return Response.json({
					decision: "allow",
					reasons: [],
					requestId: "req_1",
				});
			default:
				return Response.json({ sent: true }, { status: 202 });
		}
	};
	const posts = () =>
		requests.filter(
			(request) =>
				request.method === "POST" && request.path === "/infra/v1/events",
		);
	return {
		fetch,
		requests,
		/** Each call to `POST /infra/v1/events`, with the events it carried. */
		batches: () =>
			posts().map((request) => eventsBodySchema.parse(request.body).events),
		/** The `endpoint` each call to `POST /infra/v1/events` carried. */
		endpoints: () =>
			posts().map((request) => eventsBodySchema.parse(request.body).endpoint),
		events: () =>
			posts().flatMap((request) => eventsBodySchema.parse(request.body).events),
	};
}

/** An answer in the contract's error shape. */
export function errorAnswer(status: number, code: string, message: string) {
	return Response.json({ error: { code, message } }, { status });
}
