import { atom } from "nanostores";
import { createRoot, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { useStore } from "./solid-store";

/**
 * The hook under the Solid client: a nanostore read as a Solid accessor. It
 * holds the value in a signal, which is what Solid 1 and Solid 2 share.
 */
describe("solid useStore", () => {
	it("starts with the store's value and follows its changes", () => {
		const store = atom({ count: 1 });
		createRoot((dispose) => {
			const value = useStore(store);
			expect(value()).toEqual({ count: 1 });

			store.set({ count: 2 });
			flush();
			expect(value()).toEqual({ count: 2 });
			dispose();
		});
	});

	it("stores a function value rather than calling it", () => {
		const first = () => "first";
		const second = () => "second";
		const store = atom(first);
		createRoot((dispose) => {
			const value = useStore(store);
			expect(value()).toBe(first);

			store.set(second);
			flush();
			expect(value()).toBe(second);
			dispose();
		});
	});

	it("stops listening when its owner is disposed", () => {
		const store = atom(0);
		createRoot((dispose) => {
			useStore(store);
			expect(store.lc).toBe(1);
			dispose();
		});
		expect(store.lc).toBe(0);
	});
});
