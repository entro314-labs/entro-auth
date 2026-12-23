import type { GenericEndpointContext } from "@entro-auth/core";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { findEveryRow } from "./index";

describe("findEveryRow", () => {
	it("reads past the default findMany limit and returns the rows oldest first", async () => {
		const { auth } = await getTestInstance({
			advanced: { database: { defaultFindManyLimit: 2 } },
		});
		const context = await auth.$context;
		// Creation times unrelated to the ids the rows are paged by.
		for (const [index, identifier] of ["d", "b", "a", "c", "e"].entries()) {
			await context.adapter.create({
				model: "verification",
				data: {
					identifier: `find-every-row:${identifier}`,
					value: identifier,
					expiresAt: new Date(Date.UTC(2040, 0, 1)),
					createdAt: new Date(Date.UTC(2030, 0, 1, 0, 0, index)),
					updatedAt: new Date(Date.UTC(2030, 0, 1, 0, 0, index)),
				},
			});
		}

		const rows = await findEveryRow<{ value: string; createdAt: Date }>(
			{ context } as GenericEndpointContext,
			{
				model: "verification",
				where: [
					{
						field: "identifier",
						operator: "starts_with",
						value: "find-every-row:",
					},
				],
			},
		);

		expect(rows.map((row) => row.value)).toEqual(["d", "b", "a", "c", "e"]);
	});
});
