import { describe, expect, it } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";

/**
 * A provider's account id is an opaque, case-sensitive string. MySQL compares
 * text without regard to case by default (and SQL Server usually does), so the
 * database's "equal" is not enough to say two ids are the same account.
 *
 * @see https://cwe.mitre.org/data/definitions/178.html
 */
describe.each(["sqlite", "mysql"] as const)(
	"account lookups by provider and account id on %s",
	(testWith) => {
		async function setup(accountIds: string[]) {
			const { auth } = await getTestInstance(undefined, { testWith });
			const context = await auth.$context;
			const owners = new Map<string, string>();
			for (const [index, accountId] of accountIds.entries()) {
				const user = await context.internalAdapter.createUser(
					{
						email: `exact-${index}@example.com`,
						name: `Exact ${index}`,
						emailVerified: true,
					},
					{ method: "admin" },
				);
				await context.internalAdapter.createAccount({
					userId: user.id,
					providerId: "custom-idp",
					accountId,
				});
				owners.set(accountId, user.id);
			}
			return { internal: context.internalAdapter, owners };
		}

		it("does not take an id that differs only in case for the same account", async () => {
			const { internal, owners } = await setup(["AbC-123"]);

			expect(
				await internal.findAccountByKey({
					providerId: "custom-idp",
					accountId: "abc-123",
				}),
			).toBeNull();
			expect(
				await internal.findAccountOwnerByKey({
					providerId: "custom-idp",
					accountId: "ABC-123",
				}),
			).toBeNull();

			const exact = await internal.findAccountOwnerByKey({
				providerId: "custom-idp",
				accountId: "AbC-123",
			});
			expect(exact?.kind).toBe("owned");
			expect(exact?.account.userId).toBe(owners.get("AbC-123"));
		});

		it("tells two accounts apart whose ids differ only in case", async () => {
			const { internal, owners } = await setup(["AbC-123", "abc-123"]);

			for (const accountId of ["AbC-123", "abc-123"]) {
				const account = await internal.findAccountByKey({
					providerId: "custom-idp",
					accountId,
				});
				expect(account?.userId, accountId).toBe(owners.get(accountId));
				const owner = await internal.findAccountOwnerByKey({
					providerId: "custom-idp",
					accountId,
				});
				expect(owner?.account.userId, accountId).toBe(owners.get(accountId));
			}
		});
	},
);
