import { isRecord } from "@entro-auth/core/utils/is-record";
import type { GenericEndpointContext, StateData } from "entro-auth";
import {
	APIError,
	generateGenericState,
	parseGenericState,
} from "entro-auth/api";
import { generateRandomString } from "entro-auth/crypto";
import type { SSOProviderReference } from "./provider-reference";
import { SSO_PROVIDER_STATE_KEY } from "./provider-reference";

function getString(value: unknown): string | undefined {
	return typeof value === "string" ? value : undefined;
}

export async function generateRelayState(
	c: GenericEndpointContext,
	link:
		| {
				email: string;
				userId: string;
		  }
		| undefined,
	providerReference?: SSOProviderReference,
) {
	const body = isRecord(c.body) ? c.body : {};
	const callbackURL = getString(body.callbackURL);
	if (!callbackURL) {
		throw new APIError("BAD_REQUEST", {
			code: "SSO_CALLBACK_URL_REQUIRED",
			message: "callbackURL is required",
		});
	}

	const codeVerifier = generateRandomString(128);
	const stateData: StateData = {
		callbackURL,
		codeVerifier,
		errorURL: getString(body.errorCallbackURL),
		newUserURL: getString(body.newUserCallbackURL),
		link,
		/**
		 * This is the actual expiry time of the state
		 */
		expiresAt: Date.now() + 10 * 60 * 1000,
		requestSignUp: body.requestSignUp === true || undefined,
		serverContext: providerReference
			? { [SSO_PROVIDER_STATE_KEY]: providerReference }
			: undefined,
	};

	try {
		return await generateGenericState(c, stateData, {
			cookieName: "relay_state",
		});
	} catch (error) {
		c.context.logger.error(
			"Failed to create verification for relay state",
			error,
		);
		throw new APIError("INTERNAL_SERVER_ERROR", {
			code: "SSO_STATE_NOT_CREATED",
			message: "State error: Unable to create verification for relay state",
			cause: error,
		});
	}
}

export async function parseRelayState(c: GenericEndpointContext) {
	const state = isRecord(c.body) ? getString(c.body.RelayState) : undefined;
	const errorURL =
		c.context.options.onAPIError?.errorURL || `${c.context.baseURL}/error`;

	let parsedData: StateData;

	try {
		parsedData = await parseGenericState(c, state, {
			cookieName: "relay_state",
			/**
			 * SAML ACS receives a POST from the IdP, which is typically cross-origin.
			 * SameSite=Lax (default) cookies are not sent on cross-site POST requests.
			 */
			skipStateCookieCheck: true,
		});
	} catch (error) {
		c.context.logger.error("Failed to parse relay state", error);
		throw new APIError("BAD_REQUEST", {
			message: "State error: failed to validate relay state",
			cause: error,
		});
	}

	if (!parsedData.errorURL) {
		parsedData.errorURL = errorURL;
	}

	return parsedData;
}
