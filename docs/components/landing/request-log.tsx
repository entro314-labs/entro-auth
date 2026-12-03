"use client";

import { Badge } from "@/components/iris/badge/badge";
import { LogStream } from "@/components/iris/log-stream/log-stream";
import type { LogLine } from "@/components/iris/log-stream/log-stream";

const at = (seconds: number) =>
	new Date(Date.UTC(2026, 11, 3, 14, 2, seconds)).toISOString();

/** An example of what an auth server sees: sign-ins, a held two-factor step, a refusal, a passkey, an invite. */
const lines: LogLine[] = [
	{
		id: "1",
		time: at(1),
		level: "info",
		message: "POST /sign-in/email 200 · 41 ms",
		requestId: "req_7Hq2",
	},
	{
		id: "2",
		time: at(1),
		level: "warn",
		message: "two-factor required · redirect held for /two-factor",
		requestId: "req_7Hq2",
	},
	{
		id: "3",
		time: at(9),
		level: "info",
		message: "POST /two-factor/verify-totp 200 · 18 ms",
		requestId: "req_9Kd4",
	},
	{
		id: "4",
		time: at(9),
		level: "debug",
		message: "set-cookie entro-auth.session_token · HttpOnly · SameSite=Lax",
		requestId: "req_9Kd4",
	},
	{
		id: "5",
		time: at(9),
		level: "info",
		message: "session created · expires in 7 d",
		requestId: "req_9Kd4",
	},
	{
		id: "6",
		time: at(22),
		level: "error",
		message: "POST /sign-in/email 401 · INVALID_EMAIL_OR_PASSWORD",
		requestId: "req_2Mx8",
	},
	{
		id: "7",
		time: at(23),
		level: "warn",
		message: "rate limit · 4 of 10 for /sign-in/email",
		requestId: "req_2Mx8",
	},
	{
		id: "8",
		time: at(31),
		level: "info",
		message: "POST /passkey/verify-authentication 200 · 64 ms",
		requestId: "req_5Lp1",
	},
	{
		id: "9",
		time: at(31),
		level: "info",
		message: "session renewed · token rotated, id kept",
		requestId: "req_5Lp1",
	},
	{
		id: "10",
		time: at(40),
		level: "info",
		message: "POST /organization/invite-member 200 · 33 ms",
		requestId: "req_3Wn6",
	},
];

/** The hero's window: an example request log, labelled as an example. */
export function RequestLog() {
	return (
		<div className="rounded-window bg-surface p-2 shadow-raised">
			<div className="flex items-center justify-between gap-3 px-3 py-2">
				<span className="voice truncate text-code-sm text-ink-2">
					/api/auth · example log
				</span>
				<Badge tone="success" variant="soft" size="sm">
					Live
				</Badge>
			</div>
			<LogStream lines={lines} label="Example auth request log" height={300} />
		</div>
	);
}
