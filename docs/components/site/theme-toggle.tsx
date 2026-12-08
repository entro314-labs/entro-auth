"use client";

import { useChrome } from "@/components/i18n-provider";
import { ThemeSwitch } from "@/components/iris/theme-switch/theme-switch";
import { useTheme } from "@/lib/theme";

/** Iris's theme switch on the site's theme. */
export function ThemeToggle() {
	const [theme, setTheme] = useTheme();
	const { header } = useChrome();
	return (
		<ThemeSwitch
			iconOnly
			theme={theme}
			label={header.themeLabel}
			onThemeChange={(next) => setTheme(next)}
		/>
	);
}
