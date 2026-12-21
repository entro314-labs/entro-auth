import {
	ArrowUpRight,
	FileSearch,
	KeyRound,
	RefreshCw,
	ShieldCheck,
	TriangleAlert,
	XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getListing, submitOrigin } from "../api";
import type { ApiError, Listing } from "../api";
import { Alert } from "../components/iris/alert/alert";
import { Badge } from "../components/iris/badge/badge";
import { Button } from "../components/iris/button/button";
import { CopyField } from "../components/iris/copy-field/copy-field";
import { EmptyState } from "../components/iris/empty-state/empty-state";
import { SectionHeader } from "../components/iris/section-header/section-header";
import { Skeleton } from "../components/iris/skeleton/skeleton";
import { Timeline } from "../components/iris/timeline/timeline";
import type { TimelineEvent } from "../components/iris/timeline/timeline";
import {
	absoluteTime,
	answeredFromRecentCheck,
	describeEvent,
	httpsHref,
	recentChanges,
	relativeTime,
} from "../format";
import { useApi, useNow } from "../hooks";
import { routeHref } from "../routes";
import { ChangeBadges } from "../ui/change-badges";
import { ProtocolBadges } from "../ui/protocol-badges";
import { StatePill } from "../ui/state-pill";

const EVENT_ICON = {
	size: 14,
	strokeWidth: 1.75,
	"aria-hidden": true,
} as const;

function eventIcon(kind: string) {
	switch (kind) {
		case "listed":
		case "restored":
			return <ShieldCheck {...EVENT_ICON} />;
		case "keys_changed":
			return <KeyRound {...EVENT_ICON} />;
		case "document_changed":
			return <FileSearch {...EVENT_ICON} />;
		case "stale":
			return <TriangleAlert {...EVENT_ICON} />;
		default:
			return <XCircle {...EVENT_ICON} />;
	}
}

function Section({
	title,
	children,
	id,
}: {
	title: string;
	children: ReactNode;
	id: string;
}) {
	return (
		<section className="grid content-start gap-4" aria-labelledby={id}>
			<h2
				id={id}
				className="voice text-micro tracking-[0.08em] text-ink-2 uppercase"
			>
				{title}
			</h2>
			{children}
		</section>
	);
}

function When({
	iso,
	now,
	due = false,
}: {
	iso: string;
	now: number;
	due?: boolean;
}) {
	const at = Date.parse(iso);
	const words = due && at <= now ? "Due now" : (relativeTime(iso, now) ?? iso);
	return (
		<span className="grid">
			<time dateTime={iso}>{words}</time>
			<span className="voice text-micro text-ink-3">{absoluteTime(iso)}</span>
		</span>
	);
}

function Facts({ listing, now }: { listing: Listing; now: number }) {
	const rows: { term: string; value: ReactNode }[] = [
		{
			term: "Host",
			value: <span className="voice text-xs break-all">{listing.host}</span>,
		},
		{
			term: "Issuer",
			value: (
				<span className="voice text-xs break-all">
					{listing.provider.issuer}
				</span>
			),
		},
		{
			term: "Document read from",
			value: (
				<span className="voice text-xs break-all">{listing.discovery_url}</span>
			),
		},
		{
			term: "Protocol version",
			value: <span className="voice text-xs">{listing.provider.version}</span>,
		},
		{ term: "Listed", value: <When iso={listing.listed_at} now={now} /> },
		{
			term: "Last verified",
			value: <When iso={listing.verified_at} now={now} />,
		},
		{
			term: "Last checked",
			value: <When iso={listing.checked_at} now={now} />,
		},
	];
	if (listing.state !== "removed") {
		rows.push({
			term: "Next check",
			value: <When iso={listing.next_check_at} now={now} due />,
		});
	}
	if (listing.failing_since) {
		rows.push({
			term: "Failing since",
			value: <When iso={listing.failing_since} now={now} />,
		});
	}
	return (
		<dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(9rem,auto)_1fr]">
			{rows.map((row) => (
				<div key={row.term} className="contents">
					<dt className="text-ink-3">{row.term}</dt>
					<dd className="min-w-0 text-ink">{row.value}</dd>
				</div>
			))}
		</dl>
	);
}

