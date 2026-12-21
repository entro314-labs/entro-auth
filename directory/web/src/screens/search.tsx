import { SearchX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { searchProviders } from "../api";
import { Alert } from "../components/iris/alert/alert";
import { Button } from "../components/iris/button/button";
import { EmptyState } from "../components/iris/empty-state/empty-state";
import { SearchField } from "../components/iris/search-field/search-field";
import { useApi, useNow } from "../hooks";
import { navigate } from "../router";
import { routeHref } from "../routes";
import { ResultList, ResultSkeletons } from "../ui/result-list";
import { VerifiedNote } from "../ui/verified-note";

const LIMIT = 50;

/** Search results, with the query in the URL so a page of results can be shared. */
export default function Search({ query }: { query: string }) {
	const [text, setText] = useState(query);
	const now = useNow();
	const typing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	// The box follows the URL when it changes from outside (back and
	// forward, the palette, a link), dropping any update still pending.
	useEffect(() => {
		clearTimeout(typing.current);
		setText(query);
	}, [query]);
	useEffect(() => () => clearTimeout(typing.current), []);

	// The URL follows the box once typing pauses, without a history entry
	// per keystroke.
	function onType(next: string) {
		setText(next);
		clearTimeout(typing.current);
		typing.current = setTimeout(() => {
			navigate(routeHref({ name: "search", query: next.trim() }), {
				replace: true,
			});
		}, 250);
	}

	const active = query.trim();
	const [results, retry] = useApi(
		active === "" ? null : `search:${active}`,
		(signal) => searchProviders(active, LIMIT, signal),
	);
	const providers =
		results.status === "done"
			? results.value
			: results.status === "loading"
				? results.previous
				: undefined;

	return (
		<div className="mx-auto grid w-full max-w-3xl gap-8 px-5 pt-12 sm:px-8 sm:pt-16">
			<div className="grid gap-4">
				<h1 className="display text-[32px] text-ink sm:text-[40px]">Search</h1>
				<form
					role="search"
					onSubmit={(event) => {
						event.preventDefault();
						navigate(routeHref({ name: "search", query: text.trim() }), {
							replace: true,
						});
					}}
				>
					<SearchField
						label="Search the directory"
						labelHidden
						value={text}
						onValueChange={onType}
						placeholder="What do you need done, or which host?"
						autoFocus={query === ""}
						autoComplete="off"
						spellCheck={false}
						enterKeyHint="search"
					/>
				</form>
				<p className="voice text-micro text-ink-3" aria-live="polite">
					{active === ""
						? "Words search names, descriptions and capabilities. A host such as example.com returns that exact host."
						: results.status === "done"
							? `${results.value.length} ${results.value.length === 1 ? "listing" : "listings"} for “${active}”`
							: results.status === "loading"
								? `Searching for “${active}”`
								: ""}
				</p>
				<VerifiedNote />
			</div>

			{results.status === "error" && (
				<Alert
					tone={results.problem.status === 429 ? "warning" : "danger"}
					title={
						results.problem.status === 429
							? "Too many searches"
							: "Search did not answer"
					}
				>
					<p>
						{results.problem.message}
						{results.problem.retryAfter
							? ` Try again in ${results.problem.retryAfter} seconds.`
							: ""}
					</p>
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
				<ResultSkeletons count={4} />
			)}
			{providers && providers.length === 0 && (
				<EmptyState
					icon={<SearchX size={20} strokeWidth={1.75} aria-hidden="true" />}
					title={`Nothing listed matches “${active}”`}
					description="Try fewer or other words. A service that is not listed yet can be added by its owner, or by anyone, from its origin."
					action={
						<Button
							variant="secondary"
							size="sm"
							href={routeHref({ name: "submit", origin: "" })}
						>
							List a service
						</Button>
					}
				/>
			)}
			{providers && providers.length > 0 && (
				<div
					className={
						results.status === "loading"
							? "opacity-60 transition-opacity"
							: "transition-opacity"
					}
				>
					<ResultList
						providers={providers}
						now={now}
						label={`Results for ${active}`}
						numbered
					/>
				</div>
			)}
		</div>
	);
}
