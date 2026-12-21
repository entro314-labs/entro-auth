"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { useChrome } from "@/components/i18n-provider";
import { Link } from "@/components/locale-link";

/** The release the banner announces. Change it to announce another one; a dismissal holds per release. */
const RELEASE = "2.2.0";
const STORAGE_KEY = `release-banner-dismissed:${RELEASE}`;
/** Where "What's new" leads: the release's post when it has one, otherwise the changelog. */
const RELEASE_NOTES = "/changelog";

/**
 * Hides the banner before the first paint when it was dismissed, so a returning visitor never sees it
 * flash. It runs right after the banner's markup.
 */
const hideIfDismissed = `try{if(localStorage.getItem(${JSON.stringify(STORAGE_KEY)}))document.getElementById("release-banner").hidden=true}catch{}`;

/** A strip above every page announcing the current release, dismissible per release. */
export function ReleaseBanner() {
	const { header } = useChrome();
	const [dismissed, setDismissed] = useState(false);
	if (dismissed) return null;
	return (
		<>
			<div
				id="release-banner"
				className="relative border-b border-line bg-surface text-sm text-ink"
				suppressHydrationWarning
			>
				<div className="mx-auto flex max-w-6xl items-center justify-center gap-x-3 px-10 py-2 text-center">
					<span className="voice rounded-sm bg-mark-blue px-1.5 py-0.5 text-[11px] font-medium text-white">
						{RELEASE}
					</span>
					<span className="text-ink-2">{header.release.text}</span>
					<Link
						href={RELEASE_NOTES}
						className="font-medium text-accent-ink underline-offset-4 hover:underline"
					>
						{header.release.link} →
					</Link>
				</div>
				<button
					type="button"
					aria-label={header.release.dismiss}
					className="absolute top-1/2 right-3 -translate-y-1/2 rounded-sm p-1 text-ink-3 hover:text-ink"
					onClick={() => {
						try {
							localStorage.setItem(STORAGE_KEY, "1");
						} catch {
							// Storage can be unavailable (private mode); the banner still closes for this page view.
						}
						setDismissed(true);
					}}
				>
					<X className="size-4" aria-hidden />
				</button>
			</div>
			<script dangerouslySetInnerHTML={{ __html: hideIfDismissed }} />
		</>
	);
}
