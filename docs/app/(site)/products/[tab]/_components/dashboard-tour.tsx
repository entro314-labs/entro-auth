"use client";

import { Badge } from "@/components/iris/badge/badge";
import type { BarChartDatum } from "@/components/iris/bar-chart/bar-chart";
import { BarChart } from "@/components/iris/bar-chart/bar-chart";
import { MetricCard } from "@/components/iris/metric-card/metric-card";
import { SortableDataTable } from "@/components/iris/sortable-data-table/sortable-data-table";
import type { DataColumn } from "@/components/iris/sortable-data-table/sortable-data-table";
import { StatusPill } from "@/components/iris/status-pill/status-pill";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@/components/iris/tabs/tabs";
import type { TimelineEvent } from "@/components/iris/timeline/timeline";
import { Timeline } from "@/components/iris/timeline/timeline";

/*
 * Everything below is sample data for a preview of the planned dashboard. Times are fixed so the server and
 * the browser render the same thing.
 */

const now = Date.UTC(2026, 11, 3, 15, 0);
const minutes = (count: number) => now - count * 60_000;

const daily = [
	812, 864, 790, 931, 1004, 968, 1102, 1048, 1121, 1187, 1093, 1210, 1246, 1284,
];
const dayFormat = new Intl.DateTimeFormat("en-US", {
	weekday: "short",
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});
const axisFormat = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});
const signIns: BarChartDatum[] = daily.map((value, index) => {
	const day = new Date(now - (daily.length - 1 - index) * 86_400_000);
	return {
		key: day.toISOString().slice(0, 10),
		label: dayFormat.format(day),
		axisLabel: axisFormat.format(day),
		value,
	};
});

interface UserRow extends Record<string, unknown> {
	id: string;
	name: string;
	email: string;
	method: string;
	sessions: number;
	lastSeen: string;
}

const users: UserRow[] = [
	{
		id: "u1",
		name: "Maya Okafor",
		email: "maya@acme.dev",
		method: "Passkey",
		sessions: 3,
		lastSeen: "2 min ago",
	},
	{
		id: "u2",
		name: "Jonas Weber",
		email: "jonas@acme.dev",
		method: "Password + TOTP",
		sessions: 1,
		lastSeen: "14 min ago",
	},
	{
		id: "u3",
		name: "Lea Martin",
		email: "lea@acme.dev",
		method: "GitHub",
		sessions: 2,
		lastSeen: "1 h ago",
	},
	{
		id: "u4",
		name: "Arjun Rao",
		email: "arjun@acme.dev",
		method: "Email code",
		sessions: 1,
		lastSeen: "3 h ago",
	},
	{
		id: "u5",
		name: "Sofia Costa",
		email: "sofia@acme.dev",
		method: "Passkey",
		sessions: 4,
		lastSeen: "Yesterday",
	},
	{
		id: "u6",
		name: "Tomás Silva",
		email: "tomas@northwind.dev",
		method: "Google",
		sessions: 1,
		lastSeen: "2 days ago",
	},
];

const userColumns: Array<DataColumn<UserRow>> = [
	{ key: "name", label: "User", sortable: true },
	{ key: "email", label: "Email", sortable: true },
	{ key: "method", label: "Signs in with", sortable: true },
	{ key: "sessions", label: "Sessions", sortable: true, numeric: true },
	{ key: "lastSeen", label: "Last seen" },
];

interface SessionRow extends Record<string, unknown> {
	id: string;
	user: string;
	device: string;
	address: string;
	started: string;
	status: "Active" | "Expired" | "Revoked";
}

const sessions: SessionRow[] = [
	{
		id: "s1",
		user: "Maya Okafor",
		device: "Safari on iOS",
		address: "203.0.113.24",
		started: "2 min ago",
		status: "Active",
	},
	{
		id: "s2",
		user: "Maya Okafor",
		device: "Chrome on macOS",
		address: "203.0.113.24",
		started: "4 h ago",
		status: "Active",
	},
	{
		id: "s3",
		user: "Jonas Weber",
		device: "Firefox on Linux",
		address: "198.51.100.7",
		started: "14 min ago",
		status: "Active",
	},
	{
		id: "s4",
		user: "Sofia Costa",
		device: "Edge on Windows",
		address: "192.0.2.61",
		started: "Yesterday",
		status: "Expired",
	},
	{
		id: "s5",
		user: "Lea Martin",
		device: "Chrome on Android",
		address: "198.51.100.90",
		started: "2 days ago",
		status: "Revoked",
	},
];

const sessionTone = {
	Active: "green",
	Expired: "neutral",
	Revoked: "red",
} as const;

const sessionColumns: Array<DataColumn<SessionRow>> = [
	{ key: "user", label: "User", sortable: true },
	{ key: "device", label: "Device", sortable: true },
	{
		key: "address",
		label: "IP address",
		render: (_, row) => (
			<span className="font-code text-xs">{row.address}</span>
		),
	},
	{ key: "started", label: "Started" },
	{
		key: "status",
		label: "Status",
		sortable: true,
		render: (_, row) => (
			<StatusPill tone={sessionTone[row.status]}>{row.status}</StatusPill>
		),
	},
];

interface OrganizationRow extends Record<string, unknown> {
	id: string;
	name: string;
	slug: string;
	members: number;
	invitations: number;
	created: string;
}

