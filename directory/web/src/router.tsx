import { useSyncExternalStore } from "react";
import type { LinkProps } from "./components/iris/lib/provider";
import { parseRoute } from "./routes";
import type { Route } from "./routes";

/**
 * A small client-side router over the History API: the pages are few and
 * flat, so a path parser and a link that pushes history is all it takes.
 */
const CHANGE = "directory:navigate";

function subscribe(onChange: () => void) {
	window.addEventListener("popstate", onChange);
	window.addEventListener(CHANGE, onChange);
	return () => {
		window.removeEventListener("popstate", onChange);
		window.removeEventListener(CHANGE, onChange);
	};
}

const snapshot = () => `${location.pathname}${location.search}`;

/** The current page, re-read on every navigation. */
export function useRoute(): Route {
	const key = useSyncExternalStore(subscribe, snapshot, () => "/");
	const url = new URL(key, "https://directory.invalid");
	return parseRoute(url.pathname, url.search);
}

/** Goes to a same-origin path, pushing (or replacing) a history entry. */
export function navigate(href: string, options: { replace?: boolean } = {}) {
	const target = new URL(href, location.href);
	if (target.origin !== location.origin) {
		location.assign(target.href);
		return;
	}
	const path = `${target.pathname}${target.search}${target.hash}`;
	if (path === `${location.pathname}${location.search}${location.hash}`) return;
	if (options.replace) history.replaceState(null, "", path);
	else history.pushState(null, "", path);
	window.dispatchEvent(new Event(CHANGE));
	if (!options.replace) window.scrollTo({ top: 0 });
}

/**
 * A link that navigates within the app on a plain click and behaves as a
 * normal link otherwise (new tab, modifier keys, other origins). Iris
 * components render it through `IrisProvider`.
 */
export function Link({ href, onClick, children, ...props }: LinkProps) {
	return (
		<a
			{...props}
			href={href}
			onClick={(event) => {
				onClick?.(event);
				if (
					event.defaultPrevented ||
					event.button !== 0 ||
					event.metaKey ||
					event.ctrlKey ||
					event.shiftKey ||
					event.altKey ||
					props.target === "_blank"
				) {
					return;
				}
				const target = new URL(href, location.href);
				if (target.origin !== location.origin) return;
				event.preventDefault();
				navigate(href);
			}}
		>
			{children}
		</a>
	);
}
