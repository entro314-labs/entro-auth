import { ArrowRight } from "lucide-react";
import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { searchProviders } from "../api";
import { Alert } from "../components/iris/alert/alert";
import { Button } from "../components/iris/button/button";
import { SearchField } from "../components/iris/search-field/search-field";
import { useApi, useDebounced, useNow } from "../hooks";
import { Link, navigate } from "../router";
import { routeHref } from "../routes";
import { ResultList, ResultSkeletons } from "./result-list";

const PREVIEW = 5;

/**
 * The search box with results as you type (debounced). Arrow Down moves from
 * the box into the results and Arrow Up and Down between them; Escape goes
 * back to the box; Enter in the box opens the full results page.
 */
export function LiveSearch({ autoFocus = false }: { autoFocus?: boolean }) {
	const [query, setQuery] = useState("");
	const settled = useDebounced(query.trim(), 220);
	const now = useNow();
	const [results, retry] = useApi(
		settled === "" ? null : `live:${settled}`,
		(signal) => searchProviders(settled, PREVIEW, signal),
	);
	const input = useRef<HTMLInputElement>(null);
	const list = useRef<HTMLDivElement>(null);

	function links(): HTMLAnchorElement[] {
		return Array.from(
			list.current?.querySelectorAll<HTMLAnchorElement>("ol a") ?? [],
		);
	}

	function onFieldKey(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === "ArrowDown") {
			const first = links()[0];
			if (first) {
				event.preventDefault();
				first.focus();
			}
		} else if (event.key === "Enter" && query.trim() !== "") {
			event.preventDefault();
			navigate(routeHref({ name: "search", query: query.trim() }));
		}
	}

	function onListKey(event: KeyboardEvent<HTMLDivElement>) {
		const all = links();
		const at = all.findIndex((link) => link === document.activeElement);
		if (at === -1) return;
		if (event.key === "ArrowDown" && at < all.length - 1) {
			event.preventDefault();
			all[at + 1]?.focus();
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			if (at === 0) input.current?.focus();
			else all[at - 1]?.focus();
		} else if (event.key === "Escape") {
			event.preventDefault();
			input.current?.focus();
		}
	}

	const providers =
		results.status === "done"
			? results.value
			: results.status === "loading"
				? results.previous
				: undefined;

	return (
		<div className="grid gap-4">
			<form
				role="search"
				onSubmit={(event) => {
					event.preventDefault();
					if (query.trim())
						navigate(routeHref({ name: "search", query: query.trim() }));
				}}
			>
				<SearchField
					ref={input}
					label="Search the directory"
					labelHidden
					value={query}
					onValueChange={setQuery}
					onKeyDown={onFieldKey}
					placeholder="Book a flight, or github.com"
					autoFocus={autoFocus}
					autoComplete="off"
					spellCheck={false}
					enterKeyHint="search"
					hint={
						<kbd className="voice rounded-chip border border-line px-1.5 py-0.5 text-micro text-ink-3">
							⌘K
						</kbd>
					}
					className="text-base"
				/>
			</form>
			<div
				ref={list}
				onKeyDown={onListKey}
				aria-live="polite"
				aria-busy={results.status === "loading"}
			>
				{results.status === "error" && (
					<Alert tone="danger" title="Search did not answer">
						<p>{results.problem.message}</p>
						<Button
							variant="secondary"
							size="sm"
							className="mt-3"
							onClick={retry}
						>
							Try again
						</Button>
					</Alert>
				)}
				{results.status === "loading" && !providers && (
					<ResultSkeletons count={2} />
				)}
				{providers && providers.length === 0 && settled !== "" && (
					<p className="rounded-card border border-dashed border-line px-5 py-6 text-sm text-ink-2">
						Nothing listed matches “{settled}”. Try other words, or a host such
						as example.com.
					</p>
				)}
				{providers && providers.length > 0 && (
					<div className="grid gap-3">
						<ResultList
							providers={providers}
							now={now}
							label={`Results for ${settled}`}
						/>
						<Link
							href={routeHref({ name: "search", query: settled })}
							className="voice inline-flex items-center gap-1.5 justify-self-start text-sm text-accent-ink no-underline hover:underline"
						>
							All results for “{settled}”{" "}
							<ArrowRight size={14} aria-hidden="true" />
						</Link>
					</div>
				)}
			</div>
		</div>
	);
}
