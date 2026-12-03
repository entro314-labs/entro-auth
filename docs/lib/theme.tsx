"use client";

import { useCallback, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const KEY = "theme";

/**
 * Runs in <head> before first paint: the stored choice wins, then the system setting. Sets `data-theme` on
 * <html>, which every Iris token reads.
 */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`;

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: ["data-theme"],
	});
	return () => observer.disconnect();
}

const read = (): Theme =>
	document.documentElement.dataset.theme === "dark" ? "dark" : "light";

/**
 * The theme on <html>, kept in sync with any control that changes it. The server renders "light"; the
 * stored theme arrives right after hydration.
 */
export function useTheme(): [Theme, (next: Theme) => void] {
	const theme = useSyncExternalStore(subscribe, read, () => "light" as const);
	const setTheme = useCallback((next: Theme) => {
		const root = document.documentElement;
		// Freeze transitions for one frame so the switch is a single repaint (Iris's .theme-switching).
		root.classList.add("theme-switching");
		root.dataset.theme = next;
		try {
			localStorage.setItem(KEY, next);
		} catch {
			// Storage can be blocked (private windows); the choice then lasts for this page only.
		}
		requestAnimationFrame(() => root.classList.remove("theme-switching"));
	}, []);
	return [theme, setTheme];
}
