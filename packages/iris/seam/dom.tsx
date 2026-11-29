import { MotionGlobalConfig } from "motion/react";
import type { ReactElement } from "react";
import { act } from "react";
import type { Root } from "react-dom/client";
import { createRoot } from "react-dom/client";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
MotionGlobalConfig.skipAnimations = true;

const roots = new Set<Root>();

/** Renders into the page and hands back what a person would look through. */
export async function render(element: ReactElement) {
	const container = document.body.appendChild(document.createElement("div"));
	const root = createRoot(container);
	roots.add(root);
	await act(async () => {
		root.render(element);
	});
	return container;
}

/**
 * Takes a test's page down the way a browser leaving it would: the trees
 * unmount first, so Motion ends its animations itself, and only then is the
 * page emptied, with nothing left running under it.
 */
export async function cleanup() {
	await act(async () => {
		for (const root of roots) root.unmount();
		roots.clear();
		// One turn for what unmounting set going to finish.
		await new Promise((resolve) => setTimeout(resolve, 0));
	});
	document.body.replaceChildren();
}

/**
 * Waits until the check stops throwing. React applies the updates of an `act`
 * when it ends, so each look is its own `act`. Checking a password takes the
 * server most of a second, hence the long deadline.
 */
export async function eventually<Found>(check: () => Found): Promise<Found> {
	const deadline = Date.now() + 5000;
	for (;;) {
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 20));
		});
		try {
			return check();
		} catch (error) {
			if (Date.now() > deadline) throw error;
		}
	}
}

/** The field a selector finds, once the step that holds it has opened. */
export function field(container: HTMLElement, selector: string) {
	return eventually(() => {
		const input = container.querySelector<HTMLInputElement>(selector);
		if (!input) throw new Error(`No field matches ${selector}`);
		return input;
	});
}

/** Types into a field the way a person does, so React sees the change. */
export async function type(input: HTMLInputElement, value: string) {
	const setValue = Object.getOwnPropertyDescriptor(
		HTMLInputElement.prototype,
		"value",
	)?.set;
	await act(async () => {
		setValue?.call(input, value);
		input.dispatchEvent(new Event("input", { bubbles: true }));
	});
}

export async function submit(input: HTMLInputElement) {
	await act(async () => {
		input.form?.requestSubmit();
	});
}

export async function press(container: HTMLElement, name: string) {
	const button = [...container.querySelectorAll("button")].find(
		(candidate) =>
			candidate.getAttribute("aria-label") === name ||
			candidate.textContent === name,
	);
	if (!button) throw new Error(`No button reads ${name}`);
	await act(async () => {
		button.click();
	});
}

/** The first field of a six digit code. */
export const firstDigit = 'input[autocomplete="one-time-code"]';

/** What the block is telling the person went wrong. */
export const alert = (container: HTMLElement) =>
	container.querySelector('[role="alert"]')?.textContent;
