import type { CompareSection, Plan } from "@/lib/plans";
import type { Dictionary } from "./en";
import type { PluralForms } from "./format";

/**
 * The plans of the hosted service, as they were settled on 2026-12-21. The service's own plan table holds the
 * same numbers: change both together, and every language with them. Business is named and not for sale yet.
 */
const plans: readonly Plan[] = [
	{
		id: "free",
		name: "Free",
		price: "$0",
		priceUnit: null,
		tagline: "Dla produktu, który zdobywa pierwszych użytkowników.",
		features: [
			"10 000 aktywnych użytkowników miesięcznie",
			"2 hostowane aplikacje i 1 połączona aplikacja",
			"Hostowane strony logowania i wystawca OpenID Connect",
			"Sentinel odnotowuje to, co wykryje",
			"7 dni logu audytu",
		],
	},
	{
		id: "pro",
		name: "Pro",
		price: "$25",
		priceUnit: "miesięcznie",
		tagline: "Dla produktu, który ma klientów.",
		features: [
			[
				"25 000 aktywnych użytkowników miesięcznie w cenie",
				"$0.02 za każdego kolejnego",
			],
			"Dowolna liczba aplikacji i połączonych aplikacji",
			"Własna domena dla każdej aplikacji",
			"Strony logowania bez „Secured by Entro Auth”",
			"Sentinel może odrzucić rejestrację lub logowanie",
			"90 dni logu audytu",
		],
	},
	{
		id: "business",
		name: "Business",
		price: "Jeszcze nie w sprzedaży",
		priceUnit: null,
		tagline:
			"Dla produktu sprzedawanego firmom. W wersji zapoznawczej: włączany dla przestrzeni roboczej na prośbę.",
		features: [
			"Single sign-on dla każdej organizacji klienta",
			"Synchronizacja katalogu przez SCIM",
			"Twoja aplikacja jako dostawca tożsamości SAML",
			"Eksport logu audytu, miejsca i role w panelu",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Użycie",
		rows: [
			{
				label: "Aktywni użytkownicy miesięcznie",
				tip: "Użytkownik liczy się raz w miesiącu, przy pierwszym logowaniu do dowolnej aplikacji.",
				values: [
					"10 000",
					["25 000 w cenie", "potem $0.02 za każdego"],
					"Do ogłoszenia",
				],
			},
			{
				label: "Hostowane aplikacje",
				values: ["2", "Bez limitu", "Bez limitu"],
			},
			{
				label: "Połączone aplikacje",
				values: ["1", "Bez limitu", "Bez limitu"],
			},
			{
				label: "Osoby w przestrzeni roboczej",
				values: ["3", "10", "Bez limitu"],
			},
		],
	},
	{
		title: "Funkcje",
		rows: [
			{
				label: "Hostowane strony logowania i wystawca OpenID Connect",
				values: [true, true, true],
			},
			{ label: "Własna domena", values: [false, true, true] },
			{
				label: "Strony logowania bez znaku Entro Auth",
				values: [false, true, true],
			},
			{
				label: "Sentinel",
				values: [
					"Odnotowuje",
					"Odnotowuje lub odrzuca",
					"Odnotowuje lub odrzuca",
				],
			},
			{
				label: "Widoczny log audytu",
				values: ["7 dni", "90 dni", "Do ogłoszenia"],
			},
		],
	},
	{
		title: "Business, w wersji zapoznawczej",
		rows: [
			{
				label: "Single sign-on dla organizacji klienta",
				values: [false, false, "W wersji zapoznawczej"],
			},
			{
				label: "Synchronizacja katalogu przez SCIM",
				values: [false, false, "W wersji zapoznawczej"],
			},
			{
				label: "Dostawca tożsamości SAML i provisioning",
				values: [false, false, "W wersji zapoznawczej"],
			},
			{
				label: "Eksport logu audytu, miejsca i role",
				values: [false, false, "W wersji zapoznawczej"],
			},
		],
	},
];

const postCount: PluralForms = {
	one: "{count} wpis",
	few: "{count} wpisy",
	many: "{count} wpisów",
	other: "{count} wpisu",
};
const publishedCount: PluralForms = {
	one: "{count} opublikowany",
	few: "{count} opublikowane",
	many: "{count} opublikowanych",
	other: "{count} opublikowanego",
};

/** The site's Polish words; see `en.ts` for the conventions. */
export const pl: Dictionary = {
	meta: {
		title: "Entro Auth: uwierzytelnianie open source dla TypeScriptu",
		description:
			"Uwierzytelnianie dla TypeScriptu: wzmocnione ustawienia domyślne, podpisy postkwantowe, EU eID i uwierzytelnianie agentów. Działa w twojej aplikacji, na twojej bazie danych.",
	},
	language: {
		label: "Język",
		choose: "Wybierz język",
	},
	header: {
		nav: {
			docs: "Dokumentacja",
			plugins: "Wtyczki",
			changelog: "Lista zmian",
			community: "Społeczność",
		},
		github: "GitHub",
		install: "Instalacja",
		themeLabel: "Zmień motyw kolorystyczny",
		release: {
			text: "Entro Auth 2.5 jest dostępne: rotacja sekretów bez wylogowywania użytkowników, ściślejsze logowanie hasłem i drugim składnikiem oraz polecenia dostawcy tożsamości SAML w CLI. Przed aktualizacją przeczytaj zmiany, które mogą coś zepsuć.",
			link: "Co nowego",
			dismiss: "Zamknij ogłoszenie o wydaniu",
		},
	},
	footer: {
		tagline: "Uwierzytelnianie dla ludzi i agentów.",
		columns: {
			product: "Produkt",
			resources: "Zasoby",
			company: "Firma",
		},
		links: {
			framework: "Framework",
			introduction: "Wprowadzenie",
			installation: "Instalacja",
			plugins: "Wtyczki",
			changelog: "Lista zmian",
			community: "Społeczność",
			aiResources: "Zasoby AI",
			pricing: "Cennik",
			enterprise: "Enterprise",
		},
		legal: {
			terms: "Regulamin",
			privacy: "Prywatność",
			dpa: "DPA",
		},
		labels: {
			navigation: "Stopka",
			legal: "Informacje prawne",
			social: "Media społecznościowe",
		},
	},
	search: {
		trigger: "Szukaj w dokumentacji",
		dialog: "Przeszukaj dokumentację",
		placeholder: "Szukaj w dokumentacji",
		results: "Wyniki wyszukiwania",
		startHere: "Zacznij tutaj",
		pages: "Strony",
		sections: "Sekcje",
		content: "Treść",
		group: "Wyniki",
		searching: "Wyszukiwanie",
		noMatches: "Brak wyników",
		loading: "Wczytywanie indeksu.",
		tryAnother: "Spróbuj innego słowa albo przejrzyj panel boczny.",
		clear: "Wyczyść wyszukiwanie",
		close: "Zamknij wyszukiwanie",
	},
	docs: {
		navigation: "Dokumentacja",
		menu: "Menu dokumentacji",
		closeMenu: "Zamknij menu",
		getStarted: "Zacznij",
		collapse: "Zwiń",
		expand: "Rozwiń",
		onThisPage: "Na tej stronie",
		copyPage: "Kopiuj stronę",
		copied: "Skopiowano",
		copyFailed: "Nie udało się skopiować",
		openIn: "Otwórz w",
		copyMarkdownLink: "Kopiuj link do Markdownu",
		askAbout: "Przeczytaj {url}, chcę zadać kilka pytań na jej temat.",
		edit: "Edytuj tę stronę na GitHubie",
		updated: "Zaktualizowano {date}",
		pagination: "Poprzednia i następna strona",
		previous: "Poprzednia",
		next: "Następna",
		fallback: {
			title: "Ta strona nie jest jeszcze przetłumaczona",
			body: "Czytasz wersję angielską.",
			link: "Otwórz stronę po angielsku",
		},
	},
	notFound: {
		eyebrow: "Błąd 404",
		heading: "Tej strony tu nie ma.",
		body: "Adres może zawierać literówkę albo strona została przeniesiona. Zacznij od dokumentacji i poszukaj w niej tego, czego potrzebujesz, albo wróć na stronę główną.",
		docs: "Przejdź do dokumentacji",
		home: "Przejdź na stronę główną",
		log: "dziennik żądań",
		badge: "Nie znaleziono",
		missing: "brak strony pod tym adresem",
	},
	home: {
		eyebrow: "Open source · TypeScript · MIT",
		title: "Uwierzytelnianie dla ludzi i agentów.",
		lead: "Logowanie, sesje, organizacje, EU eID i dostęp dla agentów w twojej aplikacji TypeScript, na twojej bazie danych. Działa bez konfiguracji: tokeny OAuth szyfrowane w spoczynku, sesje unieważniane po resecie hasła i tokeny JWT podpisywane ML-DSA-65 tam, gdzie runtime to obsługuje.",
		seeCode: "Zobacz kod",
		stack: {
			runtimes: {
				label: "Środowiska",
				value: "Node.js 24.7+ · Bun · Deno · Workers",
			},
			adapters: {
				label: "Adaptery",
				value: "Postgres · SQLite · MySQL · Drizzle · CapyDB",
			},
			ui: {
				label: "UI i i18n",
				value: "Bloki Iris UI w twoim repozytorium · 23 języki",
			},
		},
		defaultsTitle: "Włączone domyślnie",
		securityReference: "Dokumentacja bezpieczeństwa",
		defaults: {
			pqJwt: {
				title: "Postkwantowe JWT",
				description:
					"jwt() tworzy klucze ML-DSA-65 (RFC 9964) tam, gdzie obsługuje je Web Crypto, oauthProvider() przyjmuje klucze klientów ML-DSA, a klucze dostępu w pierwszej kolejności proponują ML-DSA-44.",
			},
			hardened: {
				title: "Wzmocnione ustawienia domyślne",
				description:
					"Tokeny dostawców są szyfrowane w spoczynku twoim sekretem, reset hasła kończy sesje i cofa zgody OAuth, a wrażliwe operacje wymagają świeżej sesji.",
			},
			twoFactor: {
				title: "Drugi składnik wszędzie",
				description:
					"Hasła, magic linki, wysyłane kody, dostawcy społecznościowi, SSO i One Tap zatrzymują się na drugim kroku: aplikacji uwierzytelniającej, kodzie albo kluczu dostępu.",
			},
			euId: {
				title: "Zweryfikowana tożsamość z UE",
				description:
					"Logowanie krajowym eID i weryfikacja zalogowanych użytkowników na potrzeby AML lub kontroli wieku przez OpsisID, z PKCE i żądaniami PAR.",
			},
		},
		code: {
			eyebrow: "Architektura · TypeScript od początku do końca",
			title: "Konfiguracja w jednym pliku. Całość w twoim repozytorium.",
			lead: "Jeden plik określa adapter bazy danych, strategię sesji i wtyczki. CLI generuje dokładnie te tabele, których potrzebują twoje wtyczki, a klient sam wnioskuje typy każdej trasy, payloadu i claimu, bez generowania kodu.",
			tables: "Tabele generujesz poleceniem",
			blocks: "Typowane handlery do bloków Iris UI z pakietu",
			isolated:
				"Każda wtyczka wnosi własne trasy i tabele; dodanie jej nie zmienia twoich tras",
			installGuide: "Przewodnik instalacji",
			irisBlocks: "Bloki Iris UI",
			examples: "Przykłady kodu",
			captions: {
				auth: "Instancja serwera: adapter Drizzle, cache sesji w pliku cookie z JWT, klucze dostępu, uniwersalne 2FA, organizacje, JWKS z ML-DSA-65 i uwierzytelnianie agentów AI.",
				proxy:
					"Middleware i proxy brzegowe weryfikują claimy organizacji z podpisanego pliku cookie bez zapytania do bazy.",
				signIn:
					"Typowane handlery Iris UI łączą skopiowane do projektu bloki logowania, konta i organizacji bezpośrednio z twoim klientem Entro Auth.",
			},
		},
		chapterNav: "Rozdziały strony",
		readDocs: "Przeczytaj dokumentację",
		chapters: {
			signIn: {
				name: "Logowanie",
				navLabel: "Logowanie",
				title: "Najpierw klucze dostępu, a drugi składnik bez luk.",
				intro:
					"Drugi składnik to bramka sesji, a nie krok formularza z hasłem: z wtyczką two-factor hasła, magic linki, wysyłane kody, dostawcy społecznościowi, SSO i One Tap domyślnie się na nim zatrzymują. Dzięki passkeyom użytkownicy mogą w ogóle nie używać haseł.",
				cards: {
					passkey: {
						title: "Klucze dostępu (passkeys)",
						description:
							"Rejestracja i logowanie biometrią albo kluczem bezpieczeństwa, bez przechowywanego hasła, z pierwszeństwem dla kluczy ML-DSA-44 tam, gdzie Web Crypto potrafi je zweryfikować.",
					},
					twoFactor: {
						title: "Drugi składnik, wszędzie",
						description:
							"Domyślnie drugiego kroku wymaga też logowanie przez dostawców społecznościowych, magic linki i kody jednorazowe, a nie tylko logowanie hasłem.",
					},
				},
			},
			sessions: {
				name: "Sesje i edge",
				navLabel: "Sesje i edge",
				title: "Sesje, które odpowiadają, zanim ruszą twoje trasy.",
				intro:
					"Zachowaj unieważnianie sesji w bazie danych bez płacenia zapytaniem do bazy przy każdym żądaniu. Krótkotrwałe, podpisane pliki cookie niosą pochodne claimy, więc middleware i proxy brzegowe autoryzują w pamięci.",
				cards: {
					sessions: {
						title: "Sesje i urządzenia",
						description:
							"Przeglądaj aktywne urządzenia, natychmiast unieważniaj pojedyncze sesje i trzymaj kilka zalogowanych kont w jednej przeglądarce.",
					},
					claims: {
						title: "Claimy w pliku cookie",
						description:
							"Umieść pochodne claimy, takie jak aktywna organizacja i rola, w podpisanym cache cookie, weryfikowanym samymi kluczami publicznymi.",
					},
				},
			},
			teams: {
				name: "Organizacje",
				navLabel: "Organizacje",
				title: "Zespoły multi-tenant, typowane w twoim repozytorium.",
				intro:
					"Modeluj przestrzenie robocze, zaproszenia i firmowe SSO bez wyklikiwania w panelu. Uprawnienia żyją w TypeScripcie obok twoich tras, a każdy tenant może podłączyć własnego dostawcę tożsamości SAML lub OIDC.",
				cards: {
					roles: {
						title: "Organizacje i role",
						description:
							"Definiuj role i uprawnienia do zasobów w kodzie; każdy nowy członek dostaje dokładnie te uprawnienia, które ma jego rola.",
					},
					sso: {
						title: "Single sign-on dla każdej organizacji",
						description:
							"Dopasuj firmowy adres e-mail do dostawcy SAML 2.0 lub OIDC jego organizacji, z własnością domeny potwierdzoną przez DNS.",
					},
					waitlist: {
						title: "Lista oczekujących i zaproszenia",
						description:
							"Trzymaj rejestrację zamkniętą we wszystkich metodach uwierzytelniania, dopóki adres nie dostanie wyraźnego zaproszenia.",
					},
				},
			},
			agents: {
				name: "Agenci i MCP",
				navLabel: "Agenci i MCP",
				title:
					"Dawaj agentom AI wąskie uprawnienia zatwierdzone przez człowieka.",
				intro:
					"Agenci nie powinni dziedziczyć pełnych plików cookie użytkownika ani długowiecznych kluczy root. Udostępniaj nazwane możliwości, wymagaj zgody człowieka przez device flow lub CIBA i działaj jako serwer OAuth dla klientów MCP.",
				cards: {
					agent: {
						title: "Możliwości agentów",
						description:
							"Agent prosi o konkretną możliwość, użytkownik zatwierdza ją przez autoryzację urządzenia lub CIBA, a wywołania bez zgody są odrzucane.",
					},
					mcp: {
						title: "Serwer autoryzacji MCP",
						description:
							"Uwierzytelniaj klientów Model Context Protocol bezpośrednio w swojej aplikacji, rozpoznając ich po dokumencie metadanych klienta.",
					},
					apiKeys: {
						title: "Klucze API z zakresami",
						description:
							"Wydawaj klucze ze szczegółowymi uprawnieniami, limitami żądań i automatycznym wygasaniem dla narzędzi CLI i usług działających w tle.",
					},
				},
			},
			provider: {
				name: "OAuth i klucze postkwantowe",
				navLabel: "OAuth i klucze PQ",
				title:
					"Podpisuj tokeny dla aplikacji partnerów i dla weryfikatorów postkwantowych.",
				intro:
					"Zamień swoją aplikację w dostawcę OAuth 2.1 i OpenID Connect, publikuj w JWKS klucze ML-DSA (RFC 9964) obok EdDSA, żeby usługi przechodziły na nie po kolei, i wysyłaj zdarzenia konta jako podpisane webhooki z ponowieniami.",
				cards: {
					oauth: {
						title: "Własny dostawca OAuth 2.1",
						description:
							"Pushed authorization requests, zgoda użytkownika, wymiana kodu i tokeny dostępu powiązane z kluczem DPoP klienta.",
					},
					pq: {
						title: "Postkwantowy JWKS",
						description:
							"Opublikuj klucz podpisu ML-DSA-65 obok EdDSA pod /api/auth/jwks, żeby wewnętrzni i partnerscy weryfikatorzy przechodzili na niego po kolei.",
					},
					webhooks: {
						title: "Zdarzenia konta i outbox",
						description:
							"Kolejkuj Standard Webhooks w tabeli outbox i ponawiaj nieudane dostawy z oryginalnym webhook-id.",
					},
				},
			},
			protection: {
				name: "Ochrona przed nadużyciami",
				navLabel: "Nadużycia",
				title: "Odrzucaj ruch botów, reaguj na nieuczciwych użytkowników.",
				intro:
					"Chroń publiczne endpointy uwierzytelniania, zanim cokolwiek trafi do bazy, i daj operatorom natychmiastowe blokady oraz ograniczoną w czasie impersonację. Kontrole logowania Sentinel są częścią Entro Auth Infrastructure, dostępnego w wersji zapoznawczej tylko na zaproszenie.",
				cards: {
					captcha: {
						title: "Captcha na poziomie trasy",
						description:
							"Wymuszaj Turnstile, reCAPTCHA, hCaptcha lub CaptchaFox na wybranych endpointach; wyniki poniżej progu są odrzucane już na wejściu.",
					},
					admin: {
						title: "Blokady i impersonacja",
						description:
							"Unieważniaj wszystkie aktywne sesje przy blokowaniu konta albo otwieraj audytowaną, godzinną sesję wsparcia jako użytkownik.",
					},
					sentinel: {
						title: "Sentinel · wersja zapoznawcza",
						description:
							"Sprawdza rejestracje i logowania pod kątem adresów jednorazowych, credential stuffingu, niemożliwych podróży i botów, przez Entro Auth Infrastructure. Tutaj pokazany na przykładowych danych.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "UI na żywo",
			eyebrow: "Na żywo · Prawdziwe komponenty",
			title: "Twoje komponenty, działające na żywo.",
			hint: "Interaktywne komponenty · wypróbuj dowolny e-mail z kodem",
			alsoInBox: "W zestawie także:",
			andMore: "i inne.",
			browsePlugins: "Przeglądaj pełną listę wtyczek",
		},
		start: {
			eyebrow: "Start",
			title: "Od pustej aplikacji do zalogowanych użytkowników.",
			install: "Przeczytaj przewodnik instalacji",
			compare: "Porównaj z alternatywami",
			github: "Zobacz na GitHubie",
		},
	},
	pricing: {
		meta: {
			title: "Cennik",
			description:
				"Entro Auth jest darmowy i open source na licencji MIT. Usługa hostowana ma plan Free oraz Pro za $25 miesięcznie. Jest dostępna tylko na zaproszenie i nic nie jest jeszcze naliczane.",
		},
		eyebrow: "Cennik",
		title: "Framework jest darmowy. Panel jest w wersji zapoznawczej.",
		lead: "Entro Auth jest darmowy i open source. Usługa hostowana jest w wersji zapoznawczej i dostępna tylko na zaproszenie. Prowadzi strony logowania i przechowuje użytkowników aplikacji, które hostujesz u nas, a aplikacjom, które same uruchamiają Entro Auth, daje panel, log audytu i Sentinel. Nic nie jest jeszcze naliczane.",
		frameworkTitle: "Framework",
		free: "darmowy i open source",
		framework: [
			"Licencja MIT",
			"Bez limitu użytkowników",
			"Wszystkie funkcje uwierzytelniania i wtyczki",
			"Działa na twoim serwerze i twojej bazie danych",
		],
		install: "Przeczytaj przewodnik instalacji",
		readFramework: "Przeczytaj o frameworku",
		plansTitle: "Plany usługi hostowanej",
		status: "Wersja zapoznawcza, na zaproszenie",
		contactSales: "Kontakt ze sprzedażą",
		requestAccess: "Poproś o dostęp",
		businessStatus: "W wersji zapoznawczej, tylko na zaproszenie",
		plansNote:
			"Hostowana aplikacja to strona logowania, jej użytkownicy i wystawca OpenID Connect, które prowadzimy za ciebie. Połączona aplikacja to twoja własna instancja Entro Auth, która raportuje do panelu. Rozliczenia jeszcze nie ruszyły: każdy workspace jest na razie w planie Free, a jego limity nie są egzekwowane. Aby wypróbować wersję zapoznawczą, poproś o zaproszenie.",
		compareTitle: "Porównaj plany",
		previewTitle: "Co pokazuje panel",
		aboutInfrastructure: "O Infrastructure",
		previewLead:
			"Ilustracja panelu. Wszystkie nazwy i liczby to przykładowe dane.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Nietypowe wymagania bezpieczeństwa lub skali?",
		plans,
		compare: {
			sections: compareSections,
			caption: "Porównanie planów usługi hostowanej",
			feature: "Funkcja",
			included: "W cenie",
			notIncluded: "Brak",
			addon: "Dodatek",
			about: "Więcej informacji: {label}",
			planToCompare: "Plan do porównania",
			planCaption: "Plan {plan}",
		},
	},
	enterprise: {
		meta: {
			title: "Enterprise",
			description:
				"Entro Auth dla większych organizacji: plan Business, w wersji zapoznawczej, albo własne warunki. Napisz do nas o swoich wymaganiach.",
		},
		eyebrow: "Enterprise",
		title: "Entro Auth dla twojej organizacji.",
		lead: "Framework open source działa na twoich serwerach, z wbudowanym SSO, organizacjami i kontrolą dostępu opartą na rolach. Płatne wsparcie nie jest jeszcze dostępne, a plan Business jest w wersji zapoznawczej, tylko na zaproszenie; napisz, czego potrzebujesz.",
		viewPricing: "Zobacz cennik",
		planTitle: "Plan Business",
		planStatus: "W wersji zapoznawczej",
		planLead:
			"Business, plan powyżej Pro, jest w wersji zapoznawczej i nie jest jeszcze sprzedawany: włączamy go dla przestrzeni roboczej na prośbę. Napisz, których z tych rzeczy potrzebujesz.",
		contactTitle: "Skontaktuj się z nami",
		contactLead:
			"Napisz, co budujesz, a ktoś z naszego zespołu odpowie ci e-mailem.",
		form: {
			fullName: "Imię i nazwisko",
			fullNamePlaceholder: "Twoje imię i nazwisko",
			company: "Firma",
			companyPlaceholder: "Nazwa firmy",
			email: "Firmowy e-mail",
			emailPlaceholder: "imie@firma.pl",
			companySize: "Wielkość firmy",
			companySizePlaceholder: "Wybierz wielkość",
			description: "W czym możemy pomóc?",
			descriptionPlaceholder: "Opowiedz nam o swoim projekcie i wymaganiach",
			failedTitle: "Wiadomość nie została wysłana",
			genericFailure:
				"Formularz nie mógł wysłać wiadomości. Spróbuj ponownie albo napisz na labs@entroauth.com.",
			send: "Wyślij wiadomość",
			consentBefore: "Wysyłając ten formularz, akceptujesz nasz",
			terms: "regulamin",
			and: "i",
			privacy: "politykę prywatności",
			consentAfter: ".",
			sentTitle: "Wiadomość wysłana",
			sentBody: "Dziękujemy. Odpowiemy na podany adres.",
		},
	},
	community: {
		meta: {
			title: "Społeczność",
			description:
				"Społeczność Entro Auth: kontrybutorzy, statystyki projektu oraz wtyczki i adaptery tworzone przez społeczność.",
		},
		eyebrow: "Społeczność",
		title: "Wtyczki, adaptery i ludzie, którzy je piszą.",
		lead: "Zgłaszaj problemy, proponuj zmiany i dziel się wtyczkami oraz adapterami, które piszesz.",
		github: "Zobacz na GitHubie",
		contributing: "Przeczytaj przewodnik dla kontrybutorów",
		npmDownloads: "Pobrania z npm",
		lastWeek: "w ostatnim tygodniu",
		weeklyDownloads: "Pobrania tygodniowe, ostatnie 6 miesięcy",
		githubStars: "Gwiazdki na GitHubie",
		contributors: "Kontrybutorzy",
		contributorsNote: "autorzy commitów od forka z Better Auth",
		pluginsTitle: "Wtyczki społeczności",
		writePlugin: "Napisz wtyczkę",
		adaptersTitle: "Adaptery społeczności",
		writeAdapter: "Napisz adapter",
		contributeEyebrow: "Współtwórz",
		contributeTitle: "Masz własną wtyczkę lub adapter?",
		contributeLead: "Otwórz pull request, a trafi na te listy.",
		openRepository: "Otwórz repozytorium",
	},
	changelog: {
		meta: {
			title: "Lista zmian",
			description:
				"Informacje o każdym wydaniu Entro Auth: funkcje, poprawki i zmiany łamiące zgodność, pobierane z wydań na GitHubie.",
		},
		eyebrow: "Lista zmian",
		title: "Wszystkie zmiany, poprawki i aktualizacje.",
		lead: "Każde wydanie Entro Auth, prosto z GitHuba.",
		prereleasesMarked: " Wersje przedpremierowe są oznaczone.",
		viewReleases: "Zobacz wydania na GitHubie",
		feed: "Subskrybuj kanał wydań",
		latest: "Najnowsze",
		published: "Opublikowano",
		seeReleasesFile: "Zobacz RELEASES.md",
		listed: "Wydania na liście",
		releases: "Wydania",
		allOnGitHub: "Wszystkie na GitHubie",
		prerelease: "Wersja przedpremierowa",
		viewOnGitHub: "Zobacz na GitHubie",
		showAll: "Pokaż pełne informacje",
		fold: "Zwiń informacje",
		failedCode: "GET /releases nie powiodło się",
		noneCode: "0 wydań",
		failedTitle: "Nie udało się wczytać informacji o wydaniach",
		noneTitle: "Nie opublikowano jeszcze żadnego wydania",
		failedBody:
			"Pobieramy je z GitHuba podczas budowania tej strony, a to żądanie się nie powiodło. Te same informacje znajdziesz na stronie wydań w repozytorium.",
		noneBody:
			"Informacje o wydaniach pojawią się tutaj, gdy na GitHubie zostanie opublikowane pierwsze wydanie.",
	},
	blog: {
		meta: {
			title: "Blog",
			description:
				"Ogłoszenia wydań i notatki techniczne od zespołu tworzącego Entro Auth, framework uwierzytelniania open source dla TypeScriptu.",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Blog Entro Auth",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "Wydania i notatki techniczne.",
		lead: "Zobacz, jak budujemy Entro Auth, framework uwierzytelniania dla TypeScriptu, który działa w twojej aplikacji.",
		rss: "Subskrybuj kanał RSS",
		github: "Zobacz na GitHubie",
		postsTitle: "Wpisy",
		published: publishedCount,
		earlierTitle: "Wcześniejsze wpisy",
		rssShort: "Kanał RSS",
		latest: "Najnowszy",
		number: "Nr {number}",
		readPost: "Przeczytaj wpis",
		noPosts: {
			number: "Nr",
			date: "Data",
			title: "Tytuł",
			heading: "Na razie brak wpisów",
			body: "Nic tu jeszcze nie opublikowano. Informacje o wydaniach każdej wersji znajdziesz na liście zmian, a kanał RSS dostarczy pierwszy wpis.",
			changelog: "Przeczytaj listę zmian",
		},
		allPosts: "← Wszystkie wpisy",
		onThisPage: "Na tej stronie",
		morePosts: "Więcej wpisów",
		older: "Starszy wpis",
		newer: "Nowszy wpis",
		englishOnly: "Wpisy są publikowane po angielsku.",
	},
	products: {
		tabs: "Produkty",
		framework: {
			meta: {
				title: "Framework",
				description:
					"Entro Auth, niezależna od frameworka biblioteka uwierzytelniania dla TypeScriptu. Darmowa i open source na licencji MIT.",
			},
			tab: "Framework",
			eyebrow: "Open source · MIT",
			title: "Framework: darmowy i open source.",
			lead: "Wzmocnione uwierzytelnianie dla TypeScriptu z podpisami postkwantowymi, EU eID i uwierzytelnianiem agentów. Działa na Node.js 24.7+, Bun, Deno i Cloudflare Workers, na licencji MIT.",
			readDocs: "Przeczytaj dokumentację",
			github: "Zobacz na GitHubie",
			community: "Społeczność",
			free: "Za darmo",
			included: [
				"Bez limitu użytkowników",
				"Wszystkie funkcje uwierzytelniania",
				"Wszystkie oficjalne wtyczki",
				"Self-hosted",
				"Licencja MIT",
			],
			includedTitle: "Co zawiera",
			allPlugins: "Wszystkie wtyczki",
			groups: {
				signIn: {
					title: "Logowanie i UI",
					items: {
						passkeys: "Klucze dostępu i WebAuthn",
						twoFactor: "2FA na każdej ścieżce",
						passwords: "Hasła, magic linki i OTP",
						social: "36 dostawców społecznościowych",
						eid: "EU eID z OpsisID",
						iris: "Bloki i handlery Iris UI",
					},
				},
				identity: {
					title: "Tożsamość, SSO i agenci",
					items: {
						organizations: "Organizacje, zespoły i RBAC",
						sso: "Firmowe SSO przez SAML i OIDC",
						oauthProvider: "Dostawca OAuth 2.1 i OIDC",
						ciba: "CIBA i Client ID Metadata",
						agentAuth: "Agent Auth Protocol",
						mcp: "Autoryzacja serwerów MCP",
					},
				},
				hardened: {
					title: "Wzmocnione i gotowe na edge",
					items: {
						pq: "Postkwantowe JWT z ML-DSA-65",
						security: "Szyfrowane tokeny i ochrona CSRF",
						cookieCache: "Cache cookie z pochodnymi claimami",
						drizzle: "Drizzle v1 i CapyDB z RLS",
						workers: "Obsługa Cloudflare Workers",
						outbox: "Outbox, webhooki i i18n",
					},
				},
			},
			infraEyebrow: "Infrastructure",
			infraTitle: "Hostowany panel jako nadbudowa, w wersji zapoznawczej.",
			infraLead:
				"Entro Auth Infrastructure dodaje panel, logi audytu, kontrole logowania Sentinel oraz wysyłkę e-maili do aplikacji, która sama uruchamia Entro Auth. Jest w wersji zapoznawczej i dostępny tylko na zaproszenie.",
			readInfra: "Przeczytaj o Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Entro Auth Infrastructure: hostowany panel, logi audytu, kontrole logowania Sentinel oraz wysyłka e-maili dla aplikacji, które uruchamiają Entro Auth. Wersja zapoznawcza tylko na zaproszenie.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			status: "Wersja zapoznawcza, na zaproszenie",
			title:
				"Panel, bezpieczeństwo i logi audytu dla twojego uwierzytelniania.",
			lead: "Hostowany dodatek dla aplikacji, które uruchamiają framework open source: panel, logi audytu, kontrole logowania Sentinel oraz wysyłka e-maili. Twoja instancja zostaje na twoim serwerze i w twojej bazie danych. Usługa jest w wersji zapoznawczej i dostępna tylko na zaproszenie, a poniższa prezentacja korzysta z przykładowych danych.",
			pricing: "Zobacz plany",
			requestAccess: "Poproś o dostęp",
			preview: "Podgląd",
			sampleData: "przykładowe dane",
			coversTitle: "Co obejmuje",
			capabilities: {
				dashboard: {
					title: "Panel",
					details: [
						"Rejestracje, logowania i nieudane logowania jako zdarzenia konta",
						"Lista, blokowanie, odblokowywanie i usuwanie użytkowników oraz kończenie ich sesji",
					],
				},
				auditLogs: {
					title: "Logi audytu",
					details: [
						"Zdarzenia użytkowników, sesji i organizacji z adresem, user agentem i krajem",
						"Odczyt z twojego serwera przez getAuditLogs",
					],
				},
				security: {
					title: "Sentinel",
					details: [
						"Sprawdza rejestracje i logowania pod kątem adresów jednorazowych, credential stuffingu, niemożliwych podróży i botów",
						"Każda kontrola jest wyłączona, tylko logowana albo blokująca, osobno dla każdej połączonej aplikacji",
					],
				},
				enterprise: {
					title: "Business",
					details: [
						"W wersji zapoznawczej: single sign-on dla każdej organizacji klienta, SCIM i eksport logu audytu",
					],
				},
			},
			howTitle: "Jak to działa",
			steps: [
				{
					label: "Uruchom Entro Auth w swojej aplikacji",
					text: "Self-hosted, na twoim serwerze i w twojej bazie danych.",
				},
				{
					label: "Dodaj wtyczki",
					text: "Zainstaluj @entro-auth/infra, ustaw klucz połączonej aplikacji i dodaj dash() oraz sentinel().",
				},
				{
					label: "Obserwuj i działaj z panelu",
					text: "Zdarzenia kont, decyzje Sentinela oraz blokowanie i usuwanie użytkowników i kończenie sesji.",
				},
			],
			plansTitle: "Plany",
			comparePlans: "Porównaj plany",
		},
	},
	legal: {
		title: "Informacje prawne",
		englishOnly:
			"Nasze dokumenty prawne są publikowane w języku angielskim. Sprawdzone tłumaczenie pojawi się później; do tego czasu obowiązuje tekst angielski.",
		draft:
			"Wersja robocza do weryfikacji prawnej. Te dokumenty nie zostały sprawdzone przez prawnika i mogą się zmienić. Hostowana usługa jest w wersji zapoznawczej dostępnej tylko na zaproszenie.",
	},
};
