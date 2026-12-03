"use client";

import { useSyncExternalStore } from "react";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

const noSubscription = () => () => {};

/**
 * The path that was asked for, read in the browser. The server renders the page once for every
 * missing path, so it has no path to show and the line fills in after hydration.
 */
function useRequestedPath(): string | null {
	return useSyncExternalStore(
		noSubscription,
		() => window.location.pathname,
		() => null,
	);
}

/** The 404 page: the request that missed, as one line of a request log, and two ways back. */
export default function NotFound() {
	const path = useRequestedPath();
	return (
		<>
			<SiteHeader />
			<main id="main">
				<section className="relative isolate -mt-16 overflow-hidden pt-16">
					<div
						className="grid-paper absolute inset-0 -z-1"
						aria-hidden="true"
					/>
					<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1fr] items-center gap-14 px-8 pt-24 pb-28 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12 max-[900px]:pb-20">
						<div className="grid justify-items-start gap-6">
							<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
								<span className="text-record" aria-hidden="true">
									●{" "}
								</span>
								Error 404
							</p>
							<h1 className="display max-w-[14ch] text-[64px] max-[900px]:text-[44px]">
								This page is not here.
							</h1>
							<p className="max-w-[44ch] text-[17px] leading-[1.6] text-ink-2">
								The address may be mistyped, or the page may have moved. Start
								from the docs and search them from there, or go back to the home
								page.
							</p>
							<div className="flex flex-wrap gap-3">
								<Button href="/docs/introduction" variant="primary" size="lg">
									Go to the docs
								</Button>
								<Button href="/" variant="secondary" size="lg">
									Go to the home page
								</Button>
							</div>
						</div>

						<div className="rounded-window bg-surface p-2 shadow-raised">
							<div className="flex items-center justify-between gap-3 px-3 py-2">
								<span className="voice truncate text-xs text-ink-2">
									request log
								</span>
								<Badge tone="danger" variant="soft" size="sm">
									Not found
								</Badge>
							</div>
							<div className="voice grid gap-2 rounded-card bg-inset px-4 py-5 text-xs">
								<p className="flex min-w-0 items-baseline gap-3">
									<span className="text-record" aria-hidden="true">
										●
									</span>
									<span className="text-ink">GET</span>
									<span className="min-w-0 truncate text-ink">
										{path ?? "…"}
									</span>
									<span className="ml-auto text-red">404</span>
								</p>
								<p className="pl-6 text-ink-3">no page at this address</p>
							</div>
						</div>
					</div>
				</section>
			</main>
			<SiteFooter />
		</>
	);
}