function ListingView({
	listing,
	now,
	onCheck,
	checking,
	checkProblem,
	checkedRecently,
}: {
	listing: Listing;
	now: number;
	onCheck: () => void;
	checking: boolean;
	checkProblem: ApiError | null;
	/** The last check answered from the ten-minute window, not a new fetch. */
	checkedRecently: boolean;
}) {
	const site = httpsHref(listing.url);
	const events: TimelineEvent[] = listing.history.map((event, index) => {
		const described = describeEvent(event.kind, event.detail);
		return {
			id: `${event.at}-${index}`,
			at: event.at,
			title: described.title,
			meta: described.meta,
			tone: described.tone,
			icon: eventIcon(event.kind),
		};
	});
	const endpoints = Object.entries(listing.provider.endpoints);

	return (
		<div className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-12 sm:px-8 sm:pt-16">
			<SectionHeader
				level="page"
				eyebrow={listing.host}
				title={listing.provider.provider_name}
				marker={
					<span className="flex flex-wrap items-center gap-1.5">
						<StatePill state={listing.state} />
						<ChangeBadges directory={listing.provider.directory} now={now} />
					</span>
				}
				description={listing.provider.description || undefined}
				actions={
					<>
						<Button variant="primary" onClick={onCheck} loading={checking}>
							<RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
							Check again now
						</Button>
						{site && (
							<Button
								variant="secondary"
								href={site}
								target="_blank"
								rel="noopener noreferrer nofollow"
							>
								Open {listing.host}
								<ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
							</Button>
						)}
					</>
				}
			/>

			{recentChanges(listing.provider.directory, now).length > 0 && (
				<Alert
					tone="warning"
					title="Keys or connection details changed recently"
				>
					<p>
						A key rotation and a takeover of the origin look the same from here.
						If you connected to {listing.host} before the change, confirm with
						the service's owner that it was theirs, and compare the key
						thumbprints below with the ones you saw then.
					</p>
				</Alert>
			)}
			{checkedRecently && (
				<Alert tone="info" title="Checked in the last ten minutes">
					<p>
						This listing was verified at {absoluteTime(listing.checked_at)}. A
						listing is checked at most once every ten minutes, so the directory
						returned that result without fetching again.
					</p>
				</Alert>
			)}
			{checkProblem && (
				<Alert
					tone={checkProblem.status === 429 ? "warning" : "danger"}
					title="The check did not pass"
				>
					<p className="break-words">{checkProblem.message}</p>
					{checkProblem.retryAfter && (
						<p className="mt-1">
							Try again in {Math.ceil(checkProblem.retryAfter / 60)} minutes.
						</p>
					)}
				</Alert>
			)}
			{listing.state !== "verified" && listing.last_error && (
				<Alert
					tone={listing.state === "removed" ? "danger" : "warning"}
					title={
						listing.state === "removed"
							? "Removed from the directory"
							: "The last check failed"
					}
				>
					<p className="break-words">{listing.last_error}</p>
					<p className="mt-1 text-ink-2">
						{listing.state === "removed"
							? "Its record stays here. Submitting the origin again lists it once its document verifies."
							: "It is out of search until a check passes. After seven days of failed checks it is removed."}
					</p>
				</Alert>
			)}

			<div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
				<div className="grid content-start gap-12">
					<Section title="Endpoints" id="endpoints">
						<ul className="grid gap-3">
							{endpoints.map(([name, url]) => (
								<li key={name}>
									<CopyField label={name} value={url} size="sm" />
								</li>
							))}
						</ul>
					</Section>

					<Section title="Capabilities" id="capabilities">
						{listing.capabilities.length === 0 ? (
							<p className="text-sm text-ink-2">
								None indexed. The provider's capability list was empty or needs
								a signed-in agent to read.
							</p>
						) : (
							<ul className="grid gap-2 sm:grid-cols-2">
								{listing.capabilities.map((capability) => (
									<li
										key={capability.name}
										className="grid gap-1 rounded-control border border-line bg-surface px-4 py-3"
									>
										<span className="voice text-sm break-all text-ink">
											{capability.name}
										</span>
										{capability.description && (
											<span className="text-sm text-ink-2">
												{capability.description}
											</span>
										)}
									</li>
								))}
							</ul>
						)}
					</Section>

					<Section title="History" id="history">
						{events.length === 0 ? (
							<p className="text-sm text-ink-2">No events yet.</p>
						) : (
							<Timeline
								events={events}
								now={now}
								label={`History of ${listing.host}`}
								timeZone="UTC"
								headingLevel={3}
							/>
						)}
					</Section>
				</div>

				<aside className="grid content-start gap-10">
					<Section title="Record" id="record">
						<Facts listing={listing} now={now} />
					</Section>

					<Section title="Protocol" id="protocol">
						<div className="grid gap-3 text-sm">
							<ProtocolBadges
								modes={listing.provider.modes}
								approvalMethods={listing.provider.approval_methods}
								size="md"
							/>
							{listing.provider.algorithms.length > 0 && (
								<ul
									className="flex flex-wrap gap-1.5"
									aria-label="Key algorithms"
								>
									{listing.provider.algorithms.map((algorithm) => (
										<li key={algorithm}>
											<Badge size="sm" variant="outline">
												{algorithm}
											</Badge>
										</li>
									))}
								</ul>
							)}
						</div>
					</Section>

					<Section title="Keys" id="keys">
						{listing.jwk_thumbprints.length === 0 ? (
							<p className="text-sm text-ink-2">
								The document names no JWK Set.
							</p>
						) : (
							<ul className="grid gap-3">
								{listing.jwk_thumbprints.map((thumbprint, index) => (
									<li key={thumbprint}>
										<CopyField
											value={thumbprint}
											size="sm"
											label={`Key ${index + 1} of ${listing.jwk_thumbprints.length}: SHA-256 thumbprint (RFC 7638)`}
										/>
									</li>
								))}
							</ul>
						)}
					</Section>

					<Alert tone="info" title="What verified means">
						<p>
							When it was last checked, this origin served its own discovery
							document over https, naming itself as the issuer, with endpoints
							on its own host. That is all a listing proves. The name and
							description are the provider's own words: they say nothing about
							who runs the service or whether it does what it says. Confirm the
							host, {listing.host}, with the person you act for.
						</p>
					</Alert>
				</aside>
			</div>
		</div>
	);
}

