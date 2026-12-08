import type { CompareSection, Plan } from "@/lib/plans";
import type { Dictionary } from "./en";
import type { PluralForms } from "./format";

const plans: readonly Plan[] = [
	{
		name: "Starter",
		price: "$0",
		priceUnit: "/ μήνα",
		tagline: "Για δοκιμές και προσωπικά projects.",
		features: [
			"1 θέση στο dashboard",
			["10.000 audit logs / μήνα", "Διατήρηση 1 ημέρας"],
			"1.000 ανιχνεύσεις απειλών / μήνα",
			"Υποστήριξη από την κοινότητα",
		],
	},
	{
		name: "Pro",
		price: "$20",
		priceUnit: "/ μήνα",
		tagline:
			"Για ομάδες σε παραγωγή, όπου ο έλεγχος ταυτότητας είναι κρίσιμος.",
		features: [
			"Απεριόριστες θέσεις",
			["20.000 audit logs / μήνα", "έπειτα $0.0001 ανά συμβάν"],
			["10.000 ανιχνεύσεις απειλών / μήνα", "έπειτα $0.001 ανά συμβάν"],
			["SSO με αυτοεξυπηρέτηση", "1 σύνδεση, έπειτα $50/μήνα ανά σύνδεση"],
			["Συγχρονισμός καταλόγων", "1 σύνδεση, έπειτα $50/μήνα ανά σύνδεση"],
			["Email και SMS συναλλαγών", "$0.001 ανά email, $0.09 ανά SMS"],
			"Πρότυπα email και προστασία από κατάχρηση",
			"Υποστήριξη μέσω email",
		],
	},
	{
		name: "Enterprise",
		price: "Κατά συμφωνία",
		priceUnit: null,
		tagline: "Για οργανισμούς με ιδιαίτερες ανάγκες ασφάλειας ή όγκου.",
		features: [
			["Audit log", "Κατά συμφωνία"],
			["Ανίχνευση απειλών", "Κατά συμφωνία"],
			["Διατήρηση audit log", "Κατά συμφωνία"],
			["Email και SMS συναλλαγών", "Κατά συμφωνία"],
			"Προστασία από κατάχρηση",
			"SSO με αυτοεξυπηρέτηση",
			"Συγχρονισμός καταλόγων",
			"Log drain",
			"Δικό σας domain για το dashboard",
			"Υποστήριξη μέσω email",
			"Υποστήριξη μέσω Slack",
			"Βοήθεια στην υλοποίηση",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Χρήση",
		rows: [
			{
				label: "Θέσεις στο dashboard",
				values: ["1", "Απεριόριστες", "Απεριόριστες"],
			},
			{
				label: "Audit log",
				values: [
					"10.000 / μήνα",
					["20.000 / μήνα", "έπειτα $0.0001 / συμβάν"],
					"Κατά συμφωνία",
				],
			},
			{
				label: "Διατήρηση audit log",
				values: ["1 ημέρα", "7 ημέρες", "Κατά συμφωνία"],
			},
			{
				label: "Ανίχνευση απειλών",
				values: [
					"1.000 / μήνα",
					["10.000 / μήνα", "έπειτα $0.001 / συμβάν"],
					"Κατά συμφωνία",
				],
			},
			{
				label: "Email συναλλαγών",
				tip: "Χρεώνεται μόνο όταν χρησιμοποιείτε τον ενσωματωμένο πάροχο email. Δωρεάν αν χρησιμοποιείτε δικό σας SMTP ή πάροχο.",
				values: [false, "$0.001 / email", "Κατά συμφωνία"],
			},
			{
				label: "SMS συναλλαγών",
				tip: "Χρεώνεται μόνο όταν χρησιμοποιείτε τον ενσωματωμένο πάροχο SMS. Δωρεάν αν χρησιμοποιείτε δικό σας πάροχο.",
				values: [false, "$0.09 / SMS", "Κατά συμφωνία"],
			},
			{
				label: "SSO με αυτοεξυπηρέτηση",
				values: [
					false,
					["1 σύνδεση", "έπειτα $50/μήνα ανά σύνδεση"],
					"Κατά συμφωνία",
				],
			},
			{
				label: "Συγχρονισμός καταλόγων",
				values: [
					false,
					["1 σύνδεση", "έπειτα $50/μήνα ανά σύνδεση"],
					"Κατά συμφωνία",
				],
			},
		],
	},
	{
		title: "Λειτουργίες",
		rows: [
			{ label: "Διαχείριση χρηστών", values: [true, true, true] },
			{ label: "Audit log", values: [true, true, true] },
			{ label: "Ανίχνευση απειλών", values: [true, true, true] },
			{ label: "Προστασία από κατάχρηση", values: [false, true, true] },
			{ label: "Email και SMS συναλλαγών", values: [false, true, true] },
			{ label: "Πρότυπα email", values: [false, true, true] },
			{ label: "SSO με αυτοεξυπηρέτηση", values: [false, true, true] },
			{ label: "Συγχρονισμός καταλόγων", values: [false, true, true] },
			{
				label: "Δικό σας domain για το dashboard",
				values: [false, { addon: "$25 / μήνα" }, true],
			},
			{ label: "Log drain", values: [false, { addon: "$25 / μήνα" }, true] },
		],
	},
	{
		title: "Υποστήριξη",
		rows: [
			{ label: "Κοινότητα", values: [true, true, true] },
			{ label: "Email", values: [false, true, true] },
			{ label: "Slack", values: [false, false, true] },
			{ label: "Βοήθεια στην υλοποίηση", values: [false, false, true] },
		],
	},
];

const postCount: PluralForms = { one: "{count} άρθρο", other: "{count} άρθρα" };
const publishedCount: PluralForms = {
	one: "{count} δημοσιευμένο",
	other: "{count} δημοσιευμένα",
};

/** The site's Greek words; see `en.ts` for the conventions. */
export const el: Dictionary = {
	meta: {
		description:
			"Έλεγχος ταυτότητας για TypeScript: θωρακισμένες προεπιλογές, μετα-κβαντικές υπογραφές, EU eID και έλεγχος ταυτότητας για AI agents, μέσα στην εφαρμογή σας και στη βάση δεδομένων σας.",
	},
	language: {
		label: "Γλώσσα",
		choose: "Επιλέξτε γλώσσα",
	},
	header: {
		nav: {
			docs: "Τεκμηρίωση",
			plugins: "Plugins",
			changelog: "Αλλαγές",
			community: "Κοινότητα",
		},
		github: "GitHub",
		getStarted: "Ξεκινήστε",
		themeLabel: "Αλλαγή χρωματικού θέματος",
	},
	footer: {
		tagline:
			"Έλεγχος ταυτότητας για TypeScript που τρέχει μέσα στην εφαρμογή σας και κρατά τα δεδομένα του στη βάση δεδομένων σας.",
		columns: {
			product: "Προϊόν",
			resources: "Πόροι",
			company: "Εταιρεία",
		},
		links: {
			framework: "Framework",
			introduction: "Εισαγωγή",
			installation: "Εγκατάσταση",
			plugins: "Plugins",
			changelog: "Ιστορικό αλλαγών",
			community: "Κοινότητα",
			aiResources: "Πόροι AI",
			pricing: "Τιμολόγηση",
			enterprise: "Για επιχειρήσεις",
		},
		legal: {
			terms: "Όροι",
			privacy: "Απόρρητο",
			dpa: "DPA",
		},
		labels: {
			navigation: "Υποσέλιδο",
			legal: "Νομικά",
			social: "Κοινωνικά δίκτυα",
		},
	},
	search: {
		trigger: "Αναζήτηση",
		dialog: "Αναζήτηση στην τεκμηρίωση",
		placeholder: "Αναζήτηση στην τεκμηρίωση",
		results: "Αποτελέσματα αναζήτησης",
		startHere: "Ξεκινήστε εδώ",
		pages: "Σελίδες",
		sections: "Ενότητες",
		content: "Περιεχόμενο",
		group: "Αποτελέσματα",
		searching: "Γίνεται αναζήτηση",
		noMatches: "Δεν βρέθηκαν αποτελέσματα",
		loading: "Φόρτωση του ευρετηρίου.",
		tryAnother: "Δοκιμάστε άλλη λέξη ή περιηγηθείτε στο πλαϊνό μενού.",
		clear: "Καθαρισμός αναζήτησης",
		close: "Κλείσιμο αναζήτησης",
	},
	docs: {
		navigation: "Τεκμηρίωση",
		menu: "Μενού τεκμηρίωσης",
		closeMenu: "Κλείσιμο μενού",
		getStarted: "Πρώτα βήματα",
		collapse: "Σύμπτυξη",
		expand: "Ανάπτυξη",
		onThisPage: "Σε αυτή τη σελίδα",
		copyPage: "Αντιγραφή σελίδας",
		copied: "Αντιγράφηκε",
		copyFailed: "Η αντιγραφή απέτυχε",
		openIn: "Άνοιγμα σε",
		copyMarkdownLink: "Αντιγραφή συνδέσμου Markdown",
		askAbout: "Διάβασε το {url}, θέλω να κάνω ερωτήσεις σχετικά με αυτό.",
		edit: "Επεξεργασία της σελίδας στο GitHub",
		updated: "Ενημερώθηκε {date}",
		pagination: "Προηγούμενη και επόμενη σελίδα",
		previous: "Προηγούμενη",
		next: "Επόμενη",
		askAi: "Ρωτήστε το AI",
		fallback: {
			title: "Αυτή η σελίδα δεν έχει μεταφραστεί ακόμη",
			body: "Διαβάζετε την αγγλική έκδοση.",
			link: "Άνοιγμα της αγγλικής σελίδας",
		},
	},
	notFound: {
		eyebrow: "Σφάλμα 404",
		heading: "Αυτή η σελίδα δεν υπάρχει.",
		body: "Η διεύθυνση μπορεί να είναι λάθος ή η σελίδα να έχει μετακινηθεί. Ξεκινήστε από την τεκμηρίωση και κάντε αναζήτηση από εκεί ή επιστρέψτε στην αρχική σελίδα.",
		docs: "Μετάβαση στην τεκμηρίωση",
		home: "Μετάβαση στην αρχική σελίδα",
		log: "αρχείο αιτημάτων",
		badge: "Δεν βρέθηκε",
		missing: "καμία σελίδα σε αυτή τη διεύθυνση",
	},
	home: {
		eyebrow: "Ανοιχτός κώδικας · TypeScript · MIT",
		title: "Έλεγχος ταυτότητας που ζει στην εφαρμογή σας.",
		lead: "Σύνδεση, συνεδρίες, οργανισμοί, EU eID και πρόσβαση για agents στην εφαρμογή σας TypeScript, στη δική σας βάση δεδομένων. Ασφαλές χωρίς να αλλάξετε τίποτα: τα OAuth tokens αποθηκεύονται κρυπτογραφημένα, οι συνεδρίες ανακαλούνται με την επαναφορά κωδικού πρόσβασης και τα JWT είναι εξ ορισμού μετα-κβαντικά, με ML-DSA-65.",
		getStarted: "Ξεκινήστε",
		seeCode: "Δείτε τον κώδικα",
		stack: {
			runtimes: {
				label: "Runtimes",
				value: "Node.js 24.7+ · Bun · Deno · Workers",
			},
			adapters: {
				label: "Adapters",
				value: "Postgres · SQLite · MySQL · Drizzle · CapyDB",
			},
			ui: {
				label: "UI & i18n",
				value: "Blocks του Iris UI στο repo σας · 23 γλώσσες",
			},
		},
		defaultsTitle: "Ασφαλές χωρίς να αλλάξετε τίποτα",
		securityReference: "Οδηγός ασφάλειας",
		defaults: {
			pqJwt: {
				title: "Μετα-κβαντικά JWT",
				description:
					"Το jwt() δημιουργεί κλειδιά ML-DSA-65 (RFC 9964) όπου τα υποστηρίζει το Web Crypto, το oauthProvider() δέχεται κλειδιά ML-DSA από clients και τα κλειδιά πρόσβασης (passkeys) προτείνουν πρώτα το ML-DSA-44.",
			},
			hardened: {
				title: "Θωρακισμένες προεπιλογές",
				description:
					"Τα tokens των παρόχων αποθηκεύονται κρυπτογραφημένα με το μυστικό σας, η επαναφορά κωδικού πρόσβασης τερματίζει τις συνεδρίες και τις εξουσιοδοτήσεις OAuth, και οι ευαίσθητες ενέργειες απαιτούν πρόσφατη συνεδρία.",
			},
			twoFactor: {
				title: "Δεύτερος παράγοντας παντού",
				description:
					"Κωδικοί πρόσβασης, magic links, κωδικοί που αποστέλλονται, πάροχοι κοινωνικών δικτύων, SSO και One Tap σταματούν όλα στο δεύτερο βήμα, με εφαρμογή επαλήθευσης, κωδικούς ή κλειδί πρόσβασης.",
			},
			euId: {
				title: "Επαληθευμένη ταυτότητα ΕΕ",
				description:
					"Σύνδεση με εθνικό eID και επαλήθευση συνδεδεμένων χρηστών για ελέγχους AML ή ηλικίας μέσω του OpsisID, με PKCE και pushed requests.",
			},
		},
		code: {
			eyebrow: "● Αρχιτεκτονική · TypeScript από άκρη σε άκρη",
			title: "Ρυθμίζεται σε ένα αρχείο. Ζει στο δικό σας repo.",
			lead: "Ένα αρχείο δηλώνει τον adapter της βάσης δεδομένων, τη στρατηγική συνεδριών και τα plugins. Το CLI δημιουργεί ακριβώς τους πίνακες που χρειάζονται τα plugins σας και ο client συνάγει τους τύπους κάθε διαδρομής, payload και claim χωρίς παραγωγή κώδικα.",
			tables: "Πίνακες που δημιουργούνται με",
			blocks: "Blocks UI που αντιγράφονται στο repo σας με",
			isolated:
				"Κάθε plugin είναι απομονωμένο: προσθέστε δυνατότητες χωρίς να ξαναγράψετε διαδρομές",
			installGuide: "Οδηγός εγκατάστασης",
			irisBlocks: "Blocks του Iris UI",
			examples: "Παραδείγματα κώδικα",
			captions: {
				auth: "Instance διακομιστή: Drizzle adapter, cookie cache με JWT, passkeys, 2FA παντού, οργανισμοί, JWKS με ML-DSA-65 και έλεγχος ταυτότητας για AI agents.",
				proxy:
					"Τα middleware και τα edge proxies επαληθεύουν παραγόμενα claims οργανισμού από το υπογεγραμμένο cookie, χωρίς κανένα ερώτημα στη βάση δεδομένων.",
				signIn:
					"Οι typed handlers του Iris UI συνδέουν τα blocks σύνδεσης, λογαριασμού και οργανισμού, που αντιγράφετε στο repo σας, απευθείας με τον client του Entro Auth.",
			},
		},
		chapterNav: "Ενότητες σελίδας",
		readDocs: "Διαβάστε την τεκμηρίωση",
		chapters: {
			signIn: {
				name: "Σύνδεση",
				navLabel: "Σύνδεση",
				title: "Πρώτα τα passkeys, και ένας δεύτερος παράγοντας που αντέχει.",
				intro:
					"Οι περισσότερες βιβλιοθήκες ελέγχου ταυτότητας κολλάνε τον δεύτερο παράγοντα στις φόρμες κωδικού πρόσβασης και αφήνουν το OAuth και τα magic links ορθάνοιχτα. Το Entro Auth αντιμετωπίζει τον δεύτερο παράγοντα ως φραγμό της συνεδρίας σε κάθε σημείο εισόδου, και επιτρέπει στους χρήστες να ξεχάσουν εντελώς τους κωδικούς πρόσβασης.",
				cards: {
					passkey: {
						title: "Κλειδιά πρόσβασης (passkeys)",
						description:
							"Εγγραφή και σύνδεση με βιομετρικά ή κλειδί ασφαλείας, χωρίς αποθηκευμένο κωδικό πρόσβασης, με προτίμηση στα κλειδιά ML-DSA-44 όπου τα επαληθεύει το Web Crypto.",
					},
					twoFactor: {
						title: "Δεύτερος παράγοντας, παντού",
						description:
							"Η σύνδεση μέσω κοινωνικών δικτύων, τα magic links και οι κωδικοί μίας χρήσης περνούν εξ ορισμού από το δεύτερο βήμα, όχι μόνο οι συνδέσεις με κωδικό πρόσβασης.",
					},
				},
			},
			sessions: {
				name: "Συνεδρίες & edge",
				navLabel: "Συνεδρίες & edge",
				title: "Συνεδρίες που απαντούν πριν τρέξουν οι διαδρομές σας.",
				intro:
					"Κρατήστε την ανάκληση συνεδριών στη βάση δεδομένων σας χωρίς να πληρώνετε ένα ερώτημα στη βάση σε κάθε αίτημα. Βραχύβια υπογεγραμμένα cookies μεταφέρουν παραγόμενα claims, ώστε τα middleware και τα edge proxies να εξουσιοδοτούν από τη μνήμη.",
				cards: {
					sessions: {
						title: "Συνεδρίες και συσκευές",
						description:
							"Δείτε τις ενεργές συσκευές, ανακαλέστε μεμονωμένες συνεδρίες αμέσως και κρατήστε πολλούς συνδεδεμένους λογαριασμούς στον ίδιο browser.",
					},
					claims: {
						title: "Claims μέσα στο cookie",
						description:
							"Ενσωματώστε παραγόμενα claims, όπως τον ενεργό οργανισμό και τον ρόλο, στο υπογεγραμμένο cookie cache, που επαληθεύεται μόνο με δημόσια κλειδιά.",
					},
				},
			},
			teams: {
				name: "Οργανισμοί",
				navLabel: "Οργανισμοί",
				title: "Multi-tenant ομάδες, με τύπους, στο repo σας.",
				intro:
					"Μοντελοποιήστε workspaces, προσκλήσεις και enterprise SSO χωρίς κλικ σε dashboards. Τα δικαιώματα ζουν σε TypeScript δίπλα στις διαδρομές σας και κάθε tenant μπορεί να φέρει τον δικό του πάροχο ταυτότητας SAML ή OIDC.",
				cards: {
					roles: {
						title: "Οργανισμοί και ρόλοι",
						description:
							"Ορίστε ρόλους και δικαιώματα πόρων σε κώδικα. Κάθε νέο μέλος παίρνει ακριβώς τα δικαιώματα του ρόλου του.",
					},
					sso: {
						title: "Single sign-on ανά οργανισμό",
						description:
							"Αντιστοιχίστε ένα εταιρικό email στον πάροχο SAML 2.0 ή OIDC του οργανισμού του, με την κυριότητα του domain επιβεβαιωμένη μέσω DNS.",
					},
					waitlist: {
						title: "Λίστα αναμονής και προσκλήσεις",
						description:
							"Κρατήστε την εγγραφή κλειστή σε κάθε μέθοδο ελέγχου ταυτότητας, μέχρι μια διεύθυνση να λάβει ρητή πρόσκληση.",
					},
				},
			},
			agents: {
				name: "Agents & MCP",
				navLabel: "Agents & MCP",
				title:
					"Δώστε στους AI agents περιορισμένα δικαιώματα, με έγκριση από άνθρωπο.",
				intro:
					"Οι agents δεν πρέπει να κληρονομούν τα cookies του χρήστη με πλήρη πρόσβαση ούτε μακρόβια root κλειδιά. Εκθέστε επώνυμες δυνατότητες, ζητήστε ανθρώπινη έγκριση μέσω device flow ή CIBA και λειτουργήστε ως διακομιστής OAuth για clients MCP.",
				cards: {
					agent: {
						title: "Δυνατότητες agents",
						description:
							"Ένας agent ζητά μια συγκεκριμένη δυνατότητα, ο χρήστης την εγκρίνει μέσω device authorization ή CIBA, και όσες κλήσεις δεν έχουν εγκριθεί απορρίπτονται.",
					},
					mcp: {
						title: "Διακομιστής εξουσιοδότησης MCP",
						description:
							"Ελέγξτε την ταυτότητα των clients του Model Context Protocol απευθείας στην εφαρμογή σας, με βάση το έγγραφο μεταδεδομένων τους.",
					},
					apiKeys: {
						title: "Κλειδιά API με περιορισμένο εύρος",
						description:
							"Εκδώστε κλειδιά με λεπτομερή δικαιώματα, όρια αιτημάτων και αυτόματη λήξη για εργαλεία CLI και υπηρεσίες παρασκηνίου.",
					},
				},
			},
			provider: {
				name: "OAuth & μετα-κβαντικά κλειδιά",
				navLabel: "OAuth & PQ κλειδιά",
				title:
					"Υπογράψτε tokens για συνεργαζόμενες εφαρμογές, και για μετα-κβαντικούς επαληθευτές.",
				intro:
					"Κάντε την εφαρμογή σας πλήρη πάροχο OAuth 2.1 και OpenID Connect, δημοσιεύστε κλειδιά ML-DSA (RFC 9964) δίπλα στα EdDSA στο JWKS σας, ώστε οι υπηρεσίες να μεταβαίνουν μία προς μία, και παραδώστε αξιόπιστα τα γεγονότα συνεδριών.",
				cards: {
					oauth: {
						title: "Ο δικός σας πάροχος OAuth 2.1",
						description:
							"Pushed authorization requests, συναίνεση χρήστη, ανταλλαγή κωδικού και access tokens δεμένα στο κλειδί DPoP του client.",
					},
					pq: {
						title: "Μετα-κβαντικό JWKS",
						description:
							"Δημοσιεύστε ένα κλειδί υπογραφής ML-DSA-65 δίπλα στο EdDSA στο /api/auth/jwks, ώστε οι εσωτερικοί και οι συνεργαζόμενοι επαληθευτές να μεταβούν χωρίς διακοπή λειτουργίας.",
					},
					webhooks: {
						title: "Γεγονότα λογαριασμού και outbox",
						description:
							"Βάλτε Standard Webhooks σε ουρά σε ένα transactional outbox και επαναλάβετε τις αποτυχημένες παραδόσεις με το αρχικό webhook-id.",
					},
				},
			},
			protection: {
				name: "Προστασία από κατάχρηση",
				navLabel: "Προστασία από κατάχρηση",
				title:
					"Απορρίψτε την αυτοματοποιημένη κίνηση, αντιμετωπίστε τους κακόβουλους.",
				intro:
					"Προστατέψτε τα δημόσια endpoints ελέγχου ταυτότητας πριν γίνει οποιαδήποτε εγγραφή στη βάση δεδομένων, δώστε στους διαχειριστές εργαλεία για άμεσο αποκλεισμό και χρονικά περιορισμένη ανάληψη ταυτότητας χρήστη, και προσθέστε ελέγχους συμπεριφοράς καθώς μεγαλώνει η κίνησή σας.",
				cards: {
					captcha: {
						title: "Captcha ανά διαδρομή",
						description:
							"Επιβάλετε Turnstile, reCAPTCHA, hCaptcha ή CaptchaFox σε επιλεγμένα endpoints. Οι βαθμολογίες κάτω από το όριο απορρίπτονται στην είσοδο.",
					},
					admin: {
						title: "Αποκλεισμοί & ανάληψη ταυτότητας",
						description:
							"Ανακαλέστε κάθε ενεργή συνεδρία όταν αποκλείετε έναν λογαριασμό ή ανοίξτε μια καταγεγραμμένη συνεδρία υποστήριξης μίας ώρας ως ο χρήστης.",
					},
					sentinel: {
						title: "Sentinel · σε ανάπτυξη",
						description:
							"Ανίχνευση credential stuffing, αδύνατων μετακινήσεων (impossible travel) και κατάχρησης δωρεάν δοκιμών για το Entro Auth Infrastructure. Προεπισκόπηση με δείγματα δεδομένων.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "Ζωντανό UI",
			eyebrow: "● Ζωντανή απόδειξη · Πραγματικά components",
			title: "Components που σας ανήκουν, σε ζωντανή λειτουργία.",
			hint: "Διαδραστικά components · δοκιμάστε οποιοδήποτε email με τον κωδικό",
			alsoInBox: "Επίσης περιλαμβάνονται:",
			andMore: "και 25+ ακόμη.",
			browsePlugins: "Δείτε όλα τα plugins",
		},
		start: {
			eyebrow: "Ξεκινήστε",
			title: "Από μια κενή εφαρμογή σε συνδεδεμένους χρήστες.",
			install: "Διαβάστε τον οδηγό εγκατάστασης",
			compare: "Σύγκριση με εναλλακτικές",
			github: "Δείτε στο GitHub",
		},
	},
	pricing: {
		meta: {
			title: "Τιμολόγηση",
			description:
				"Το framework του Entro Auth είναι δωρεάν και ανοιχτού κώδικα. Το Entro Auth Infrastructure, ένα φιλοξενούμενο dashboard με audit logs και ανίχνευση απειλών, βρίσκεται σε ανάπτυξη. Αυτά είναι τα πακέτα που σχεδιάζονται για αυτό.",
		},
		eyebrow: "Τιμολόγηση",
		title: "Το framework είναι δωρεάν. Το dashboard σχεδιάζεται.",
		lead: "Το Entro Auth είναι δωρεάν και ανοιχτού κώδικα. Τα παρακάτω πακέτα αφορούν το Entro Auth Infrastructure, ένα φιλοξενούμενο dashboard με audit logs, ανίχνευση απειλών και άλλα, για το αυτοφιλοξενούμενο Entro Auth σας. Βρίσκεται σε ανάπτυξη: οι τιμές είναι προγραμματισμένες και δεν μπορείτε ακόμη να εγγραφείτε.",
		frameworkTitle: "Framework",
		free: "δωρεάν και ανοιχτού κώδικα",
		framework: [
			"Άδεια MIT",
			"Απεριόριστοι χρήστες",
			"Κάθε λειτουργία ελέγχου ταυτότητας και κάθε plugin",
			"Τρέχει στον διακομιστή σας και στη βάση δεδομένων σας",
		],
		getStarted: "Ξεκινήστε",
		readFramework: "Διαβάστε για το framework",
		plansTitle: "Πακέτα Infrastructure",
		inDevelopment: "Σε ανάπτυξη",
		forProduction: "Για παραγωγή",
		contactSales: "Επικοινωνία με τις πωλήσεις",
		auditLogQuestion: "Τι είναι ένα audit log;",
		auditLogAnswer:
			"Κάθε ενέργεια ελέγχου ταυτότητας που καταγράφει το dashboard, όπως μια σύνδεση, μια επαναφορά κωδικού πρόσβασης ή ένας έλεγχος OTP. Κάθε ενέργεια μετρά ως ένα log.",
		compareTitle: "Σύγκριση πακέτων",
		previewTitle: "Τι θα δείχνει το dashboard",
		aboutInfrastructure: "Σχετικά με το Infrastructure",
		previewLead:
			"Μια προεπισκόπηση του dashboard που σχεδιάζεται, φτιαγμένη από τα ίδια components που θα χρησιμοποιεί. Όλα τα ονόματα και οι αριθμοί της είναι δείγματα δεδομένων.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Ιδιαίτερες ανάγκες ασφάλειας ή όγκου;",
		plans,
		compare: {
			sections: compareSections,
			caption: "Σύγκριση των προγραμματισμένων πακέτων Infrastructure",
			feature: "Λειτουργία",
			included: "Περιλαμβάνεται",
			notIncluded: "Δεν περιλαμβάνεται",
			addon: "Πρόσθετο",
			about: "Σχετικά με: {label}",
			planToCompare: "Πακέτο προς σύγκριση",
			planCaption: "Πακέτο {plan}",
		},
	},
	enterprise: {
		meta: {
			title: "Για επιχειρήσεις",
			description:
				"Το Entro Auth για επιχειρήσεις: SSO, SAML, audit logs και αποκλειστική υποστήριξη. Γράψτε μας για τις απαιτήσεις σας.",
		},
		eyebrow: "Enterprise",
		title: "Ο έλεγχος ταυτότητας σε μεγάλη κλίμακα, στα δικά σας χέρια.",
		lead: "Κρατήστε τους χρήστες σας στη δική σας υποδομή, με έλεγχο ταυτότητας επιπέδου enterprise, SSO, RBAC και αποκλειστική υποστήριξη.",
		viewPricing: "Δείτε την τιμολόγηση",
		planTitle: "Το πακέτο Enterprise",
		inDevelopment: "Σε ανάπτυξη",
		planLead:
			"Το Enterprise είναι πακέτο του Entro Auth Infrastructure, του φιλοξενούμενου dashboard που βρίσκεται σε ανάπτυξη. Αυτά είναι όσα σχεδιάζεται να περιλαμβάνει.",
		contactTitle: "Επικοινωνήστε μαζί μας",
		contactLead:
			"Πείτε μας τι φτιάχνετε και κάποιος από την ομάδα μας θα σας απαντήσει με email.",
		form: {
			fullName: "Ονοματεπώνυμο",
			fullNamePlaceholder: "Το όνομά σας",
			company: "Εταιρεία",
			companyPlaceholder: "Όνομα εταιρείας",
			email: "Εταιρικό email",
			emailPlaceholder: "name@company.com",
			companySize: "Μέγεθος εταιρείας",
			companySizePlaceholder: "Επιλέξτε μέγεθος",
			description: "Σε τι χρειάζεστε βοήθεια;",
			descriptionPlaceholder:
				"Περιγράψτε μας το project και τις απαιτήσεις σας",
			failedTitle: "Το μήνυμά σας δεν στάλθηκε",
			genericFailure: "Κάτι πήγε στραβά. Δοκιμάστε ξανά.",
			send: "Αποστολή μηνύματος",
			consentBefore: "Με την αποστολή της φόρμας αποδέχεστε",
			terms: "τους όρους χρήσης",
			and: "και",
			privacy: "την πολιτική απορρήτου",
			consentAfter: ".",
			sentTitle: "Το μήνυμα στάλθηκε",
			sentBody:
				"Ευχαριστούμε που επικοινωνήσατε μαζί μας. Θα σας απαντήσουμε σύντομα.",
		},
	},
	community: {
		meta: {
			title: "Κοινότητα",
			description:
				"Η κοινότητα του Entro Auth: συνεισφέροντες, στατιστικά του project και plugins και adapters της κοινότητας.",
		},
		eyebrow: "Κοινότητα",
		title: "Γίνετε μέλος της κοινότητας, χτίστε μαζί μας.",
		lead: "Γνωρίστε developers που χτίζουν με το Entro Auth. Αναφέρετε προβλήματα, προτείνετε αλλαγές και μοιραστείτε τα plugins και τους adapters που γράφετε.",
		github: "Δείτε στο GitHub",
		contributing: "Διαβάστε τον οδηγό συνεισφοράς",
		npmDownloads: "Λήψεις από το npm",
		lastWeek: "την τελευταία εβδομάδα",
		weeklyDownloads: "Εβδομαδιαίες λήψεις, τελευταίοι 6 μήνες",
		githubStars: "Αστέρια στο GitHub",
		contributors: "Συνεισφέροντες",
		contributorsNote: "άτομα με commits από το fork του Better Auth και μετά",
		pluginsTitle: "Plugins της κοινότητας",
		writePlugin: "Γράψτε ένα plugin",
		adaptersTitle: "Adapters της κοινότητας",
		writeAdapter: "Γράψτε έναν adapter",
		contributeEyebrow: "Συνεισφορά",
		contributeTitle: "Φτιάξατε ένα plugin ή έναν adapter;",
		contributeLead:
			"Ανοίξτε ένα pull request για να το προσθέσετε σε αυτές τις λίστες.",
		openRepository: "Ανοίξτε το αποθετήριο",
	},
	changelog: {
		meta: {
			title: "Ιστορικό αλλαγών",
			description:
				"Οι τελευταίες αλλαγές, διορθώσεις και ενημερώσεις του Entro Auth",
		},
		eyebrow: "Ιστορικό αλλαγών",
		title: "Όλες οι αλλαγές, οι διορθώσεις και οι ενημερώσεις.",
		lead: "Κάθε έκδοση του Entro Auth, απευθείας από το GitHub.",
		prereleasesMarked: " Οι προεκδόσεις επισημαίνονται.",
		viewReleases: "Δείτε τις εκδόσεις στο GitHub",
		feed: "Ακολουθήστε τη ροή εκδόσεων",
		latest: "Τελευταία",
		published: "Δημοσιεύτηκε",
		seeReleasesFile: "Δείτε το RELEASES.md",
		listed: "Εκδόσεις στη λίστα",
		releases: "Εκδόσεις",
		allOnGitHub: "Όλες στο GitHub",
		prerelease: "Προέκδοση",
		viewOnGitHub: "Προβολή στο GitHub",
		showAll: "Εμφάνιση όλων των σημειώσεων",
		fold: "Σύμπτυξη σημειώσεων",
		failedCode: "GET /releases απέτυχε",
		noneCode: "0 εκδόσεις",
		failedTitle: "Δεν ήταν δυνατή η φόρτωση των σημειώσεων εκδόσεων",
		noneTitle: "Δεν έχουν δημοσιευτεί ακόμη εκδόσεις",
		failedBody:
			"Οι σημειώσεις έρχονται από το GitHub όταν γίνεται build της σελίδας, και αυτό το αίτημα απέτυχε. Οι ίδιες σημειώσεις υπάρχουν στη σελίδα εκδόσεων του αποθετηρίου.",
		noneBody:
			"Οι σημειώσεις εκδόσεων εμφανίζονται εδώ μόλις δημοσιευτεί μια έκδοση στο GitHub.",
	},
	blog: {
		meta: {
			title: "Blog",
			description: "Νέα, άρθρα και αναλύσεις για το Entro Auth",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Blog του Entro Auth",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "Νέα, εκδόσεις και αναλύσεις.",
		lead: "Παρακολουθήστε πώς χτίζουμε το Entro Auth, το framework ελέγχου ταυτότητας για TypeScript που τρέχει μέσα στην εφαρμογή σας.",
		rss: "Ακολουθήστε τη ροή RSS",
		github: "Δείτε στο GitHub",
		postsTitle: "Άρθρα",
		published: publishedCount,
		earlierTitle: "Παλαιότερα άρθρα",
		rssShort: "Ροή RSS",
		latest: "Πιο πρόσφατο",
		number: "Αρ. {number}",
		readPost: "Διαβάστε το άρθρο",
		noPosts: {
			number: "Αρ.",
			date: "Ημερομηνία",
			title: "Τίτλος",
			heading: "Δεν υπάρχουν ακόμη άρθρα",
			body: "Δεν έχει δημοσιευτεί τίποτα εδώ μέχρι στιγμής. Οι σημειώσεις κάθε έκδοσης βρίσκονται στο ιστορικό αλλαγών και η ροή RSS θα φέρει το πρώτο άρθρο.",
			changelog: "Διαβάστε το ιστορικό αλλαγών",
		},
		allPosts: "← Όλα τα άρθρα",
		onThisPage: "Σε αυτή τη σελίδα",
		morePosts: "Περισσότερα άρθρα",
		older: "Παλαιότερο άρθρο",
		newer: "Νεότερο άρθρο",
		englishOnly: "Τα άρθρα δημοσιεύονται στα αγγλικά.",
	},
	products: {
		tabs: "Προϊόντα",
		framework: {
			meta: {
				title: "Framework",
				description:
					"Το Entro Auth, μια βιβλιοθήκη ελέγχου ταυτότητας για TypeScript, ανεξάρτητη από framework. Δωρεάν και ανοιχτού κώδικα, με άδεια MIT.",
			},
			tab: "Framework",
			eyebrow: "Ανοιχτός κώδικας · MIT",
			title: "Το framework, δωρεάν και ανοιχτού κώδικα.",
			lead: "Θωρακισμένος έλεγχος ταυτότητας για TypeScript με μετα-κβαντικές υπογραφές, EU eID και έλεγχο ταυτότητας για agents, σε Node.js 24.7+, Bun, Deno και Cloudflare Workers, με άδεια MIT.",
			readDocs: "Διαβάστε την τεκμηρίωση",
			github: "Δείτε στο GitHub",
			community: "Κοινότητα",
			free: "Δωρεάν",
			included: [
				"Απεριόριστοι χρήστες",
				"Όλες οι λειτουργίες ελέγχου ταυτότητας",
				"Όλα τα επίσημα plugins",
				"Αυτοφιλοξενούμενο",
				"Άδεια MIT",
			],
			includedTitle: "Τι περιλαμβάνεται",
			allPlugins: "Όλα τα plugins",
			groups: {
				signIn: {
					title: "Σύνδεση και UI",
					items: {
						passkeys: "Passkeys και WebAuthn",
						twoFactor: "Δεύτερος παράγοντας σε κάθε τρόπο σύνδεσης",
						passwords: "Κωδικοί πρόσβασης, magic links και OTP",
						social: "36 πάροχοι κοινωνικών δικτύων",
						eid: "EU eID με το OpsisID",
						iris: "Blocks και handlers του Iris UI",
					},
				},
				identity: {
					title: "Ταυτότητα, SSO και agents",
					items: {
						organizations: "Οργανισμοί, ομάδες και RBAC",
						sso: "Enterprise SSO με SAML και OIDC",
						oauthProvider: "Πάροχος OAuth 2.1 και OIDC",
						ciba: "CIBA και Client ID Metadata",
						agentAuth: "Agent Auth Protocol",
						mcp: "Εξουσιοδότηση διακομιστών MCP",
					},
				},
				hardened: {
					title: "Θωρακισμένο και έτοιμο για edge",
					items: {
						pq: "Μετα-κβαντικά JWT με ML-DSA-65",
						security: "Κρυπτογραφημένα tokens και έλεγχοι CSRF",
						cookieCache: "Cookie cache με παραγόμενα claims",
						drizzle: "Drizzle v1 και CapyDB με RLS",
						workers: "Υποστήριξη Cloudflare Workers",
						outbox: "Outbox, webhooks και i18n",
					},
				},
			},
			infraEyebrow: "Infrastructure",
			infraTitle: "Ένα φιλοξενούμενο dashboard από πάνω, σε ανάπτυξη.",
			infraLead:
				"Το Entro Auth Infrastructure θα προσθέσει dashboard, audit logs και ανίχνευση απειλών στο αυτοφιλοξενούμενο Entro Auth σας. Δείτε τι σχεδιάζεται και μια προεπισκόπηση με δείγματα δεδομένων.",
			readInfra: "Διαβάστε για το Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Το Entro Auth Infrastructure, ένα φιλοξενούμενο dashboard με audit logs και ανίχνευση απειλών για τον έλεγχο ταυτότητάς σας. Σε ανάπτυξη.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			inDevelopment: "Σε ανάπτυξη",
			title:
				"Dashboard, ασφάλεια και audit logs για τον έλεγχο ταυτότητάς σας.",
			lead: "Διαχειριζόμενη υποδομή πάνω από το framework ανοιχτού κώδικα: dashboard, audit logs, ανίχνευση απειλών και άλλα, χωρίς να τα φτιάξετε μόνοι σας. Βρίσκεται σε ανάπτυξη, οπότε τίποτα εδώ δεν μπορεί ακόμη να χρησιμοποιηθεί, και η παρακάτω προεπισκόπηση χρησιμοποιεί δείγματα δεδομένων.",
			pricing: "Δείτε την προγραμματισμένη τιμολόγηση",
			contactSales: "Επικοινωνία με τις πωλήσεις",
			preview: "Προεπισκόπηση",
			sampleData: "δείγματα δεδομένων",
			coversTitle: "Τι καλύπτει",
			capabilities: {
				dashboard: {
					title: "Dashboard",
					details: [
						"Διαχείριση χρηστών και συνεδριών",
						"Επισκόπηση οργανισμών",
						"Αναλυτικά στοιχεία σε πραγματικό χρόνο",
						"Θέσεις ομάδας και RBAC",
					],
				},
				auditLogs: {
					title: "Audit logs",
					details: [
						"Αυτόματη καταγραφή συμβάντων",
						"Εξερεύνηση logs με φίλτρα",
						"Ρυθμιζόμενη διατήρηση",
						"Log drain προς το SIEM σας",
					],
				},
				security: {
					title: "Ανίχνευση απειλών",
					details: [
						"Ανίχνευση bots και κατάχρησης",
						"Βαθμολόγηση φήμης IP",
						"Επικύρωση email",
						"Ανάλυση συμπεριφοράς",
					],
				},
				enterprise: {
					title: "Enterprise",
					details: [
						"SSO με αυτοεξυπηρέτηση",
						"Provisioning μέσω SCIM",
						"Συγχρονισμός καταλόγων",
						"Πρόσβαση βάσει ρόλων",
					],
				},
			},
			howTitle: "Πώς θα λειτουργεί",
			planned: "σχεδιάζεται",
			steps: [
				{
					label: "Εγκαταστήστε το framework",
					text: "Αυτοφιλοξενούμενο, τρέχει στη βάση δεδομένων σας.",
				},
				{
					label: "Συνδέστε το dashboard",
					text: "Μία αλλαγή στις ρυθμίσεις συνδέει το instance σας.",
				},
				{
					label: "Παρακολουθήστε και διαχειριστείτε",
					text: "Logs, ειδοποιήσεις, χρήστες και πρόσβαση ομάδας.",
				},
			],
			plansTitle: "Πακέτα",
			comparePlans: "Σύγκριση πακέτων",
		},
	},
	legal: {
		title: "Νομικά",
		englishOnly:
			"Τα νομικά μας έγγραφα δημοσιεύονται στα αγγλικά. Θα ακολουθήσει ελεγμένη μετάφραση. Μέχρι τότε, ισχύει το αγγλικό κείμενο.",
	},
};
