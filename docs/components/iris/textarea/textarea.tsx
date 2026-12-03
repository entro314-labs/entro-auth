"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { forwardRef, useEffect, useId, useRef, useState } from "react";
import type { TextareaHTMLAttributes } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";
export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
	label: string;
	description?: string;
	error?: string;
	/** Grows with its content instead of scrolling, from its minimum height up to `maxRows`. */
	autoGrow?: boolean;
	/** With `autoGrow`, the most lines it grows to before it scrolls. */
	maxRows?: number;
}
/* Digits roll up when a number grows and down when it shrinks; `custom` hands the latest direction to digits already leaving. */
const digit = {
	enter: (direction: number) => ({
		opacity: 0,
		y: `${direction * 0.6}em`,
		filter: `blur(${motionTokens.blur.subtle}px)`,
	}),
	center: { opacity: 1, y: 0, filter: "blur(0px)" },
	exit: (direction: number) => ({
		opacity: 0,
		y: `${direction * -0.6}em`,
		filter: `blur(${motionTokens.blur.subtle}px)`,
	}),
};
const isNumber = (word: string) => /^\d[\d.,/:]*%?$/.test(word);

/**
 * A count in the copy, such as "12 characters", rolls only the digits that changed; a gained or
 * lost digit opens or closes its width.
 */
function RollingNumber({ word }: { word: string }) {
	const reduced = useReducedMotion();
	const [shown, setShown] = useState({ word, direction: 1 });
	if (shown.word !== word)
		setShown({
			word,
			direction:
				Number.parseFloat(word.replace(/,/g, "")) <
				Number.parseFloat(shown.word.replace(/,/g, ""))
					? -1
					: 1,
		});
	const characters = word.split("");
	const transition = reduced
		? { duration: 0 }
		: {
				y: motionTokens.spring.snappy,
				width: motionTokens.spring.morph,
				opacity: { duration: motionTokens.duration.fast },
				filter: { duration: motionTokens.duration.fast },
			};
	return (
		<AnimatePresence initial={false}>
			{characters.map((character, index) => (
				<motion.span
					key={characters.length - index}
					className="relative inline-flex justify-center tabular-nums [&>span]:inline-block"
					initial={{ width: 0, opacity: 0 }}
					animate={{ width: "auto", opacity: 1 }}
					exit={{ width: 0, opacity: 0 }}
					transition={transition}
				>
					<AnimatePresence
						initial={false}
						mode="popLayout"
						custom={shown.direction}
					>
						<motion.span
							key={character}
							custom={shown.direction}
							variants={digit}
							initial="enter"
							animate="center"
							exit="exit"
							transition={transition}
						>
							{character}
						</motion.span>
					</AnimatePresence>
				</motion.span>
			))}
		</AnimatePresence>
	);
}

/**
 * Changed words rise in and unblur while unchanged words hold still, and numbers roll. Assistive
 * tech reads the plain copy.
 */
function MotionText({ text }: { text: string }) {
	const reduced = useReducedMotion();
	const words = text.split(" ");
	return (
		<>
			<span className="sr-only">{text}</span>
			<span className="relative block" aria-hidden="true">
				<AnimatePresence initial={false} mode="popLayout">
					{words.map((word, index) => (
						<motion.span
							key={`${index}:${isNumber(word) ? "#" : word}`}
							className="inline-block whitespace-pre"
							initial={
								reduced
									? { opacity: 0 }
									: {
											opacity: 0,
											y: "0.35em",
											filter: `blur(${motionTokens.blur.soft}px)`,
										}
							}
							animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
							exit={
								reduced
									? { opacity: 0, transition: { duration: 0 } }
									: {
											opacity: 0,
											y: "-0.35em",
											filter: `blur(${motionTokens.blur.subtle}px)`,
											transition: {
												duration: motionTokens.duration.fast,
												ease: [...motionTokens.ease.standard],
											},
										}
							}
							transition={
								reduced
									? { duration: motionTokens.duration.instant }
									: {
											duration: motionTokens.duration.standard,
											ease: [...motionTokens.ease.enter],
										}
							}
						>
							{isNumber(word) ? <RollingNumber word={word} /> : word}
							{index < words.length - 1 ? " " : null}
						</motion.span>
					))}
				</AnimatePresence>
			</span>
		</>
	);
}

