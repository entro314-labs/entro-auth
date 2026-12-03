"use client";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Transition } from "motion/react";
import { isValidElement, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "../button/button";
import { Input } from "../input/input";
import { motionTokens } from "../lib/motion-tokens";
import { usePointerFocus } from "../lib/use-pointer-focus";
import { cn } from "../lib/utils";

export type AlertDialogTone =
	| "neutral"
	| "info"
	| "success"
	| "warning"
	| "danger";

export interface AlertDialogProps {
	/** The element that opens it, usually a `Button`. Optional when `open` is controlled. */
	trigger?: ReactNode;
	open?: boolean;
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** Colours the icon and, for `danger`, the confirm button. */
	tone?: AlertDialogTone;
	/** Replaces the tone's icon; `false` leaves the icon out. */
	icon?: ReactNode | false;
	/** The question, phrased as the decision: "Delete the cell capy-eu-3?" */
	title: string;
	/** What happens if they confirm, and whether it can be undone. */
	description?: ReactNode;
	/** Extra content between the description and the buttons, such as the items affected. */
	children?: ReactNode;
	/** Name the action on the button: "Delete cell", not "OK". */
	confirmLabel: string;
	cancelLabel?: string;
	/**
	 * Runs on confirm. A returned promise keeps the dialog open with the button busy until it
	 * settles; a rejection stays open and shows its message.
	 */
	onConfirm: () => void | Promise<void>;
	onCancel?: () => void;
	/**
	 * Text people must type before the confirm button turns on, such as the name of the cell being
	 * deleted. Matched exactly, case included.
	 */
	confirmPhrase?: string;
	/** Label of the field for `confirmPhrase`. */
	confirmPhraseLabel?: string;
}

const tones: Record<AlertDialogTone, { icon: ReactNode; className: string }> = {
	neutral: { icon: <Info />, className: "bg-inset text-ink-2" },
	info: { icon: <Info />, className: "bg-accent-tint text-accent-ink" },
	success: { icon: <CircleCheck />, className: "bg-green-tint text-green" },
	warning: { icon: <TriangleAlert />, className: "bg-orange-tint text-orange" },
	danger: { icon: <CircleAlert />, className: "bg-red-tint text-red" },
};

const fade: Transition = { duration: motionTokens.duration.instant };
const leave: Transition = {
	duration: motionTokens.duration.fast,
	ease: [...motionTokens.ease.standard],
};

/**
 * A modal question that interrupts until it is answered: confirm or cancel. Unlike `Dialog` it has
 * no close button and a press outside does nothing; Escape cancels. Focus starts on Cancel, the
 * safe answer.
 */
export function AlertDialog({
	trigger,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	tone = "neutral",
	icon,
	title,
	description,
	children,
	confirmLabel,
	cancelLabel = "Cancel",
	confirmPhrase,
	confirmPhraseLabel,
	onConfirm,
	onCancel,
}: AlertDialogProps) {
	const reduced = useReducedMotion();
	const [uncontrolled, setUncontrolled] = useState(defaultOpen);
	const open = openProp ?? uncontrolled;
	const [busy, setBusy] = useState(false);
	const [typed, setTyped] = useState("");
	const locked = confirmPhrase !== undefined && typed !== confirmPhrase;
	const [error, setError] = useState<string | null>(null);
	// Each opening starts clean, whoever opened it. A parent that controls `open` never goes through
	// `setOpen`, and a phrase typed before a cancel must not leave the next question already answered.
	const [wasOpen, setWasOpen] = useState(open);
	if (open !== wasOpen) {
		setWasOpen(open);
		if (open) {
			setError(null);
			setTyped("");
		}
	}
	const cancelRef = useRef<HTMLButtonElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const pointerFocus = usePointerFocus(triggerRef);
	const setOpen = (next: boolean) => {
		if (openProp === undefined) setUncontrolled(next);
		onOpenChange?.(next);
	};
	const cancel = () => {
		if (busy) return;
		onCancel?.();
		setOpen(false);
	};
	const fail = (reason: unknown) =>
		setError(
			reason instanceof Error && reason.message
				? reason.message
				: "That did not work. Try again.",
		);
	const confirm = async () => {
		setError(null);
		let result: void | Promise<void>;
		try {
			result = onConfirm();
		} catch (err) {
			fail(err);
			return;
		}
		// Synchronous work closes at once; only a promise shows the busy button.
		if (!(result instanceof Promise)) {
			setOpen(false);
			return;
		}
		setBusy(true);
		try {
			await result;
			setOpen(false);
		} catch (err) {
			fail(err);
		} finally {
			setBusy(false);
		}
	};
	const glyph = icon === false ? null : (icon ?? tones[tone].icon);

	return (
		<AlertDialogPrimitive.Root
			open={open}
			// An answer is required: Base UI's alert dialog ignores presses outside, and Escape is the same as Cancel unless the confirm is busy.
			onOpenChange={(next, details) => {
				if (next) {
					setOpen(true);
					return;
				}
				if (busy) {
					details.cancel();
					return;
				}
				cancel();
			}}
		>
			{trigger ? (
				isValidElement(trigger) ? (
					<AlertDialogPrimitive.Trigger ref={triggerRef} render={trigger} />
				) : (
					<AlertDialogPrimitive.Trigger ref={triggerRef}>
						{trigger}
					</AlertDialogPrimitive.Trigger>
				)
			) : null}
			{/* Motion owns the exit: the portal stays mounted so Base UI never drops the layers before it finishes. */}
			<AnimatePresence>
				{open && (
					<AlertDialogPrimitive.Portal key="alert" keepMounted>
						<AlertDialogPrimitive.Backdrop
							className="fixed inset-0 z-50 bg-scrim backdrop-blur-[7px] data-closed:pointer-events-none!"
							render={
								<motion.div
									initial={{ opacity: 0 }}
									animate={{ opacity: 1 }}
									exit={{ opacity: 0, transition: reduced ? fade : leave }}
									transition={
										reduced
											? fade
											: {
													duration: motionTokens.duration.standard,
													ease: [...motionTokens.ease.enter],
												}
									}
								/>
							}
						/>
						<AlertDialogPrimitive.Popup
							// Focus starts on Cancel, the safe answer; Base UI moves it outside the press, so a click open shows no ring.
							initialFocus={cancelRef}
							finalFocus={pointerFocus.content.finalFocus}
							className="fixed inset-0 z-51 m-auto h-fit max-h-[calc(100dvh-var(--space-8))] w-[min(calc(100vw-var(--space-8)),400px)] overflow-auto rounded-surface border border-line bg-surface p-6 text-ink shadow-floating focus:outline-none data-closed:pointer-events-none!"
							render={
								<motion.div
									initial={
										reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }
									}
									animate={{ opacity: 1, y: 0, scale: 1 }}
									exit={
										reduced
											? { opacity: 0, transition: fade }
											: { opacity: 0, y: 4, scale: 0.98, transition: leave }
									}
									transition={
										reduced
											? fade
											: {
													default: motionTokens.spring.smooth,
													opacity: {
														duration: motionTokens.duration.fast,
														ease: [...motionTokens.ease.enter],
													},
												}
									}
								/>
							}
						>
							{glyph ? (
								<span
									className={cn(
										"mb-4 grid size-10 place-items-center rounded-full [&_svg]:size-5 [&_svg]:stroke-[1.75]",
										tones[tone].className,
									)}
									aria-hidden="true"
								>
									{glyph}
								</span>
							) : null}
							<AlertDialogPrimitive.Title className="m-0 font-body text-lg leading-body font-medium tracking-body text-balance wrap-anywhere">
								{title}
							</AlertDialogPrimitive.Title>
							{description ? (
								<AlertDialogPrimitive.Description className="mt-1.5 mb-0 text-sm leading-body text-pretty text-ink-2">
									{description}
								</AlertDialogPrimitive.Description>
							) : null}
							{children ? (
								<div className="mt-4 text-sm leading-body">{children}</div>
							) : null}
							{confirmPhrase === undefined ? null : (
								<div className="mt-4">
									<Input
										label={
											confirmPhraseLabel ?? `Type ${confirmPhrase} to confirm`
										}
										value={typed}
										disabled={busy}
										autoComplete="off"
										autoCapitalize="off"
										autoCorrect="off"
										spellCheck={false}
										onChange={(event) => setTyped(event.target.value)}
										onKeyDown={(event) => {
											if (event.key === "Enter" && !locked && !busy) {
												event.preventDefault();
												void confirm();
											}
										}}
									/>
								</div>
							)}
							{error ? (
								<p
									role="alert"
									className="mt-4 mb-0 text-sm leading-body text-red"
								>
									{error}
								</p>
							) : null}
							<div className="mt-6 flex flex-wrap justify-end gap-2 max-[420px]:flex-col-reverse max-[420px]:*:w-full">
								<Button
									ref={cancelRef}
									variant="secondary"
									disabled={busy}
									onClick={cancel}
								>
									{cancelLabel}
								</Button>
								<Button
									variant={tone === "danger" ? "danger" : "primary"}
									loading={busy}
									disabled={locked}
									onClick={confirm}
								>
									{confirmLabel}
								</Button>
							</div>
						</AlertDialogPrimitive.Popup>
					</AlertDialogPrimitive.Portal>
				)}
			</AnimatePresence>
		</AlertDialogPrimitive.Root>
	);
}

export default AlertDialog;
