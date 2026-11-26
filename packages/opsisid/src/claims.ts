import * as z from "zod";

/**
 * The `opsisid` claim of an OpsisID ID token: the verification session's
 * result as `GET /v1/sessions/{id}` reports it. Personal data appears only
 * under a disclosure the workspace was granted.
 */
export const resultSchema = z.looseObject({
	session_id: z.string(),
	purpose: z.string(),
	country: z.string(),
	status: z.enum(["open", "review", "decided", "closed"]),
	target_level: z.number().int().optional(),
	outcome: z.string().optional(),
	reasons: z.array(z.string()).nullish(),
	grade: z
		.looseObject({
			level: z.number().int().nullable(),
			level_name: z.string().optional(),
			valid_until: z.string().optional(),
		})
		.optional(),
});

export type OpsisIDResult = z.infer<typeof resultSchema>;

export const idTokenClaimsSchema = z.looseObject({
	sub: z.string().min(1),
	acr: z.string().optional(),
	given_name: z.string().optional(),
	family_name: z.string().optional(),
	opsisid: resultSchema,
});

export type OpsisIDClaims = z.infer<typeof idTokenClaimsSchema>;

/** The purpose of a sign-in session; every other purpose verifies a known user. */
export const SIGN_IN_PURPOSE = "authentication";
