import type { ReactNode } from "react";

import { cn } from "../../lib/utils";

import { FRAMES, KINDS, VIEW, shapePath } from "./empty-states-art";
import type { SceneId } from "./empty-states-art";
import { fillTones, strokeBase, strokeTones } from "./empty-states-tones";

export interface EmptySceneProps {
	/** Which drawing: a search with no results, a cut connection, an inbox, or a map with no pin. */
	scene: SceneId;
	/**
	 * Shows the scene after its action (results found, mail checked), for a state that is empty
	 * because the work is done.
	 */
	settled?: boolean;
	title: string;
	description: string;
	/** A button or link for the next step. */
	action?: ReactNode;
	className?: string;
}

/**
 * One scene of the empty-states illustration over your own title, line and next step: the still
 * counterpart of the EmptyStates showcase, for a real empty list or page. It holds no state and
 * does not move; the drawing follows the theme.
 */
export function EmptyScene({
	scene,
	settled = false,
	title,
	description,
	action,
	className,
}: EmptySceneProps) {
	const frame = FRAMES[scene][settled ? "done" : "idle"];
	return (
		<section
			className={cn(
				"flex w-full flex-col items-center px-5 py-[clamp(var(--space-8),6vw,var(--space-12))] text-center",
				className,
			)}
		>
			<svg
				className="block aspect-320/216 w-[min(100%,280px)] overflow-visible"
				viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
				role="img"
				aria-label={frame.label}
			>
				{frame.prims.map((prim, index) => {
					const kind = KINDS[index] ?? "tile";
					const { d, dash } = shapePath(kind, prim.geo, prim.fx[1], 0, 0);
					return (
						<path
							// oxlint-disable-next-line react/no-array-index-key -- the ten shapes of a scene keep their order
							key={index}
							className={cn(
								strokeBase,
								strokeTones,
								kind !== "stroke" && kind !== "mark" && fillTones,
							)}
							data-tone={prim.tone}
							d={d}
							opacity={prim.fx[0]}
							strokeDasharray={dash}
						/>
					);
				})}
			</svg>
			<h3 className="mt-5 text-base leading-body font-medium text-balance text-ink">
				{title}
			</h3>
			<p className="mx-auto mt-2 max-w-[24rem] text-sm leading-body text-pretty text-ink-2">
				{description}
			</p>
			{action ? (
				<div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>
			) : null}
		</section>
	);
}

export default EmptyScene;
