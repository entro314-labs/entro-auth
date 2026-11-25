import type { Store, StoreValue } from "nanostores";
import type { Accessor } from "solid-js";
import { createSignal, onCleanup } from "solid-js";

/**
 * Subscribes to store changes and gets store’s value.
 *
 * The value is held in a signal, which Solid 1 and Solid 2 both have under
 * the same name (Solid 2 moved stores out of `solid-js/store`).
 *
 * @param store Store instance.
 * @returns Store value.
 */
export function useStore<
	SomeStore extends Store,
	Value extends StoreValue<SomeStore>,
>(store: SomeStore): Accessor<Value> {
	// Activate the store explicitly:
	// https://github.com/nanostores/solid/issues/19
	const unbindActivation = store.listen(() => {});

	// The updater form on both, so a value that is itself a function is stored
	// rather than called.
	const [state, setState] = createSignal<Value>(store.get());

	// `listen`, not `subscribe`: the signal already holds the current value,
	// and a write made here, while a component is being set up, is one Solid 2
	// refuses.
	const unsubscribe = store.listen((newValue: Value) => {
		setState(() => newValue);
	});

	onCleanup(() => unsubscribe());

	// Remove temporary listener now that there is already a proper subscriber.
	unbindActivation();

	return state;
}
