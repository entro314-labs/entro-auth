import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { ErrorScreen } from "./screens/error";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("The page has no #root element.");

/**
 * React 19 reports a render error that nothing caught here, after it has
 * unmounted the tree; the error screen takes its place. This is the app's
 * error boundary, without a class component.
 */
const root = createRoot(container, {
	onUncaughtError(error) {
		console.error(error);
		queueMicrotask(() => root.render(<ErrorScreen error={error} />));
	},
});

root.render(
	<StrictMode>
		<App />
	</StrictMode>,
);
