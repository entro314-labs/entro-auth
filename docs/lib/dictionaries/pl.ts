import type { CompareSection, Plan } from "@/lib/plans";
import type { Dictionary } from "./en";
import type { PluralForms } from "./format";

const plans: readonly Plan[] = [
	{
		name: "Starter",
		price: "$0",
		priceUnit: "/ miesiąc",
		tagline: "Do testów i projektów pobocznych.",
		features: [
			"1 miejsce w panelu",
			["10 000 logów audytu / miesiąc", "przechowywanie przez 1 dzień"],
			"1000 detekcji zagrożeń / miesiąc",
			"Wsparcie społeczności",
		],
	},
	{
		name: "Pro",
		price: "$20",
		priceUnit: "/ miesiąc",
		tagline: "Dla zespołów, których produkcja stoi na uwierzytelnianiu.",
		features: [
			"Bez limitu miejsc",
			["20 000 logów audytu / miesiąc", "potem $0.0001 za zdarzenie"],
			["10 000 detekcji zagrożeń / miesiąc", "potem $0.001 za zdarzenie"],
			["Samoobsługowe SSO", "1 połączenie, potem $50/miesiąc za połączenie"],
			[
				"Synchronizacja katalogów",
				"1 połączenie, potem $50/miesiąc za połączenie",
			],
			["Transakcyjne e-maile i SMS-y", "$0.001 za e-mail, $0.09 za SMS"],
			"Szablony e-maili i ochrona przed nadużyciami",
			"Wsparcie e-mailowe",
		],
	},
	{
		name: "Enterprise",
		price: "Wycena indywidualna",
		priceUnit: null,
		tagline:
			"Dla organizacji z nietypowymi wymaganiami bezpieczeństwa lub skali.",
		features: [
			["Log audytu", "Indywidualnie"],
			["Wykrywanie zagrożeń", "Indywidualnie"],
			["Przechowywanie logów audytu", "Indywidualnie"],
			["Transakcyjne e-maile i SMS-y", "Indywidualnie"],
			"Ochrona przed nadużyciami",
			"Samoobsługowe SSO",
			"Synchronizacja katalogów",
			"Przekazywanie logów (log drain)",
			"Własna domena panelu",
			"Wsparcie e-mailowe",
			"Wsparcie na Slacku",
			"Pomoc we wdrożeniu",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Wykorzystanie",
		rows: [
			{ label: "Miejsca w panelu", values: ["1", "Bez limitu", "Bez limitu"] },
			{
				label: "Log audytu",
				values: [
					"10 000 / miesiąc",
					["20 000 / miesiąc", "potem $0.0001 / zdarzenie"],
					"Indywidualnie",
				],
			},
			{
				label: "Przechowywanie logów audytu",
				values: ["1 dzień", "7 dni", "Indywidualnie"],
			},
			{
				label: "Wykrywanie zagrożeń",
				values: [
					"1000 / miesiąc",
					["10 000 / miesiąc", "potem $0.001 / zdarzenie"],
					"Indywidualnie",
				],
			},
			{
				label: "Transakcyjne e-maile",
				tip: "Płatne tylko przy korzystaniu z wbudowanego dostawcy e-maili. Bezpłatne, jeśli używasz własnego serwera SMTP lub dostawcy.",
				values: [false, "$0.001 / e-mail", "Indywidualnie"],
			},
			{
				label: "Transakcyjne SMS-y",
				tip: "Płatne tylko przy korzystaniu z wbudowanego dostawcy SMS. Bezpłatne, jeśli używasz własnego dostawcy.",
				values: [false, "$0.09 / SMS", "Indywidualnie"],
			},
			{
				label: "Samoobsługowe SSO",
				values: [
					false,
					["1 połączenie", "potem $50/miesiąc za połączenie"],
					"Indywidualnie",
				],
			},
			{
				label: "Synchronizacja katalogów",
				values: [
					false,
					["1 połączenie", "potem $50/miesiąc za połączenie"],
					"Indywidualnie",
				],
			},
		],
	},
	{
		title: "Funkcje",
		rows: [
			{ label: "Zarządzanie użytkownikami", values: [true, true, true] },
			{ label: "Log audytu", values: [true, true, true] },
			{ label: "Wykrywanie zagrożeń", values: [true, true, true] },
			{ label: "Ochrona przed nadużyciami", values: [false, true, true] },
			{ label: "Transakcyjne e-maile i SMS-y", values: [false, true, true] },
			{ label: "Szablony e-maili", values: [false, true, true] },
			{ label: "Samoobsługowe SSO", values: [false, true, true] },
			{ label: "Synchronizacja katalogów", values: [false, true, true] },
			{
				label: "Własna domena panelu",
				values: [false, { addon: "$25 / miesiąc" }, true],
			},
			{
				label: "Przekazywanie logów (log drain)",
				values: [false, { addon: "$25 / miesiąc" }, true],
			},
		],
	},
	{
		title: "Wsparcie",
		rows: [
			{ label: "Społeczność", values: [true, true, true] },
			{ label: "E-mail", values: [false, true, true] },
			{ label: "Slack", values: [false, false, true] },
			{ label: "Pomoc we wdrożeniu", values: [false, false, true] },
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
		getStarted: "Zacznij",
		themeLabel: "Zmień motyw kolorystyczny",
	},
	footer: {
		tagline:
			"Uwierzytelnianie dla TypeScriptu, które działa w twojej aplikacji i trzyma dane w twojej bazie.",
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
		askAi: "Zapytaj AI",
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
		title: "Uwierzytelnianie, które żyje w twojej aplikacji.",
		lead: "Logowanie, sesje, organizacje, EU eID i dostęp dla agentów w twojej aplikacji TypeScript, na twojej bazie danych. Bezpieczne bez żadnych zmian: tokeny OAuth szyfrowane w spoczynku, sesje unieważniane po resecie hasła i domyślnie postkwantowe tokeny JWT z ML-DSA-65.",
		getStarted: "Zacznij",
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
		defaultsTitle: "Bezpieczne bez żadnych zmian",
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
			eyebrow: "● Architektura · TypeScript od początku do końca",
			title: "Konfiguracja w jednym pliku. Całość w twoim repozytorium.",
			lead: "Jeden plik określa adapter bazy danych, strategię sesji i wtyczki. CLI generuje dokładnie te tabele, których potrzebują twoje wtyczki, a klient sam wnioskuje typy każdej trasy, payloadu i claimu, bez generowania kodu.",
			tables: "Tabele generujesz poleceniem",
			blocks: "Bloki UI kopiujesz do repozytorium z pakietu",
			isolated:
				"Każda wtyczka jest odizolowana: dodajesz funkcje bez przepisywania tras",
			installGuide: "Przewodnik instalacji",
			irisBlocks: "Bloki Iris UI",
			examples: "Przykłady kodu",
			captions: {
				auth: "Instancja serwera: adapter Drizzle, cache sesji w pliku cookie z JWT, klucze dostępu, uniwersalne 2FA, organizacje, JWKS z ML-DSA-65 i uwierzytelnianie agentów AI.",
				proxy:
					"Middleware i proxy brzegowe weryfikują pochodne claimy organizacji z podpisanego pliku cookie bez ani jednego zapytania do bazy.",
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
					"Większość bibliotek auth dokleja 2FA do formularzy z hasłem, a OAuth czy magic linki zostawia szeroko otwarte. Entro Auth traktuje drugi składnik jako bramkę sesji w każdym punkcie wejścia i pozwala użytkownikom całkiem zrezygnować z haseł.",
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
					"Zamień swoją aplikację w pełnego dostawcę OAuth 2.1 i OpenID Connect, publikuj w JWKS klucze ML-DSA (RFC 9964) obok EdDSA, żeby usługi przechodziły na nie po kolei, i niezawodnie dostarczaj zdarzenia sesji.",
				cards: {
					oauth: {
						title: "Własny dostawca OAuth 2.1",
						description:
							"Pushed authorization requests, zgoda użytkownika, wymiana kodu i tokeny dostępu powiązane z kluczem DPoP klienta.",
					},
					pq: {
						title: "Postkwantowy JWKS",
						description:
							"Publikuj klucz podpisujący ML-DSA-65 obok EdDSA pod /api/auth/jwks, żeby weryfikatory wewnętrzne i partnerskie przeszły na niego bez przestojów.",
					},
					webhooks: {
						title: "Zdarzenia konta i outbox",
						description:
							"Kolejkuj Standard Webhooks w transakcyjnym outboxie i ponawiaj nieudane dostawy z oryginalnym webhook-id.",
					},
				},
			},
			protection: {
				name: "Ochrona przed nadużyciami",
				navLabel: "Nadużycia",
				title: "Odrzucaj ruch botów, reaguj na nieuczciwych użytkowników.",
				intro:
					"Chroń publiczne endpointy uwierzytelniania, zanim cokolwiek trafi do bazy, daj operatorom natychmiastowe blokady i ograniczoną w czasie impersonację, a w miarę wzrostu ruchu dokładaj kontrole behawioralne.",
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
						title: "Sentinel · w trakcie prac",
						description:
							"Wykrywanie credential stuffingu, niemożliwych podróży i nadużyć okresów próbnych w Entro Auth Infrastructure. Podgląd na przykładowych danych.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "UI na żywo",
			eyebrow: "● Na żywo · Prawdziwe komponenty",
			title: "Twoje komponenty, działające na żywo.",
			hint: "Interaktywne komponenty · wypróbuj dowolny e-mail z kodem",
			alsoInBox: "W zestawie także:",
			andMore: "i ponad 25 innych.",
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
				"Framework Entro Auth jest darmowy i open source. Entro Auth Infrastructure, hostowany panel z logami audytu i wykrywaniem zagrożeń, jest w trakcie prac; oto jego planowany cennik.",
		},
		eyebrow: "Cennik",
		title: "Framework jest darmowy. Panel jest w planach.",
		lead: "Entro Auth jest darmowy i open source. Poniższe plany dotyczą Entro Auth Infrastructure, hostowanego panelu z logami audytu, wykrywaniem zagrożeń i nie tylko, dla twojego self-hosted Entro Auth. Jest w trakcie prac: ceny są planowane i nie możesz się jeszcze zarejestrować.",
		frameworkTitle: "Framework",
		free: "darmowy i open source",
		framework: [
			"Licencja MIT",
			"Bez limitu użytkowników",
			"Wszystkie funkcje uwierzytelniania i wtyczki",
			"Działa na twoim serwerze i twojej bazie danych",
		],
		getStarted: "Zacznij",
		readFramework: "Przeczytaj o frameworku",
		plansTitle: "Plany Infrastructure",
		inDevelopment: "W trakcie prac",
		forProduction: "Na produkcję",
		contactSales: "Kontakt ze sprzedażą",
		auditLogQuestion: "Czym jest log audytu?",
		auditLogAnswer:
			"Każda operacja uwierzytelniania, którą śledzi panel, np. logowanie, reset hasła czy sprawdzenie OTP. Każda operacja to jeden log.",
		compareTitle: "Porównaj plany",
		previewTitle: "Co pokaże panel",
		aboutInfrastructure: "O Infrastructure",
		previewLead:
			"Podgląd planowanego panelu, zbudowany z tych samych komponentów, których będzie używał. Wszystkie nazwy i liczby to przykładowe dane.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Nietypowe wymagania bezpieczeństwa lub skali?",
		plans,
		compare: {
			sections: compareSections,
			caption: "Porównanie planów Infrastructure (w przygotowaniu)",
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
				"Entro Auth dla firm: SSO, SAML, logi audytu i dedykowane wsparcie. Napisz do nas o swoich wymaganiach.",
		},
		eyebrow: "Enterprise",
		title: "Własne uwierzytelnianie w każdej skali.",
		lead: "Trzymaj użytkowników na własnej infrastrukturze, z uwierzytelnianiem klasy enterprise, SSO, RBAC i dedykowanym wsparciem.",
		viewPricing: "Zobacz cennik",
		planTitle: "Plan Enterprise",
		inDevelopment: "W trakcie prac",
		planLead:
			"Enterprise to plan Entro Auth Infrastructure, hostowanego panelu, nad którym trwają prace. Oto, co ma obejmować.",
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
			genericFailure: "Coś poszło nie tak. Spróbuj ponownie.",
			send: "Wyślij wiadomość",
			consentBefore: "Wysyłając ten formularz, akceptujesz nasz",
			terms: "regulamin",
			and: "i",
			privacy: "politykę prywatności",
			consentAfter: ".",
			sentTitle: "Wiadomość wysłana",
			sentBody: "Dziękujemy za kontakt. Wkrótce się odezwiemy.",
		},
	},
	community: {
		meta: {
			title: "Społeczność",
			description:
				"Społeczność Entro Auth: kontrybutorzy, statystyki projektu oraz wtyczki i adaptery tworzone przez społeczność.",
		},
		eyebrow: "Społeczność",
		title: "Dołącz do społeczności i twórz razem z nami.",
		lead: "Poznaj programistów, którzy budują z Entro Auth. Zgłaszaj problemy, proponuj zmiany i dziel się wtyczkami oraz adapterami, które piszesz.",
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
			description: "Najnowsze zmiany, poprawki i aktualizacje Entro Auth",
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
				"Najnowsze aktualizacje, artykuły i spostrzeżenia na temat Entro Auth",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Blog Entro Auth",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "Nowości, wydania i spostrzeżenia.",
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
			infraTitle: "Hostowany panel jako nadbudowa, w trakcie prac.",
			infraLead:
				"Entro Auth Infrastructure doda panel, logi audytu i wykrywanie zagrożeń do twojego self-hosted Entro Auth. Zobacz, co planujemy, i podgląd na przykładowych danych.",
			readInfra: "Przeczytaj o Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Entro Auth Infrastructure, hostowany panel z logami audytu i wykrywaniem zagrożeń dla twojego uwierzytelniania. W trakcie prac.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			inDevelopment: "W trakcie prac",
			title:
				"Panel, bezpieczeństwo i logi audytu dla twojego uwierzytelniania.",
			lead: "Zarządzana infrastruktura na bazie frameworka open source: panel, logi audytu, wykrywanie zagrożeń i nie tylko, bez budowania tego samodzielnie. Prace wciąż trwają, więc nic z tego nie jest jeszcze dostępne, a poniższy podgląd korzysta z przykładowych danych.",
			pricing: "Zobacz planowany cennik",
			contactSales: "Kontakt ze sprzedażą",
			preview: "Podgląd",
			sampleData: "przykładowe dane",
			coversTitle: "Co obejmuje",
			capabilities: {
				dashboard: {
					title: "Panel",
					details: [
						"Zarządzanie użytkownikami i sesjami",
						"Przegląd organizacji",
						"Analityka w czasie rzeczywistym",
						"Miejsca w zespole i RBAC",
					],
				},
				auditLogs: {
					title: "Logi audytu",
					details: [
						"Automatyczne rejestrowanie zdarzeń",
						"Przeglądarka logów z filtrami",
						"Konfigurowalny okres przechowywania",
						"Przekazywanie logów do SIEM",
					],
				},
				security: {
					title: "Wykrywanie zagrożeń",
					details: [
						"Wykrywanie botów i nadużyć",
						"Ocena reputacji adresów IP",
						"Walidacja adresów e-mail",
						"Analiza behawioralna",
					],
				},
				enterprise: {
					title: "Enterprise",
					details: [
						"Samoobsługowe SSO",
						"Provisioning SCIM",
						"Synchronizacja katalogów",
						"Dostęp oparty na rolach",
					],
				},
			},
			howTitle: "Jak to będzie działać",
			planned: "planowane",
			steps: [
				{
					label: "Zainstaluj framework",
					text: "Self-hosted, działa na twojej bazie danych.",
				},
				{
					label: "Połącz z panelem",
					text: "Jedna zmiana w konfiguracji podłącza twoją instancję.",
				},
				{
					label: "Monitoruj i zarządzaj",
					text: "Logi, alerty, użytkownicy i dostęp zespołu.",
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
	},
};
