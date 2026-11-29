import type { InvitationAsRead } from "./schema";

/**
 * An invitation as it reads now: one still stored as pending whose date has
 * passed reads as `"expired"`. Nothing sweeps the table, so the stored status
 * stays `"pending"` and this is worked out on the way out.
 */
export function asRead<T extends { status: string; expiresAt: Date }>(
	invitation: T,
	now: Date,
): InvitationAsRead<T> {
	return (
		invitation.status === "pending" && invitation.expiresAt < now
			? { ...invitation, status: "expired" }
			: invitation
	) as InvitationAsRead<T>;
}
