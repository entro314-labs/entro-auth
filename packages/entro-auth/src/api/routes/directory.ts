import { createAuthEndpoint } from "@entro314labs/entro-auth-core/api";
import type { Where } from "@entro314labs/entro-auth-core/db/adapter";
import { isUniqueViolation } from "@entro314labs/entro-auth-core/db/internal";
import {
	APIError,
	BASE_ERROR_CODES,
} from "@entro314labs/entro-auth-core/error";
import * as z from "zod";
import { parseUserInput, parseUserOutput } from "../../db/schema";

/**
 * The user directory for an application's own server code: `auth.api` calls
 * with no HTTP route. A browser cannot reach them, so they ask for no session
 * and apply no permission of their own; what calls them decides who may.
 * They hand users out as every other endpoint does, without the fields marked
 * `returned: false`.
 */

const whereSchema = z
	.array(
		z.custom<Where>(
			(value) =>
				typeof value === "object" && value !== null && "field" in value,
			"Each condition needs a field",
		),
	)
	.optional();

export const findUserById = createAuthEndpoint.serverOnly(
	{
		method: "POST",
		body: z.object({ userId: z.string() }),
	},
	async (ctx) => {
		const user = await ctx.context.internalAdapter.findUserById(
			ctx.body.userId,
		);
		return ctx.json(user ? parseUserOutput(ctx.context.options, user) : null);
	},
);

export const findUserByEmail = createAuthEndpoint.serverOnly(
	{
		method: "POST",
		body: z.object({ email: z.string() }),
	},
	async (ctx) => {
		const found = await ctx.context.internalAdapter.findUserByEmail(
			ctx.body.email,
		);
		return ctx.json(
			found ? parseUserOutput(ctx.context.options, found.user) : null,
		);
	},
);

export const findUsers = createAuthEndpoint.serverOnly(
	{
		method: "POST",
		body: z.object({
			where: whereSchema,
			/** Without one, the adapter's own limit applies (100 by default). */
			limit: z.number().int().positive().optional(),
			offset: z.number().int().nonnegative().optional(),
			sortBy: z
				.object({ field: z.string(), direction: z.enum(["asc", "desc"]) })
				.optional(),
		}),
	},
	async (ctx) => {
		const { where, limit, offset, sortBy } = ctx.body;
		const users = await ctx.context.internalAdapter.listUsers(
			limit,
			offset,
			sortBy,
			where,
		);
		return ctx.json(
			users.map((user) => parseUserOutput(ctx.context.options, user)),
		);
	},
);

export const countUsers = createAuthEndpoint.serverOnly(
	{
		method: "POST",
		body: z.object({ where: whereSchema }),
	},
	async (ctx) =>
		ctx.json({
			total: await ctx.context.internalAdapter.countTotalUsers(ctx.body.where),
		}),
);

/**
 * The account under an address, made if there is none. For code that is told
 * of a person from outside (a payment webhook, an import) and may be told
 * twice at once.
 *
 * The address is not proven by this call: a new account is unverified, and an
 * existing one is handed back as it is. Whatever decides who may have an
 * account (`validateUserInfo`, a `user.create.before` hook, the waitlist)
 * decides here too, and its refusal is this call's answer.
 */
export const findOrCreateUser = createAuthEndpoint.serverOnly(
	{
		method: "POST",
		// What a hook can tell this call by. It has no path, and a rule on who
		// may have an account may want to let the application's own
		// provisioning through, as the waitlist does.
		operationId: "findOrCreateUser",
		body: z.object({
			email: z.email(),
			/** For a new account only; an existing one keeps its own. */
			name: z.string().optional(),
			image: z.string().optional(),
			/** Additional fields of the user, for a new account only. */
			data: z.record(z.string(), z.unknown()).optional(),
		}),
	},
	async (ctx) => {
		const email = ctx.body.email.toLowerCase();
		const find = async () => {
			const found = await ctx.context.internalAdapter.findUserByEmail(email);
			return found ? parseUserOutput(ctx.context.options, found.user) : null;
		};

		const existing = await find();
		if (existing) return ctx.json({ user: existing, created: false });

		const additional = parseUserInput(
			ctx.context.options,
			ctx.body.data ?? {},
			"create",
		);
		let created: Awaited<
			ReturnType<typeof ctx.context.internalAdapter.createUser>
		>;
		try {
			created = await ctx.context.internalAdapter.createUser(
				{
					...additional,
					email,
					name: ctx.body.name ?? "",
					image: ctx.body.image,
					emailVerified: false,
				},
				{ method: "server" },
			);
		} catch (error) {
			// Only a lost insert means "somebody else made it": anything else,
			// a refusal above all, is the answer.
			if (!isUniqueViolation(error)) throw error;
			const winner = await find();
			if (!winner) throw error;
			return ctx.json({ user: winner, created: false });
		}
		// A `user.create.before` hook that returned false.
		if (!created) {
			throw APIError.from("FORBIDDEN", BASE_ERROR_CODES.FAILED_TO_CREATE_USER);
		}
		return ctx.json({
			user: parseUserOutput(ctx.context.options, created),
			created: true,
		});
	},
);
