/**
 * Spacing for an embedded tweet. react-tweet follows the nearest `data-theme` ancestor, which is <html>, so the
 * tweet matches the site's theme without help.
 */
export function TweetThemeWrapper({ children }: { children: React.ReactNode }) {
	return (
		<div className="not-prose my-6 flex justify-center [&_.react-tweet-theme]:my-0">
			{children}
		</div>
	);
}
