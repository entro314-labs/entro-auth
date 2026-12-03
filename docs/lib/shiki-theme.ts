import { createCssVariablesTheme } from "shiki/core";

/**
 * Shiki theme whose colours are CSS variables (`--shiki-token-*`). globals.css maps them onto Iris's
 * `--syntax-*` tokens, so code follows the site's light and dark themes from one highlighted output.
 */
export const irisCodeTheme = createCssVariablesTheme({
	name: "iris",
	variablePrefix: "--shiki-",
	fontStyle: true,
});
