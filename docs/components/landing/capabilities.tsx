"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { AgentTrace } from "@/components/iris/agent-trace/agent-trace";
import { SignIn } from "@/components/iris/blocks/sign-in/sign-in";
import { PermissionsMatrix } from "@/components/iris/permissions-matrix/permissions-matrix";
import type { PermissionGrants } from "@/components/iris/permissions-matrix/permissions-matrix";
import { Terminal } from "@/components/iris/terminal/terminal";
import { Link } from "@/components/locale-link";

const roles = [
	{ id: "owner", label: "Owner" },
	{ id: "admin", label: "Admin", inherits: "member" },
	{ id: "member", label: "Member" },
];
const capabilities = [
	{ id: "invite", label: "Invite members", group: "Members" },
	{ id: "remove", label: "Remove members", group: "Members" },
	{ id: "billing", label: "Manage billing", group: "Organization" },
	{ id: "delete", label: "Delete organization", group: "Organization" },
];
const initialGrants: PermissionGrants = {
	owner: { invite: true, remove: true, billing: true, delete: true },
	admin: { invite: true, remove: true, billing: false, delete: false },
	member: { invite: false, remove: false, billing: false, delete: false },
};

/**
 * One cell of the 2×2 grid. The grid echoes the padlock's body: the outer corners are round, the inner ones
 * tight (see `.quadrants` below).
 */
function Quadrant({
	index,
	swatch,
	label,
	path,
	title,
	href,
	children,
}: {
	index: string;
	swatch: string;
	label: string;
	path: string;
	title: string;
	href: string;
	children: ReactNode;
}) {
	return (
		<article className="grid min-w-0 content-start gap-5 bg-surface p-7 shadow-card max-[900px]:p-5">
			<header className="flex items-center gap-3 border-b border-line pb-4">
				<span className="voice text-code text-record">{index}</span>
				<span className={`size-3 rounded-[3px] ${swatch}`} aria-hidden="true" />
				<Link
					href={href}
					className="text-label font-semibold text-ink no-underline hover:text-accent-ink"
				>
					{label}
				</Link>
				<span className="voice ml-auto truncate text-code-sm text-ink-3 max-[500px]:hidden">
					{path}
				</span>
			</header>
			<h3 className="display text-[28px] max-[500px]:text-[24px]">{title}</h3>
			<div className="min-w-0">{children}</div>
		</article>
	);
}

/** "What's in the box": four working components, one per pillar. */
export function Capabilities() {
	const [grants, setGrants] = useState(initialGrants);
	return (
		<div className="grid grid-cols-2 gap-3 max-[900px]:grid-cols-1 [&>*:nth-child(1)]:rounded-[36px_10px_10px_10px] [&>*:nth-child(2)]:rounded-[10px_36px_10px_10px] [&>*:nth-child(3)]:rounded-[10px_10px_10px_36px] [&>*:nth-child(4)]:rounded-[10px_10px_36px_10px] max-[900px]:[&>*]:rounded-surface">
			<Quadrant
				index="01"
				swatch="bg-ink"
				label="Sign in"
				path="/passkey/* · /two-factor/*"
				title="Passkeys first, passwords when you want them."
				href="/docs/plugins/passkey"
			>
				<div className="mx-auto max-w-[380px]">
					<SignIn
						passkey
						demoCode="314159"
						labels={{ title: "Sign in to Acme" }}
					/>
					<p className="mt-3 text-center text-xs text-ink-3">
						Built with an{" "}
						<Link
							href="/docs/integrations/iris-ui"
							className="text-accent-ink no-underline hover:underline"
						>
							Iris UI block
						</Link>{" "}
						and{" "}
						<code className="voice text-[11px]">
							@entro314labs/entro-auth-iris
						</code>
						.
					</p>
				</div>
			</Quadrant>
			<Quadrant
				index="02"
				swatch="bg-mark-amber"
				label="Organizations"
				path="/organization/*"
				title="Roles you define in code, enforced on every route."
				href="/docs/plugins/organization"
			>
				<PermissionsMatrix
					roles={roles}
					capabilities={capabilities}
					value={grants}
					onSave={setGrants}
					label="Organization roles"
				/>
			</Quadrant>
			<Quadrant
				index="03"
				swatch="bg-mark-deep"
				label="Agents"
				path="/agent/*"
				title="Agents act for a user, within what they approved."
				href="/docs/plugins/agent-auth"
			>
				<AgentTrace
					defaultOpen
					items={[
						{
							kind: "reasoning",
							id: "r1",
							text: "I need to read this user’s invoices, so I ask for that capability first.",
						},
						{
							kind: "tool",
							id: "t1",
							verb: "Requested",
							chip: "invoices:read",
							status: "done",
							durationMs: 120,
						},
						{
							kind: "tool",
							id: "t2",
							verb: "User approved",
							chip: "for 1 hour",
							status: "done",
							durationMs: 4200,
						},
						{
							kind: "tool",
							id: "t3",
							verb: "Called",
							chip: "GET /invoices",
							status: "done",
							durationMs: 86,
						},
						{
							kind: "tool",
							id: "t4",
							verb: "Refused",
							chip: "invoices:delete",
							status: "failed",
							error: "Not granted to this agent",
						},
					]}
				/>
			</Quadrant>
			<Quadrant
				index="04"
				swatch="bg-mark-blue"
				label="CLI"
				path="@entro314labs/entro-auth-cli"
				title="One command writes the tables your plugins need."
				href="/docs/concepts/cli"
			>
				<Terminal
					title="my-app"
					prompt="~/my-app"
					height={280}
					lines={[
						{
							kind: "command",
							text: "npx @entro314labs/entro-auth-cli@latest generate",
						},
						{ kind: "output", text: "preparing schema..." },
						{
							kind: "output",
							text: "✔ Do you want to generate the schema to ./auth-schema.ts? … yes",
						},
						{
							kind: "status",
							text: "Schema was generated successfully!",
							tone: "success",
						},
					]}
				/>
			</Quadrant>
		</div>
	);
}
