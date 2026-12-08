import { PathLangProvider } from "@/components/path-lang-provider";
import { RootDocument } from "@/components/root-document";
import { dictionaries, pickChrome } from "@/lib/dictionaries";
import NotFound from "./(en)/not-found";

const chromes = {
	en: pickChrome(dictionaries.en),
	el: pickChrome(dictionaries.el),
	pl: pickChrome(dictionaries.pl),
};

/**
 * Addresses no route matches, in every language. It is rendered once for all of them, so the language comes
 * from the address in the browser.
 */
export default function GlobalNotFound() {
	return (
		<RootDocument lang="en">
			<PathLangProvider chromes={chromes}>
				<NotFound />
			</PathLangProvider>
		</RootDocument>
	);
}
