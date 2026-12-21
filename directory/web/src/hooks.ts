import { useEffect, useEffectEvent, useState } from "react";
import type { ApiError, ApiResult } from "./api";

/** `value` once it has stopped changing for `delay` milliseconds. */
export function useDebounced<T>(value: T, delay: number): T {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setSettled(value), delay);
		return () => clearTimeout(timer);
	}, [value, delay]);
	return settled;
}

/** The current time, refreshed every `interval` milliseconds, for relative labels. */
export function useNow(interval = 30_000): number {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), interval);
		return () => clearInterval(timer);
	}, [interval]);
	return now;
}

export type Loadable<T> =
	| { status: "idle" }
	| { status: "loading"; previous?: T }
	| { status: "done"; value: T }
	| { status: "error"; problem: ApiError };

/**
 * Loads `load(signal)` whenever `key` changes (nothing while it is `null`),
 * cancelling the request still in flight, and keeps the previous value while
 * the next one loads so lists do not jump.
 */
export function useApi<T>(
	key: string | null,
	load: (signal: AbortSignal) => Promise<ApiResult<T>>,
): [Loadable<T>, () => void] {
	const [state, setState] = useState<Loadable<T>>({ status: "idle" });
	const [attempt, setAttempt] = useState(0);
	// `load` is rebuilt on every render; `key` says when it asks for something else.
	const run = useEffectEvent(load);
	useEffect(() => {
		if (key === null) {
			setState({ status: "idle" });
			return;
		}
		const controller = new AbortController();
		setState((current) => ({
			status: "loading",
			previous:
				current.status === "done"
					? current.value
					: current.status === "loading"
						? current.previous
						: undefined,
		}));
		run(controller.signal).then(
			(result) => {
				if (controller.signal.aborted) return;
				setState(
					result.ok
						? { status: "done", value: result.value }
						: { status: "error", problem: result.problem },
				);
			},
			(error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					problem: {
						status: 0,
						error: "unexpected",
						message: error instanceof Error ? error.message : String(error),
					},
				});
			},
		);
		return () => controller.abort();
	}, [key, attempt]);
	return [state, () => setAttempt((n) => n + 1)];
}
