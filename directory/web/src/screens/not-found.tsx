import { Compass } from "lucide-react";
import { Button } from "../components/iris/button/button";
import { EmptyState } from "../components/iris/empty-state/empty-state";
import { routeHref } from "../routes";

export default function NotFound() {
	return (
		<div className="mx-auto grid w-full max-w-3xl px-5 pt-20 sm:px-8">
			<EmptyState
				icon={<Compass size={20} strokeWidth={1.75} aria-hidden="true" />}
				title="This page does not exist"
				description="The address may be mistyped, or the page may have moved. Listings live at /p/ followed by their host."
				action={
					<Button
						variant="primary"
						size="sm"
						href={routeHref({ name: "home" })}
					>
						Go to the directory
					</Button>
				}
			/>
		</div>
	);
}
