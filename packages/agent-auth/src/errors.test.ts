import { describe, expect, it } from "vitest";
import { AGENT_AUTH_ERROR_CODES, agentErrorBody } from "./errors";

describe("agentErrorBody", () => {
	it("names the declared error beside the protocol's error field", () => {
		expect(
			agentErrorBody(AGENT_AUTH_ERROR_CODES.CIBA_SLOW_DOWN, undefined, {
				interval: 5,
			}),
		).toEqual({
			error: "slow_down",
			code: "CIBA_SLOW_DOWN",
			message: AGENT_AUTH_ERROR_CODES.CIBA_SLOW_DOWN.message,
			interval: 5,
		});
	});

	it("leaves the name out of a more specific message, so no translation replaces it", () => {
		expect(
			agentErrorBody(
				AGENT_AUTH_ERROR_CODES.INVALID_REQUEST,
				"Only autonomous agents can be claimed.",
			),
		).toEqual({
			error: "invalid_request",
			message: "Only autonomous agents can be claimed.",
		});
	});
});
