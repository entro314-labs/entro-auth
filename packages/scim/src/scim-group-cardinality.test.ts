import type {
	EntroAuthOptions,
	DBAdapter,
	DBTransactionAdapter,
	User,
	Where,
} from "entro-auth";
import { entroAuth } from "entro-auth";
import type { MemoryDB } from "entro-auth/adapters/memory";
import { memoryAdapter } from "entro-auth/adapters/memory";
import { openAPI } from "entro-auth/plugins";
import { describe, expect, it } from "vitest";
import type { SCIMOptions } from ".";
import { scim } from ".";
import type { SCIMSubject } from "./persistence";

const USER_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:User";
const GROUP_SCHEMA = "urn:ietf:params:scim:schemas:core:2.0:Group";
const PATCH_SCHEMA = "urn:ietf:params:scim:api:messages:2.0:PatchOp";
/** Written out, so a changed default fails these tests. */
const DEFAULT_MAX_MEMBERS = 1_000;

interface GroupRow {
	id: string;
	displayName: string;
	revision: number;
	updatedAt: Date;
}

interface GroupMemberRow {
	id: string;
	connectionId: string;
	groupId: string;
	scimUserId: string;
	membershipKey: string;
	createdAt: Date;
}

interface SCIMUserRow {
	id: string;
	connectionId?: string;
	displayName?: string;
}

interface IncrementOneInput {
	model: string;
	where: Where[];
	increment: Record<string, number>;
	set?: Record<string, unknown>;
}

function findWhereValue(where: readonly Where[], field: string): unknown {
	return where.find((clause) => clause.field === field)?.value;
}

function createDeferred() {
	let resolve!: () => void;
	const promise = new Promise<void>((resolvePromise) => {
		resolve = resolvePromise;
	});
	return { promise, resolve };
}

function createCardinalityRaceAdapter(
	data: MemoryDB & { scimGroup: GroupRow[] },
) {
	const groupLockTails = new Map<string, Promise<void>>();
	const cardinalityReadsMayContinue = createDeferred();
	let cardinalityReadCount = 0;

	return (options: EntroAuthOptions): DBAdapter => {
		const adapter = memoryAdapter(data)(options);
		return {
			...adapter,
			transaction: async <Result>(
				callback: (transaction: DBTransactionAdapter) => Promise<Result>,
			) => {
				const releases: Array<() => void> = [];
				const heldGroupIds = new Set<string>();
				try {
					return await adapter.transaction(async (transaction) => {
						const incrementOne: DBTransactionAdapter["incrementOne"] = async <
							Row,
						>(
							input: IncrementOneInput,
						) => {
							if (input.model !== "scimGroup") {
								return transaction.incrementOne<Row>(input);
							}
							const groupId = findWhereValue(input.where, "id");
							const expectedRevision = findWhereValue(input.where, "revision");
							if (
								typeof groupId !== "string" ||
								typeof expectedRevision !== "number" ||
								heldGroupIds.has(groupId)
							) {
								return transaction.incrementOne<Row>(input);
							}

							const previousTail = groupLockTails.get(groupId);
							let release!: () => void;
							const currentTail = new Promise<void>((resolve) => {
								release = resolve;
							});
							groupLockTails.set(groupId, currentTail);
							if (previousTail !== undefined)
								cardinalityReadsMayContinue.resolve();
							await previousTail;
							heldGroupIds.add(groupId);
							releases.push(() => {
								release();
								if (groupLockTails.get(groupId) === currentTail) {
									groupLockTails.delete(groupId);
								}
							});

							const liveGroup = data.scimGroup.find(
								(group) => group.id === groupId,
							);
							if (!liveGroup || liveGroup.revision !== expectedRevision) {
								return null;
							}
							return transaction.incrementOne<Row>(input);
						};
						const count: DBTransactionAdapter["count"] = async (input) => {
							if (
								input.model === "scimGroupMember" &&
								typeof findWhereValue(input.where ?? [], "groupId") === "string"
							) {
								cardinalityReadCount++;
								if (cardinalityReadCount === 2) {
									cardinalityReadsMayContinue.resolve();
								}
								await cardinalityReadsMayContinue.promise;
							}
							return transaction.count(input);
						};

						return callback({ ...transaction, count, incrementOne });
					});
				} finally {
					for (const release of releases.reverse()) release();
				}
			},
		};
	};
}

