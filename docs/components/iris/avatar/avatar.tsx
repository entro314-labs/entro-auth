"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { ProvidedImage } from "../lib/provider";
import { cn } from "../lib/utils";
export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
	name: string;
	src?: string;
	size?: "sm" | "md" | "lg" | "xl";
	status?: "online" | "offline";
	/**
	 * An agent rather than a person: the avatar is square instead of round and its label says "·
	 * agent".
	 */
	agent?: boolean;
}
const sizes = {
	sm: "size-7 text-micro/[inherit]",
	md: "size-9",
	lg: "size-12 text-sm/[inherit]",
	xl: "size-[88px] text-xl/[inherit]",
} as const;
const statusSizes = {
	sm: "size-2 border-[1.5px]",
	md: "",
	lg: "size-3",
	xl: "right-1 bottom-1 size-3.5",
} as const;
const statusTones = { online: "bg-green", offline: "bg-ink-3" } as const;
/** An agent's square keeps a corner about a fifth of its side at every size. */
const agentRadii = {
	sm: "rounded-chip",
	md: "rounded-control",
	lg: "rounded-card",
	xl: "rounded-window",
} as const;

export function Avatar({
	name,
	src,
	size = "md",
	status,
	agent = false,
	className,
	...props
}: AvatarProps) {
	const initials = name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase())
		.join("");
	const reduceMotion = !!useReducedMotion();
	const image = useRef<HTMLImageElement>(null);
	const [failedSrc, setFailedSrc] = useState<string>();
	// A photo that is already decoded shows at once. One that is still loading waits, then fades in from a soft blur.
	useLayoutEffect(() => {
		const node = image.current;
		if (node && !node.complete) node.dataset.loading = "";
	}, [src]);
	const showImage = src && failedSrc !== src;
	return (
		<span
			{...props}
			className={cn(
				"relative inline-grid flex-none place-items-center overflow-visible rounded-full border border-line bg-hover text-xs/[inherit] font-medium text-ink",
				sizes[size],
				agent && agentRadii[size],
				className,
			)}
			role="img"
			aria-label={`${name}${agent ? " · agent" : ""}${status ? `, ${status}` : ""}`}
		>
			{showImage ? (
				<ProvidedImage
					key={src}
					ref={image}
					src={src}
					alt=""
					className="pointer-events-none rounded-[inherit] object-cover transition-[opacity,filter] duration-standard ease-enter data-loading:opacity-0 data-loading:blur-xs data-loading:transition-none motion-reduce:transition-none motion-reduce:data-loading:filter-none"
					fill
					sizes={
						size === "xl"
							? "88px"
							: size === "lg"
								? "48px"
								: size === "md"
									? "36px"
									: "28px"
					}
					onLoad={(event) => {
						// oxlint-disable-next-line entro-auth/no-delete -- Local change: deleting a dataset key removes the DOM attribute; unicorn/prefer-dom-node-dataset forbids removeAttribute
						delete event.currentTarget.dataset.loading;
					}}
					onError={() => setFailedSrc(src)}
				/>
			) : (
				<span
					className={
						src
							? "animate-avatar-fallback-in motion-reduce:animate-none"
							: undefined
					}
					aria-hidden="true"
				>
					{initials}
				</span>
			)}
			<AnimatePresence initial={false}>
				{status && (
					<motion.i
						key={status}
						className={cn(
							"absolute right-0 bottom-0 z-2 size-2.5 rounded-full border-2 border-surface shadow-[0_0_0_1px_color-mix(in_oklab,var(--line)_70%,transparent)]",
							statusSizes[size],
							statusTones[status],
						)}
						aria-hidden="true"
						initial={{ opacity: 0, scale: 0.6 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{
							opacity: 0,
							scale: 0.6,
							transition: {
								duration: reduceMotion ? 0 : motionTokens.duration.fast,
							},
						}}
						transition={
							reduceMotion ? { duration: 0 } : motionTokens.spring.snappy
						}
					/>
				)}
			</AnimatePresence>
		</span>
	);
}
