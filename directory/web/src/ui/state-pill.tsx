import type { ListingState } from "../api";
import { StatusPill } from "../components/iris/status-pill/status-pill";

const LABEL: Record<ListingState, string> = {
	verified: "Verified",
	stale: "Failing checks",
	removed: "Removed",
};

const TONE = { verified: "green", stale: "orange", removed: "red" } as const;

/** A listing's state as a pill: green verified, orange failing, red removed. The label always says it. */
export function StatePill({ state }: { state: ListingState }) {
	return <StatusPill tone={TONE[state]}>{LABEL[state]}</StatusPill>;
}
