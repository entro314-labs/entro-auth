// Runs before first paint: the stored choice wins, then the system setting. Sets data-theme on <html>,
// which every Iris token reads. A separate file so the page needs no inline script.
try {
	let theme = localStorage.getItem("theme");
	if (theme !== "light" && theme !== "dark")
		theme = matchMedia("(prefers-color-scheme: dark)").matches
			? "dark"
			: "light";
	document.documentElement.dataset.theme = theme;
} catch {
	// Storage can be blocked; the page then follows the stylesheet's light default.
}
