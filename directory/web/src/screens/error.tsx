import { EntroMark } from "../brand/entro-mark";
import { Button } from "../components/iris/button/button";

/**
 * Shown in place of the app after an error nothing else caught, such as a
 * page that failed to load in a tab left open across a deployment. It uses
 * only the main bundle, so it renders when a page's chunk does not.
 */
export function ErrorScreen({ error }: { error: unknown }) {
	const chunkFailed =
		error instanceof Error &&
		/dynamically imported module|Failed to fetch|Importing a module script/i.test(
			error.message,
		);
	return (
		<main className="mx-auto grid min-h-dvh w-full max-w-xl content-center gap-5 px-5">
			<EntroMark size={32} />
			<h1 className="display text-[32px] text-ink">Something went wrong</h1>
			<p className="text-base leading-body text-ink-2">
				{chunkFailed
					? "Part of the page did not load, most likely because the directory was updated while this tab was open."
					: "The page hit an error it could not recover from. Reloading usually helps."}
			</p>
			<div>
				<Button variant="primary" onClick={() => location.reload()}>
					Reload the page
				</Button>
			</div>
		</main>
	);
}