/** One listing, by host: its record, endpoints, keys, capabilities and history. */
export default function ListingPage({ host }: { host: string }) {
	const now = useNow();
	const [loaded, reload] = useApi(`listing:${host}`, (signal) =>
		getListing(host, signal),
	);
	const [fresh, setFresh] = useState<Listing | null>(null);
	const [checking, setChecking] = useState(false);
	const [checkProblem, setCheckProblem] = useState<ApiError | null>(null);
	const [checkedRecently, setCheckedRecently] = useState(false);

	useEffect(() => {
		setFresh(null);
		setCheckProblem(null);
		setCheckedRecently(false);
	}, [host]);

	async function check(listing: Listing) {
		setChecking(true);
		setCheckProblem(null);
		setCheckedRecently(false);
		const requestedAt = Date.now();
		const result = await submitOrigin(listing.url);
		setChecking(false);
		if (result.ok) {
			setFresh(result.value);
			setCheckedRecently(
				answeredFromRecentCheck(result.value.checked_at, requestedAt),
			);
		} else {
			setCheckProblem(result.problem);
			reload();
		}
	}

	if (loaded.status === "error") {
		return (
			<div className="mx-auto w-full max-w-3xl px-5 pt-16 sm:px-8">
				<EmptyState
					title={
						loaded.problem.status === 404
							? `${host} is not listed`
							: "The listing did not load"
					}
					description={
						loaded.problem.status === 404
							? "The directory has no record of this host. If it serves an Agent Auth discovery document, it can be listed."
							: loaded.problem.message
					}
					action={
						loaded.problem.status === 404 ? (
							<Button
								variant="primary"
								size="sm"
								href={routeHref({ name: "submit", origin: `https://${host}` })}
							>
								List {host}
							</Button>
						) : (
							<Button variant="secondary" size="sm" onClick={reload}>
								Try again
							</Button>
						)
					}
				/>
			</div>
		);
	}
	const listing = fresh ?? (loaded.status === "done" ? loaded.value : null);
	if (!listing) {
		return (
			<div
				className="mx-auto grid w-full max-w-6xl gap-10 px-5 pt-12 sm:px-8 sm:pt-16"
				aria-busy="true"
			>
				<span className="sr-only" role="status">
					Loading the listing
				</span>
				<Skeleton lines={3} className="max-w-xl" />
				<div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
					<Skeleton lines={8} />
					<Skeleton lines={6} />
				</div>
			</div>
		);
	}
	return (
		<ListingView
			listing={listing}
			now={now}
			onCheck={() => void check(listing)}
			checking={checking}
			checkProblem={checkProblem}
			checkedRecently={checkedRecently}
		/>
	);
}
