// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createTurnstileWidget,
	isCaptchaWidgetError,
} from "./turnstile-widget";

interface RenderOptions {
	sitekey: string;
	appearance: string;
	language?: string;
	callback: (token: string) => void;
	"error-callback": (code?: string) => void;
	"expired-callback": () => void;
}

/** Turnstile's page API, with the widget's callbacks in the test's hands. */
function fakeTurnstile() {
	const rendered: RenderOptions[] = [];
	const api = {
		render: vi.fn((_container: HTMLElement, options: RenderOptions) => {
			rendered.push(options);
			return "widget-1";
		}),
		reset: vi.fn(),
		remove: vi.fn(),
	};
	return { api, rendered };
}

/** Lets the widget's own promise chain (script, then render) run. */
const settle = async () => {
	await Promise.resolve();
	await Promise.resolve();
};

describe("createTurnstileWidget", () => {
	let fake: ReturnType<typeof fakeTurnstile>;
	let container: HTMLElement;

	beforeEach(() => {
		fake = fakeTurnstile();
		Object.assign(window, { turnstile: fake.api });
		container = document.createElement("div");
		document.body.append(container);
	});

	afterEach(() => {
		Reflect.deleteProperty(window, "turnstile");
		container.remove();
		vi.useRealTimers();
	});

	it("renders out of sight with the site key and hands a token over as the request header", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();

		expect(fake.api.render).toHaveBeenCalledOnce();
		expect(fake.rendered[0]).toMatchObject({
			sitekey: "site-key",
			appearance: "interaction-only",
		});

		fake.rendered[0]?.callback("token-1");
		expect(await widget.take()).toEqual({ "x-captcha-response": "token-1" });
	});

	it("gives each token out once and asks the widget for the next", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();
		fake.rendered[0]?.callback("token-1");

		await widget.take();
		expect(fake.api.reset).toHaveBeenCalledWith("widget-1");

		// The first token is spent: the second call waits for the next one.
		const second = widget.take();
		fake.rendered[0]?.callback("token-2");
		expect(await second).toEqual({ "x-captcha-response": "token-2" });
	});

	it("waits for a token that is not there yet", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		const taken = widget.take();
		await settle();

		fake.rendered[0]?.callback("late-token");

		expect(await taken).toEqual({ "x-captcha-response": "late-token" });
	});

	it("rejects with the provider's code when the widget fails", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();
		const taken = widget.take();

		fake.rendered[0]?.["error-callback"]("110200");

		const error = await taken.catch((caught: unknown) => caught);
		expect(isCaptchaWidgetError(error)).toBe(true);
		expect(error).toMatchObject({
			code: "CAPTCHA_WIDGET_FAILED",
			providerCode: "110200",
		});
	});

	it("reports a failure that happened before anyone waited, then tries again", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();
		fake.rendered[0]?.["error-callback"]("300030");

		await expect(widget.take()).rejects.toMatchObject({
			code: "CAPTCHA_WIDGET_FAILED",
		});
		expect(fake.api.reset).toHaveBeenCalledOnce();

		fake.rendered[0]?.callback("after-retry");
		expect(await widget.take()).toEqual({
			"x-captcha-response": "after-retry",
		});
	});

	it("drops a token that ran out unused and asks for another", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();
		fake.rendered[0]?.callback("stale");

		fake.rendered[0]?.["expired-callback"]();
		expect(fake.api.reset).toHaveBeenCalledOnce();

		const taken = widget.take();
		fake.rendered[0]?.callback("fresh");
		expect(await taken).toEqual({ "x-captcha-response": "fresh" });
	});

	it("gives up after the timeout", async () => {
		vi.useFakeTimers();
		const widget = createTurnstileWidget(container, {
			siteKey: "site-key",
			timeout: 5_000,
		});
		const taken = widget.take().catch((caught: unknown) => caught);

		await vi.advanceTimersByTimeAsync(5_000);

		expect(await taken).toMatchObject({ code: "CAPTCHA_WIDGET_TIMEOUT" });
	});

	it("takes the widget off the page and rejects whoever was waiting", async () => {
		const widget = createTurnstileWidget(container, { siteKey: "site-key" });
		await settle();
		const taken = widget.take().catch((caught: unknown) => caught);

		widget.remove();

		expect(fake.api.remove).toHaveBeenCalledWith("widget-1");
		expect(await taken).toMatchObject({ code: "CAPTCHA_WIDGET_REMOVED" });
		await expect(widget.take()).rejects.toMatchObject({
			code: "CAPTCHA_WIDGET_REMOVED",
		});
	});

	it("loads the provider's script once when the page has none", async () => {
		Reflect.deleteProperty(window, "turnstile");
		// The test page does not fetch scripts: keep the tag and play its events.
		const added: HTMLScriptElement[] = [];
		const append = vi
			.spyOn(document.head, "append")
			.mockImplementation((...nodes) => {
				for (const node of nodes) {
					if (node instanceof HTMLScriptElement) added.push(node);
				}
			});

		const first = createTurnstileWidget(container, { siteKey: "site-key" });
		const second = createTurnstileWidget(container, { siteKey: "site-key" });

		expect(added).toHaveLength(1);
		expect(added[0]?.src).toBe(
			"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit",
		);

		// The script arrives: both widgets render.
		Object.assign(window, { turnstile: fake.api });
		added[0]?.dispatchEvent(new Event("load"));
		await settle();
		expect(fake.api.render).toHaveBeenCalledTimes(2);

		first.remove();
		second.remove();
		append.mockRestore();
	});
});
