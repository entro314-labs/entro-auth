"use client";

import { ThemeSwitch } from "@/components/iris/theme-switch/theme-switch";
import { useTheme } from "@/lib/theme";

/** Iris's theme switch on the site's theme. */
export function ThemeToggle() {
	const [theme, setTheme] = useTheme();
	return (
		<ThemeSwitch
			iconOnly
			theme={theme}
			onThemeChange={(next) => setTheme(next)}
		/>
	);
}
