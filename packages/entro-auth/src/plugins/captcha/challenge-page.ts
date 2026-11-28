/*
 * The page a client that cannot run the widget itself is shown: a native app
 * loads it in a web view and is handed the token. It carries no inline script
 * or style, so it runs under a Content-Security-Policy that allows the
 * application's own origin and the provider's.
 *
 * What the page says to the web view around it is JSON, posted to
 * `window.ReactNativeWebView` (see `./client.ts` for the reader).
 */

const TURNSTILE_SCRIPT =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=entroAuthCaptchaReady";

const escapeAttribute = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");

/** The page: a place for the widget, this plugin's script, then the provider's. */
export const challengePageHTML = (siteKey: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Verification</title>
</head>
<body>
<div id="challenge" data-sitekey="${escapeAttribute(siteKey)}"></div>
<script src="?part=script"></script>
<script src="${TURNSTILE_SCRIPT}" async defer></script>
</body>
</html>
`;

/**
 * The page's own script. The widget stays out of sight unless the visitor has
 * to do something, which the page announces so the web view can be shown for
 * as long as that takes. A token is good for one request:
 * `entroAuthCaptchaReset()` asks for the next one.
 */
export const challengePageScript = `(function () {
	var send = function (message) {
		var bridge = window.ReactNativeWebView;
		if (bridge && typeof bridge.postMessage === "function") {
			bridge.postMessage(JSON.stringify(message));
		}
	};
	window.entroAuthCaptchaReady = function () {
		var element = document.getElementById("challenge");
		var widget = window.turnstile.render(element, {
			sitekey: element.getAttribute("data-sitekey"),
			appearance: "interaction-only",
			callback: function (token) {
				send({ type: "token", token: token });
			},
			"error-callback": function (code) {
				send({ type: "error", code: String(code) });
				return true;
			},
			"expired-callback": function () {
				send({ type: "expired" });
				window.turnstile.reset(widget);
			},
			"before-interactive-callback": function () {
				send({ type: "interactive" });
			},
			"after-interactive-callback": function () {
				send({ type: "idle" });
			},
		});
		window.entroAuthCaptchaReset = function () {
			window.turnstile.reset(widget);
		};
	};
})();
`;
