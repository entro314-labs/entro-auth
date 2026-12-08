import { RootDocument } from "@/components/root-document";
import NotFound from "./(en)/not-found";

/** Addresses no route matches. */
export default function GlobalNotFound() {
	return (
		<RootDocument lang="en">
			<NotFound />
		</RootDocument>
	);
}