function createFixture(
	options: Pick<SCIMOptions, "groups" | "patch"> = {},
	wrapAdapter: (adapter: DBAdapter) => DBAdapter = (adapter) => adapter,
) {
	const warnings: string[] = [];
	const data = {
		user: [] as User[],
		session: [] as { id: string }[],
		verification: [] as { id: string }[],
		account: [] as { id: string }[],
		scimConnectionBinding: [] as { id: string }[],
		scimIdentityTombstone: [] as { id: string }[],
		scimSubject: [] as { id: string; userId: string }[],
		scimUser: [] as SCIMUserRow[],
		scimGroup: [] as GroupRow[],
		scimGroupMember: [] as GroupMemberRow[],
		scimProjectionGrant: [] as { id: string }[],
	};
	const auth = entroAuth({
		baseURL: "http://localhost:3000",
		database: (authOptions: EntroAuthOptions) =>
			wrapAdapter(memoryAdapter(data)(authOptions)),
		logger: {
			log: (level, message) => {
				if (level === "warn") warnings.push(message);
			},
		},
		plugins: [
			openAPI(),
			scim({
				...options,
				connections: [
					{
						id: "workforce",
						credentials: [
							{
								type: "bearer",
								id: "test-scim-token",
								token: "test-scim-token",
							},
						],
					},
				],
			}),
		],
	});

	return {
		auth,
		data,
		warnings,
		headers: { authorization: "Bearer test-scim-token" },
	};
}

type Fixture = ReturnType<typeof createFixture>;

/** Seeds Users the connection owns, without one API call for each. */
function seedUsers({ data }: Fixture, count: number) {
	const members = createMemberReferences(count, "seeded");
	data.scimUser.push(
		...members.map(({ value }) => ({
			id: value,
			connectionId: "workforce",
			displayName: value,
		})),
	);
	return members;
}

/** Sends a Group request the way a directory does and reads the SCIM answer. */
async function sendGroupRequest(
	{ auth, headers }: Fixture,
	method: "GET" | "POST" | "PUT" | "PATCH",
	path: string,
	body?: Record<string, unknown>,
) {
	const response = await auth.handler(
		new Request(`http://localhost:3000/api/auth/scim/v2/Groups${path}`, {
			method,
			headers: { ...headers, "content-type": "application/scim+json" },
			...(body ? { body: JSON.stringify(body) } : {}),
		}),
	);
	const answer: Record<string, unknown> = await response.json();
	return { status: response.status, answer };
}

type MemberReferences = ReturnType<typeof createMemberReferences>;

/** Every request that can set the members of a Group. */
const memberWrites = [
	{
		name: "POST",
		detail: (limit: number) =>
			`[body.members] Too big: expected array to have <=${limit} items`,
		send: (fixture: Fixture, _groupId: string, members: MemberReferences) =>
			sendGroupRequest(fixture, "POST", "", {
				schemas: [GROUP_SCHEMA],
				displayName: "Created with members",
				members,
			}),
	},
	{
		name: "PUT",
		detail: (limit: number) =>
			`[body.members] Too big: expected array to have <=${limit} items`,
		send: (fixture: Fixture, groupId: string, members: MemberReferences) =>
			sendGroupRequest(fixture, "PUT", `/${groupId}`, {
				schemas: [GROUP_SCHEMA],
				displayName: "Engineering",
				members,
			}),
	},
	...(["add", "replace"] as const).map((op) => ({
		name: `PATCH ${op}`,
		detail: (limit: number) =>
			`Groups cannot contain more than ${limit} direct members`,
		send: (fixture: Fixture, groupId: string, members: MemberReferences) =>
			sendGroupRequest(fixture, "PATCH", `/${groupId}`, {
				schemas: [PATCH_SCHEMA],
				Operations: [{ op, path: "members", value: members }],
			}),
	})),
];

async function createEmptyGroup({ auth, headers }: Fixture) {
	const group = await auth.api.createSCIMGroup({
		body: { schemas: [GROUP_SCHEMA], displayName: "Engineering" },
		headers,
	});
	return group.id;
}

function createMemberReferences(count: number, prefix = "candidate") {
	return Array.from({ length: count }, (_, index) => ({
		value: `${prefix}-${index}`,
	}));
}

