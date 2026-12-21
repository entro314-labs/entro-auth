import { lazy, Suspense, useEffect, useState } from "react";
import { EntroMark } from "./brand/entro-mark";
import { SiteFooter } from "./components/iris/blocks/site-footer/site-footer";
import { SiteHeader } from "./components/iris/blocks/site-header/site-header";
import { IrisProvider } from "./components/iris/lib/provider";
import { Spinner } from "./components/iris/spinner/spinner";
import { ThemeSwitch } from "./components/iris/theme-switch/theme-switch";
import { Link, useRoute } from "./router";
import type { Route } from "./routes";
import { useTheme } from "./theme";

// One chunk per page: a visit loads only the page it opens.
const Home = lazy(() => import("./screens/home"));
const Search = lazy(() => import("./screens/search"));
const ListingPage = lazy(() => import("./screens/listing"));
const Submit = lazy(() => import("./screens/submit"));
const About = lazy(() => import("./screens/about"));
const NotFound = lazy(() => import("./screens/not-found"));
const Palette = lazy(() => import("./palette"));

const DOCS_URL =
	"https://entroauth.com/docs/plugins/agent-auth#being-listed-in-the-directory";

const TITLES: Record<Route["name"], string> = {
	home: "Agent directory",
	search: "Search",
	listing: "Listing",
	submit: "List a service",
	about: "How it works",
	"not-found": "Page not found",
};

function Page({ route }: { route: Route }) {
	switch (route.name) {
		case "home":
			return <Home />;
		case "search":
			return <Search query={route.query} />;
		case "listing":
			return <ListingPage host={route.host} />;
		case "submit":
			return <Submit initialOrigin={route.origin} />;
		case "about":
			return <About docsUrl={DOCS_URL} />;
		case "not-found":
			return <NotFound />;
	}
}

function PageFallback() {
	return (
		<div className="grid min-h-[50vh] place-items-center" role="status">
			<Spinner label="Loading the page" />
		</div>
	);
}

/** The frame of every page: header, the page, footer, and the ⌘K palette. */
export function App() {
	const route = useRoute();
	const [theme, setTheme] = useTheme();
	const [paletteOpen, setPaletteOpen] = useState(false);

	useEffect(() => {
		document.title =
			route.name === "home"
				? "Agent directory · Entro Auth"
				: `${TITLES[route.name]} · Agent directory`;
	}, [route.name]);

	// ⌘K or Ctrl K opens the palette from anywhere; the palette itself closes on Escape.
	useEffect(() => {
		function onKey(event: KeyboardEvent) {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setPaletteOpen((open) => !open);
			}
		}
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	const current =
		route.name === "search"
			? "search"
			: route.name === "about"
				? "about"
				: undefined;

	return (
		<IrisProvider link={Link}>
			<a
				href="#main"
				className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-surface focus:px-3 focus:py-2"
			>
				Skip to content
			</a>
			<SiteHeader
				variant="simple"
				brand={{
					name: "Directory",
					href: "/",
					mark: (
						<span className="flex items-center gap-2">
							<EntroMark size={22} />
							<span className="hidden font-display font-semibold tracking-[-0.01em] sm:inline">
								Entro Auth
							</span>
						</span>
					),
				}}
				items={[
					{ value: "search", label: "Search", href: "/search" },
					{ value: "about", label: "How it works", href: "/about" },
					{ value: "docs", label: "Docs", href: DOCS_URL },
				]}
				current={current}
				secondaryAction={{
					label: "Search  ⌘K",
					onClick: () => setPaletteOpen(true),
				}}
				primaryAction={{ label: "List a service", href: "/submit" }}
				label="Main"
			/>
			<main id="main" className="min-h-dvh">
				<Suspense fallback={<PageFallback />}>
					<Page route={route} />
				</Suspense>
			</main>
			<div className="mx-auto mt-16 w-full max-w-6xl border-t border-line px-5 sm:px-8">
				<SiteFooter
					variant="minimal"
					brand={{
						name: "Entro Auth Directory",
						href: "/",
						mark: <EntroMark size={18} />,
					}}
					tagline="Services that agents can sign in to, verified by their own discovery documents."
					links={[
						{ label: "Search", href: "/search" },
						{ label: "List a service", href: "/submit" },
						{ label: "How it works", href: "/about" },
						{ label: "Docs", href: DOCS_URL, external: true },
					]}
					socials={[]}
					legal={[]}
					newsletter={null}
					status={null}
				/>
				<div className="flex items-center justify-between gap-4 border-t border-line-soft py-5">
					<p className="voice text-micro text-ink-3">directory.entroauth.com</p>
					<ThemeSwitch theme={theme} onThemeChange={(next) => setTheme(next)} />
				</div>
			</div>
			{paletteOpen && (
				<Suspense fallback={null}>
					<Palette
						open={paletteOpen}
						onOpenChange={setPaletteOpen}
						theme={theme}
						onTheme={setTheme}
					/>
				</Suspense>
			)}
		</IrisProvider>
	);
}