const organizations: OrganizationRow[] = [
	{
		id: "o1",
		name: "Acme",
		slug: "acme",
		members: 42,
		invitations: 3,
		created: "Mar 4, 2026",
	},
	{
		id: "o2",
		name: "Northwind",
		slug: "northwind",
		members: 17,
		invitations: 0,
		created: "Jun 18, 2026",
	},
	{
		id: "o3",
		name: "Globex",
		slug: "globex",
		members: 8,
		invitations: 2,
		created: "Sep 9, 2026",
	},
	{
		id: "o4",
		name: "Initech",
		slug: "initech",
		members: 5,
		invitations: 1,
		created: "Nov 27, 2026",
	},
];

const organizationColumns: Array<DataColumn<OrganizationRow>> = [
	{ key: "name", label: "Organization", sortable: true },
	{
		key: "slug",
		label: "Slug",
		render: (_, row) => <span className="font-code text-xs">{row.slug}</span>,
	},
	{ key: "members", label: "Members", sortable: true, numeric: true },
	{
		key: "invitations",
		label: "Pending invitations",
		sortable: true,
		numeric: true,
	},
	{ key: "created", label: "Created" },
];

const auditLog: TimelineEvent[] = [
	{
		id: "a1",
		at: minutes(2),
		actor: "Maya Okafor",
		title: "signed in with a passkey",
		meta: "Safari on iOS · 203.0.113.24",
		tone: "success",
	},
	{
		id: "a2",
		at: minutes(9),
		title: "Blocked 6 sign-in attempts from 198.51.100.200",
		meta: "Rate limit on /sign-in/email",
		tone: "danger",
	},
	{
		id: "a3",
		at: minutes(14),
		actor: "Jonas Weber",
		title: "signed in with a password and a TOTP code",
		meta: "Firefox on Linux",
	},
	{
		id: "a4",
		at: minutes(52),
		actor: "Lea Martin",
		title: "invited tomas@northwind.dev to Northwind as member",
		meta: "Organization: Northwind",
	},
	{
		id: "a5",
		at: minutes(185),
		actor: "Arjun Rao",
		title: "changed the role of Sofia Costa to admin",
		meta: "Organization: Acme",
	},
	{
		id: "a6",
		at: minutes(1500),
		actor: "Sofia Costa",
		title: "revoked 2 sessions",
		meta: "Chrome on Android, Edge on Windows",
	},
];

const tabs = [
	{ value: "overview", label: "Overview" },
	{ value: "users", label: "Users" },
	{ value: "sessions", label: "Sessions" },
	{ value: "organizations", label: "Organizations" },
	{ value: "audit", label: "Audit log" },
];

/**
 * A walk through the planned Entro Auth Infrastructure dashboard: overview, users, sessions, organizations
 * and the audit log, built from working Iris components with sample data. It is marked as in development
 * because dash.auth.entro314.com does not run yet.
 */
export function DashboardTour() {
	return (
		<div className="rounded-window bg-canvas p-2 shadow-raised">
			<div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
				<span className="voice text-xs text-ink-2">
					dash.auth.entro314.com · preview with sample data
				</span>
				<Badge tone="warning" variant="soft" size="sm">
					In development
				</Badge>
			</div>
			<div className="rounded-card bg-page p-3">
				<Tabs defaultValue="overview" variant="underline">
					<TabsList className="overflow-x-auto">
						{tabs.map((tab) => (
							<TabsTrigger key={tab.value} value={tab.value}>
								{tab.label}
							</TabsTrigger>
						))}
					</TabsList>
					<TabsContent value="overview" className="grid gap-3 pt-3">
						<div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
							<MetricCard
								label="Sign-ins today"
								value={1284}
								context="vs 1,246 yesterday"
								change="+3.0%"
							/>
							<MetricCard
								label="Active users"
								value={312}
								context="in the last 24 hours"
								change="+12"
							/>
							<MetricCard
								label="Blocked attempts"
								value={17}
								context="rate limit and captcha"
								change="−5"
							/>
						</div>
						<div className="rounded-card border border-line bg-surface p-5">
							<BarChart
								data={signIns}
								label="Sign-ins"
								period={`${signIns[0]?.axisLabel ?? ""} to ${signIns.at(-1)?.axisLabel ?? ""}, 2026`}
								averageLabel="Daily average"
								valueLabel="Sign-ins"
								categoryLabel="Day"
								showAverage
								height={200}
							/>
						</div>
					</TabsContent>
					<TabsContent value="users" className="pt-3">
						<SortableDataTable
							rows={users}
							columns={userColumns}
							rowKey="id"
							caption="Users"
							itemName={{ one: "user", other: "users" }}
							defaultSort={{ key: "name", direction: "asc" }}
						/>
					</TabsContent>
					<TabsContent value="sessions" className="pt-3">
						<SortableDataTable
							rows={sessions}
							columns={sessionColumns}
							rowKey="id"
							caption="Sessions"
							itemName={{ one: "session", other: "sessions" }}
						/>
					</TabsContent>
					<TabsContent value="organizations" className="pt-3">
						<SortableDataTable
							rows={organizations}
							columns={organizationColumns}
							rowKey="id"
							caption="Organizations"
							itemName={{ one: "organization", other: "organizations" }}
							defaultSort={{ key: "members", direction: "desc" }}
						/>
					</TabsContent>
					<TabsContent value="audit" className="pt-3">
						<div className="rounded-card border border-line bg-surface p-4">
							<Timeline
								events={auditLog}
								now={now}
								label="Audit log"
								maxHeight={380}
							/>
						</div>
					</TabsContent>
				</Tabs>
			</div>
		</div>
	);
}
