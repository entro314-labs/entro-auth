"use client";

import { Badge } from "@/components/iris/badge/badge";
import { MetricCard } from "@/components/iris/metric-card/metric-card";
import { SortableDataTable } from "@/components/iris/sortable-data-table/sortable-data-table";
import type { DataColumn } from "@/components/iris/sortable-data-table/sortable-data-table";
import { Sparkline } from "@/components/iris/sparkline/sparkline";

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
];

const columns: Array<DataColumn<UserRow>> = [
	{ key: "name", label: "User", sortable: true },
	{ key: "email", label: "Email", sortable: true },
	{ key: "method", label: "Signs in with", sortable: true },
	{ key: "sessions", label: "Sessions", sortable: true, numeric: true },
	{ key: "lastSeen", label: "Last seen" },
];

const signIns = [
	812, 864, 790, 931, 1004, 968, 1102, 1048, 1121, 1187, 1093, 1210, 1246, 1284,
];

/**
 * A preview of the planned Entro Auth Infrastructure dashboard, built from the same Iris components, with
 * sample data. It is marked as in development because dash.auth.entro314.com does not run yet.
 */
export function DashboardPreview() {
	return (
		<div className="rounded-window bg-canvas p-2 shadow-raised">
			<div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
				<span className="voice text-code-sm text-ink-2">
					dash.auth.entro314.com · preview with sample data
				</span>
				<Badge tone="warning" variant="soft" size="sm">
					In development
				</Badge>
			</div>
			<div className="grid gap-3 rounded-card bg-page p-3">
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
				<div className="grid grid-cols-[1fr_2fr] gap-3 max-[900px]:grid-cols-1">
					<div className="grid content-start gap-2 rounded-card border border-line bg-surface p-5">
						<Sparkline
							data={signIns}
							label="Sign-ins, last 14 days"
							value="1,284"
							change="+58% in 14 days"
							width={260}
							height={72}
						/>
					</div>
					<div className="min-w-0 overflow-x-auto rounded-card border border-line bg-surface">
						<SortableDataTable
							rows={users}
							columns={columns}
							rowKey="id"
							caption="Recent users"
							itemName={{ one: "user", other: "users" }}
							defaultSort={{ key: "name", direction: "asc" }}
						/>
					</div>
				</div>
			</div>
		</div>
	);
}
