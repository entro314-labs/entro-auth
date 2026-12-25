// Entro Auth checks the plugin's schema at runtime: a changed table breaks every request until the
// host migrates. So the schema is pinned here, and any change to it is deliberate and announced.
// These are the tables 2.2.0, the package's first release, made.
import { expect, it } from "vitest";
import { scimProvisioning } from "../../src";

const tables = {
	scimProvisioningJob: [
		"key",
		"targetId",
		"userId",
		"version",
		"attempts",
		"nextAttemptAt",
		"lockedUntil",
		"failed",
		"lastError",
		"lastStatus",
		"kind",
		"createdAt",
		"updatedAt",
	],
	scimProvisioningLink: [
		"key",
		"targetId",
		"userId",
		"remoteId",
		"userName",
		"externalId",
		"active",
		"adopted",
		"syncedAt",
	],
	scimProvisioningGroupLink: [
		"key",
		"targetId",
		"organizationId",
		"kind",
		"subjectId",
		"remoteId",
		"displayName",
		"adopted",
		"syncedAt",
	],
};

it("the tables are the released ones", () => {
	const schema = scimProvisioning({ targets: [] }).schema as Record<
		string,
		{ fields: Record<string, { required?: boolean }> }
	>;
	expect(
		Object.fromEntries(
			Object.entries(schema).map(([model, s]) => [
				model,
				Object.keys(s.fields),
			]),
		),
	).toEqual(tables);
	// Optional since 2.2.0: making one required would be a migration for every host.
	expect(schema.scimProvisioningGroupLink?.fields.kind?.required).toBe(false);
	expect(schema.scimProvisioningGroupLink?.fields.subjectId?.required).toBe(
		false,
	);
	expect(schema.scimProvisioningGroupLink?.fields.adopted?.required).toBe(
		false,
	);
	// Jobs are indexed by target.
	expect(schema.scimProvisioningJob?.fields.targetId).toMatchObject({
		index: true,
	});
});
