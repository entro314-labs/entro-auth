import { useCallback, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const KEY = "theme";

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
 * The theme on <html> (set before first paint by /theme-init.js), kept in
 * sync with every control that changes it. A choice is stored; without one
 * the system setting applies.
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