async function createGroupWithPersistedMembers(
	{ auth, data, headers }: ReturnType<typeof createFixture>,
	displayName: string,
	memberCount: number,
) {
	const group = await auth.api.createSCIMGroup({
		body: {
			schemas: [GROUP_SCHEMA],
			displayName,
		},
		headers,
	});
	const createdAt = new Date();
	const persistedMembers = createMemberReferences(
		memberCount,
		`${group.id}-persisted`,
	);
	data.scimUser.push(
		...persistedMembers.map((member) => ({
			id: member.value,
			connectionId: "workforce",
			displayName: member.value,
		})),
	);
	data.scimGroupMember.push(
		...persistedMembers.map((member, index) => ({
			id: `${group.id}-persisted-membership-${index}`,
			connectionId: "workforce",
			groupId: group.id,
			scimUserId: member.value,
			membershipKey: `${group.id}-persisted-membership-key-${index}`,
			createdAt,
		})),
	);
	return group;
}

function expectCardinalityError(error: unknown, expectSCIMType = true) {
	expect(error).toMatchObject({
		statusCode: 400,
		body: expect.objectContaining({
			status: "400",
			...(expectSCIMType ? { scimType: "invalidValue" } : {}),
		}),
	});
}

describe("SCIM Group direct-member cardinality", () => {
	it("rejects an over-limit Group create without writing the Group", async () => {
		const { auth, data, headers } = createFixture();

		try {
			await auth.api.createSCIMGroup({
				body: {
					schemas: [GROUP_SCHEMA],
					displayName: "Engineering",
					members: createMemberReferences(DEFAULT_MAX_MEMBERS + 1),
				},
				headers,
			});
			throw new Error("Expected Group creation to fail");
		} catch (error) {
			expectCardinalityError(error, false);
		}

		expect(data.scimGroup).toEqual([]);
		expect(data.scimGroupMember).toEqual([]);
	});

	it("rejects an over-limit Group replacement without partial writes", async () => {
		const { auth, data, headers } = createFixture();
		const user = await auth.api.createSCIMUser({
			body: { schemas: [USER_SCHEMA], userName: "ada@example.com" },
			headers,
		});
		const group = await auth.api.createSCIMGroup({
			body: {
				schemas: [GROUP_SCHEMA],
				displayName: "Engineering",
				members: [{ value: user.id }],
			},
			headers,
		});

		try {
			await auth.api.replaceSCIMGroup({
				params: { groupId: group.id },
				body: {
					schemas: [GROUP_SCHEMA],
					displayName: "Renamed Engineering",
					members: createMemberReferences(DEFAULT_MAX_MEMBERS + 1),
				},
				headers,
			});
			throw new Error("Expected Group replacement to fail");
		} catch (error) {
			expectCardinalityError(error, false);
		}

		expect(data.scimGroup.find((row) => row.id === group.id)).toMatchObject({
			displayName: "Engineering",
		});
		expect(data.scimGroupMember).toEqual([
			expect.objectContaining({ groupId: group.id, scimUserId: user.id }),
		]);
	});

	it("rejects an over-limit membership add without partial writes", async () => {
		const { auth, data, headers } = createFixture();
		const user = await auth.api.createSCIMUser({
			body: { schemas: [USER_SCHEMA], userName: "ada@example.com" },
			headers,
		});
		const group = await auth.api.createSCIMGroup({
			body: {
				schemas: [GROUP_SCHEMA],
				displayName: "Engineering",
			},
			headers,
		});
		const createdAt = new Date();
		data.scimGroupMember.push(
			...createMemberReferences(DEFAULT_MAX_MEMBERS, "existing").map(
				(member, index) => ({
					id: `membership-${index}`,
					connectionId: "workforce",
					groupId: group.id,
					scimUserId: member.value,
					membershipKey: `membership-key-${index}`,
					createdAt,
				}),
			),
		);
		const groupUpdatedAt = data.scimGroup.find(
			(row) => row.id === group.id,
		)?.updatedAt;

		try {
			await auth.api.patchSCIMGroup({
				params: { groupId: group.id },
				body: {
					schemas: [PATCH_SCHEMA],
					Operations: [
						{ op: "add", path: "members", value: [{ value: user.id }] },
					],
				},
				headers,
			});
			throw new Error("Expected Group membership addition to fail");
		} catch (error) {
			expectCardinalityError(error);
		}

		expect(data.scimGroupMember).toHaveLength(DEFAULT_MAX_MEMBERS);
		expect(data.scimGroupMember).not.toContainEqual(
			expect.objectContaining({ scimUserId: user.id }),
		);
		expect(
			data.scimGroup.find((row) => row.id === group.id)?.updatedAt,
		).toEqual(groupUpdatedAt);
	});

	it("bounds a Group response when persisted state violates the invariant", async () => {
		const fixture = createFixture();
		const { auth, headers } = fixture;
		const group = await createGroupWithPersistedMembers(
			fixture,
			"Engineering",
			DEFAULT_MAX_MEMBERS + 1,
		);

		await expect(
			auth.api.getSCIMGroup({
				params: { groupId: group.id },
				headers,
			}),
		).rejects.toMatchObject({
			statusCode: 500,
			body: expect.objectContaining({ status: "500" }),
		});
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/12066
	 */
	it("empties and deletes Groups whose persisted state violates the invariant", async () => {
		const fixture = createFixture();
		const { auth, data, headers } = fixture;
		const replaced = await createGroupWithPersistedMembers(
			fixture,
			"Engineering",
			DEFAULT_MAX_MEMBERS + 10,
		);
		const deleted = await createGroupWithPersistedMembers(
			fixture,
			"Platform",
			DEFAULT_MAX_MEMBERS + 10,
		);

		await auth.api.replaceSCIMGroup({
			params: { groupId: replaced.id },
			body: {
				schemas: [GROUP_SCHEMA],
				displayName: "Engineering",
				members: [],
			},
			headers,
		});
		await auth.api.deleteSCIMGroup({
			params: { groupId: deleted.id },
			headers,
		});

		expect(data.scimGroupMember).toEqual([]);
		expect(data.scimGroup.map((group) => group.id)).toEqual([replaced.id]);
	});

	it("serializes concurrent additions before enforcing the member limit", async () => {
		const data = {
			user: [] as User[],
			session: [] as { id: string }[],
			verification: [] as { id: string }[],
			account: [] as { id: string }[],
			scimConnectionBinding: [] as { id: string }[],
			scimIdentityTombstone: [] as { id: string }[],
			scimSubject: [] as SCIMSubject[],
			scimUser: [] as SCIMUserRow[],
			scimGroup: [] as GroupRow[],
			scimGroupMember: [] as GroupMemberRow[],
			scimProjectionGrant: [] as { id: string }[],
		};
		const auth = entroAuth({
			baseURL: "http://localhost:3000",
			database: createCardinalityRaceAdapter(data),
			plugins: [
				scim({
					connections: [
						{
							id: "workforce",
							credentials: [
								{
									type: "bearer",
									id: "test-scim-token",
									token: "test-scim-token",
								},
							],
						},
					],
				}),
			],
		});
		const headers = { authorization: "Bearer test-scim-token" };
		const firstCandidate = await auth.api.createSCIMUser({
			body: { schemas: [USER_SCHEMA], userName: "first@example.com" },
			headers,
		});
		const secondCandidate = await auth.api.createSCIMUser({
			body: { schemas: [USER_SCHEMA], userName: "second@example.com" },
			headers,
		});
		const group = await auth.api.createSCIMGroup({
			body: { schemas: [GROUP_SCHEMA], displayName: "Engineering" },
			headers,
		});
		const createdAt = new Date();
		data.scimGroupMember.push(
			...createMemberReferences(DEFAULT_MAX_MEMBERS - 1, "existing").map(
				(member, index) => ({
					id: `membership-${index}`,
					connectionId: "workforce",
					groupId: group.id,
					scimUserId: member.value,
					membershipKey: `membership-key-${index}`,
					createdAt,
				}),
			),
		);

		const mutations = await Promise.allSettled(
			[firstCandidate.id, secondCandidate.id].map((scimUserId) =>
				auth.api.patchSCIMGroup({
					params: { groupId: group.id },
					body: {
						schemas: [PATCH_SCHEMA],
						Operations: [
							{
								op: "add",
								path: "members",
								value: [{ value: scimUserId }],
							},
						],
					},
					headers,
				}),
			),
		);

		expect(
			mutations.filter(({ status }) => status === "fulfilled"),
		).toHaveLength(1);
		const rejectedMutation = mutations.find(
			(mutation) => mutation.status === "rejected",
		);
		expect(rejectedMutation).toMatchObject({
			status: "rejected",
			reason: {
				statusCode: 400,
				body: expect.objectContaining({
					status: "400",
					scimType: "invalidValue",
				}),
			},
		});
		expect(
			data.scimGroupMember.filter(
				(membership) => membership.groupId === group.id,
			),
		).toHaveLength(DEFAULT_MAX_MEMBERS);
		await expect(
			auth.api.getSCIMGroup({ params: { groupId: group.id }, headers }),
		).resolves.toMatchObject({ id: group.id });
	});
});

describe("SCIM groups.maxMembers", () => {
	it.each(memberWrites)(
		"$name accepts 1,000 members by default and refuses 1,001",
		async ({ send, detail }) => {
			const fixture = createFixture();
			const members = seedUsers(fixture, 1_001);
			const groupId = await createEmptyGroup(fixture);

			const refused = await send(fixture, groupId, members);
			expect(refused).toEqual({
				status: 400,
				answer: {
					schemas: ["urn:ietf:params:scim:api:messages:2.0:Error"],
					status: "400",
					detail: detail(1_000),
					scimType: "invalidValue",
				},
			});
			expect(fixture.data.scimGroupMember).toEqual([]);

			const accepted = await send(fixture, groupId, members.slice(0, 1_000));
			expect(accepted.answer.members).toHaveLength(1_000);
		},
	);

	it.each(memberWrites)(
		"$name accepts as many members as a raised limit and refuses one past it",
		async ({ send, detail }) => {
			const fixture = createFixture({ groups: { maxMembers: 1_200 } });
			const members = seedUsers(fixture, 1_201);
			const groupId = await createEmptyGroup(fixture);

			const refused = await send(fixture, groupId, members);
			expect(refused).toMatchObject({
				status: 400,
				answer: { detail: detail(1_200), scimType: "invalidValue" },
			});
			expect(fixture.data.scimGroupMember).toEqual([]);

			const accepted = await send(fixture, groupId, members.slice(0, 1_200));
			expect(accepted.answer.members).toHaveLength(1_200);
			expect(fixture.data.scimGroupMember).toHaveLength(1_200);
		},
	);

	it("counts the members a Group already has when a PATCH adds to a raised limit", async () => {
		const fixture = createFixture({ groups: { maxMembers: 1_200 } });
		const members = seedUsers(fixture, 1_201);
		const groupId = await createEmptyGroup(fixture);
		const add = (value: MemberReferences) =>
			sendGroupRequest(fixture, "PATCH", `/${groupId}`, {
				schemas: [PATCH_SCHEMA],
				Operations: [{ op: "add", path: "members", value }],
			});

		expect((await add(members.slice(0, 1_199))).status).toBe(200);
		expect((await add(members.slice(1_199, 1_200))).status).toBe(200);
		expect(await add(members.slice(1_200))).toMatchObject({
			status: 400,
			answer: {
				detail: "Groups cannot contain more than 1200 direct members",
			},
		});
		expect(fixture.data.scimGroupMember).toHaveLength(1_200);
	});

	it("reads and lists every member of a Group above the default limit", async () => {
		const fixture = createFixture({ groups: { maxMembers: 1_200 } });
		const group = await createGroupWithPersistedMembers(
			fixture,
			"Engineering",
			1_200,
		);
		await createGroupWithPersistedMembers(fixture, "Platform", 1_100);

		const single = await sendGroupRequest(fixture, "GET", `/${group.id}`);
		expect(single.answer.members).toHaveLength(1_200);
		const list = await sendGroupRequest(fixture, "GET", "");
		expect(list.answer.Resources).toEqual([
			expect.objectContaining({
				members: expect.objectContaining({ length: 1_200 }),
			}),
			expect.objectContaining({
				members: expect.objectContaining({ length: 1_100 }),
			}),
		]);
	});

	it.each(memberWrites)(
		"names the option in the server's log when it refuses a $name",
		async ({ send, detail }) => {
			const fixture = createFixture({ groups: { maxMembers: 2 } });
			const members = seedUsers(fixture, 3);
			const groupId = await createEmptyGroup(fixture);

			expect((await send(fixture, groupId, members)).status).toBe(400);
			expect(fixture.warnings).toEqual([
				`[scim] A request was refused: ${detail(2)}. If your directory has Groups this large, raise \`groups.maxMembers\` in scim().`,
			]);
		},
	);

	it.each([
		["GET", (groupId: string) => `/${groupId}`],
		["list", () => ""],
	] as const)(
		"names the option in the log when a %s finds a Group larger than a lowered limit",
		async (_name, pathOf) => {
			const fixture = createFixture({ groups: { maxMembers: 2 } });
			const group = await createGroupWithPersistedMembers(
				fixture,
				"Engineering",
				3,
			);

			const read = await sendGroupRequest(fixture, "GET", pathOf(group.id));
			expect(read).toMatchObject({
				status: 500,
				answer: {
					detail: "Persisted SCIM Group membership exceeds the server limit",
				},
			});
			expect(fixture.warnings).toEqual([
				expect.stringContaining("raise `groups.maxMembers` in scim()"),
			]);
		},
	);

	it("does not blame the limit for another invalid Group", async () => {
		const fixture = createFixture({ groups: { maxMembers: 2 } });

		const refused = await sendGroupRequest(fixture, "POST", "", {
			schemas: [GROUP_SCHEMA],
			members: [{ value: "" }],
		});

		expect(refused).toMatchObject({
			status: 400,
			answer: { scimType: "invalidValue" },
		});
		expect(fixture.warnings).toEqual([]);
	});

	it("leaves patch.maxTargets to bound the members of a single PATCH", async () => {
		const fixture = createFixture({
			groups: { maxMembers: 10 },
			patch: { maxTargets: 4 },
		});
		const members = seedUsers(fixture, 5);
		const groupId = await createEmptyGroup(fixture);
		const add = (value: MemberReferences) =>
			sendGroupRequest(fixture, "PATCH", `/${groupId}`, {
				schemas: [PATCH_SCHEMA],
				Operations: [{ op: "add", path: "members", value }],
			});

		expect(await add(members)).toMatchObject({
			status: 400,
			answer: { scimType: "tooMany" },
		});
		expect(fixture.warnings).toEqual([
			expect.stringContaining("raise `patch.maxTargets` in scim()"),
		]);

		// Smaller requests still fill the Group.
		expect((await add(members.slice(0, 4))).status).toBe(200);
		expect((await add(members.slice(4))).answer.members).toHaveLength(5);
	});

	it("never asks the database for more rows than an adapter accepts", async () => {
		const limits: number[] = [];
		const fixture = createFixture(
			{ groups: { maxMembers: Number.MAX_SAFE_INTEGER } },
			(adapter) => ({
				...adapter,
				findMany: async <Row>(
					input: Parameters<DBAdapter["findMany"]>[0],
				): Promise<Row[]> => {
					if (input.model === "scimGroupMember" && input.limit !== undefined) {
						limits.push(input.limit);
					}
					return adapter.findMany<Row>(input);
				},
			}),
		);
		const groupId = await createEmptyGroup(fixture);
		limits.length = 0;

		for (const path of [`/${groupId}`, ""]) {
			const read = await sendGroupRequest(fixture, "GET", path);
			expect(read.status).toBe(200);
		}

		expect(limits).toEqual([2_147_483_647, 2_147_483_647]);
	});

	it.each([
		[10_000, []],
		[
			10_001,
			[expect.stringMatching(/`groups\.maxMembers` is 10001\b.*above 10000/)],
		],
	])(
		"says at startup when maxMembers is above the size it was measured for: %i",
		async (maxMembers, expected) => {
			const { auth, warnings } = createFixture({ groups: { maxMembers } });

			await auth.$context;

			expect(warnings).toEqual(expected);
		},
	);

	it("publishes the configured limit in the OpenAPI schema", async () => {
		const { auth } = createFixture({ groups: { maxMembers: 1_200 } });

		const { paths } = await auth.api.generateOpenAPISchema();

		const members = { properties: { members: { maxItems: 1_200 } } };
		const answers = (schema: unknown) => ({
			content: { "application/scim+json": { schema } },
		});
		expect(paths).toMatchObject({
			"/scim/v2/Groups": {
				post: { responses: { "201": answers(members) } },
				get: {
					responses: {
						"200": answers({ properties: { Resources: { items: members } } }),
					},
				},
			},
		});
	});

	it.each([
		0,
		-1,
		1.5,
		Number.NaN,
		Number.POSITIVE_INFINITY,
		2 ** 53,
		"2000",
		null,
	])("refuses to start with maxMembers: %s", (maxMembers) => {
		const groups: SCIMOptions["groups"] = {};
		Reflect.set(groups, "maxMembers", maxMembers);

		expect(() => createFixture({ groups })).toThrow(
			"SCIM groups.maxMembers must be a positive integer.",
		);
	});

	it("refuses to start with groups that is not an object", () => {
		const options: Pick<SCIMOptions, "groups"> = {};
		Reflect.set(options, "groups", 2_000);

		expect(() => createFixture(options)).toThrow(
			"SCIM groups options must be an object.",
		);
	});
});