/** Helper and error copy: the row opens its height on a spring, then the words settle in. */
function FieldMessage({
	id,
	text,
	className,
	alert,
}: {
	id?: string;
	text?: string;
	className?: string;
	alert?: boolean;
}) {
	return (
		<AnimatePresence initial={false}>
			{text ? (
				<MessageRow
					key="message"
					id={id}
					text={text}
					className={className}
					alert={alert}
				/>
			) : null}
		</AnimatePresence>
	);
}

/**
 * The row tracks the measured copy, so a longer message that wraps opens its next line instead of
 * snapping.
 */
function MessageRow({
	id,
	text,
	className,
	alert,
}: {
	id?: string;
	text: string;
	className?: string;
	alert?: boolean;
}) {
	const reduced = useReducedMotion();
	const copyRef = useRef<HTMLSpanElement>(null);
	const [height, setHeight] = useState<number | "auto">("auto");
	useEffect(() => {
		const node = copyRef.current;
		if (!node || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry)
				setHeight(entry.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	return (
		<motion.span
			className="block overflow-hidden"
			initial={reduced ? false : { height: 0, opacity: 0 }}
			animate={{ height, opacity: 1 }}
			exit={{
				height: 0,
				opacity: 0,
				transition: reduced
					? { duration: 0 }
					: {
							height: motionTokens.spring.smooth,
							opacity: { duration: motionTokens.duration.instant },
						},
			}}
			transition={
				reduced
					? { duration: 0 }
					: {
							height: motionTokens.spring.smooth,
							opacity: { duration: motionTokens.duration.fast },
						}
			}
		>
			<motion.span
				ref={copyRef}
				id={id}
				className={className}
				role={alert ? "alert" : undefined}
				initial={
					reduced
						? false
						: { y: "0.35em", filter: `blur(${motionTokens.blur.soft}px)` }
				}
				animate={{ y: 0, filter: "blur(0px)" }}
				transition={{
					duration: reduced ? 0 : motionTokens.duration.standard,
					ease: [...motionTokens.ease.enter],
				}}
			>
				<MotionText text={text} />
			</motion.span>
		</motion.span>
	);
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
	function Textarea(
		{
			label,
			description,
			error,
			autoGrow = false,
			maxRows = 12,
			id,
			className,
			style,
			...props
		},
		ref,
	) {
		const generatedId = useId();
		const controlId = id ?? generatedId;
		const hintId = description ? `${controlId}-description` : undefined;
		const errorId = error ? `${controlId}-error` : undefined;
		// No row gap: grid tracks clamp a negative margin at zero, so a closed message row would still pay the gap. Each row carries its own space
		// instead. Same focus language as Input: the ring contracts onto the border while it fades in, and the box never changes size.
		return (
			<div className="grid min-w-0">
				<label
					className="mb-2 text-sm/[inherit] font-medium"
					htmlFor={controlId}
				>
					{label}
				</label>
				<textarea
					{...props}
					id={controlId}
					ref={ref}
					className={cn(
						"min-h-[110px] w-full resize-y rounded-control border border-line-strong bg-surface p-3 text-sm leading-body text-ink outline-none [transition:border-color_var(--duration-fast)_var(--ease-standard),background-color_var(--duration-fast)_var(--ease-standard)] placeholder:text-ink-3 hover:not-disabled:not-aria-invalid:border-ink focus-visible:border-ink focus-visible:outline-hidden disabled:cursor-not-allowed disabled:bg-hover disabled:opacity-60 aria-invalid:border-red motion-reduce:transition-none",
						// Browsers without field-sizing keep the minimum height and scroll, as a plain textarea does.
						autoGrow && "field-sizing-content resize-none",
						className,
					)}
					style={
						autoGrow
							? { maxHeight: `calc(${maxRows}lh + 1.5rem + 2px)`, ...style }
							: style
					}
					aria-invalid={error ? true : props["aria-invalid"]}
					aria-describedby={
						[props["aria-describedby"], hintId, errorId]
							.filter(Boolean)
							.join(" ") || undefined
					}
				/>
				<FieldMessage
					id={hintId}
					text={description}
					className="block pt-2 text-xs leading-body text-ink-3"
				/>
				<FieldMessage
					id={errorId}
					text={error}
					className="block pt-2 text-xs leading-body text-red"
					alert
				/>
			</div>
		);
	},
);
