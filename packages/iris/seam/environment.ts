import type { Environment } from "vitest/runtime";
import { builtinEnvironments } from "vitest/runtime";

const happyDom = builtinEnvironments["happy-dom"];

/**
 * happy-dom, with Node's own fetch classes. A browser hides `Cookie` and
 * `Set-Cookie` from scripts and keeps the cookies itself; the test client has
 * no browser behind it, so it has to read and send them.
 */
export default {
	...happyDom,
	name: "happy-dom-node-fetch",
	async setup(global, options) {
		const { fetch, Headers, Request, Response, AbortController, AbortSignal } =
			global;
		const environment = await happyDom.setup(global, options);
		// Motion hands opacity and transforms to the browser's own animations
		// where `Element.animate` exists. happy-dom's stand-in rejects the
		// promise of one that is cancelled, with nothing listening, and a run
		// ended on an unhandled `AbortError` about one time in three. Without
		// the method Motion animates in script, which `skipAnimations` then
		// finishes at once.
		Reflect.deleteProperty(global.Element.prototype, "animate");
		// happy-dom draws no canvas and loads no fonts. MiddleTruncation
		// measures text on a canvas, here 7px a character, and fits it again
		// when fonts load.
		Object.assign(global.HTMLCanvasElement.prototype, {
			getContext: () => ({
				font: "",
				measureText: (text: string) => ({ width: text.length * 7 }),
			}),
		});
		if (!("fonts" in global.document)) {
			Object.defineProperty(global.document, "fonts", {
				value: new global.EventTarget(),
			});
		}
		Object.assign(global, {
			fetch,
			Headers,
			Request,
			Response,
			// Node's Request takes only its own signals.
			AbortController,
			AbortSignal,
		});
		return environment;
	},
} satisfies Environment;
