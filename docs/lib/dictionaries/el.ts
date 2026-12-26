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
		tagline: "Για ένα προϊόν που βρίσκει τους πρώτους του χρήστες.",
		features: [
			"10.000 μηνιαίοι ενεργοί χρήστες",
			"2 φιλοξενούμενες εφαρμογές και 1 συνδεδεμένη εφαρμογή",
			"Φιλοξενούμενες σελίδες σύνδεσης και εκδότης OpenID Connect",
			"Το Sentinel καταγράφει ό,τι εντοπίζει",
			"7 ημέρες audit log",
		],
	},
	{
		id: "pro",
		name: "Pro",
		price: "$25",
		priceUnit: "τον μήνα",
		tagline: "Για ένα προϊόν με πελάτες.",
		features: [
			[
				"Περιλαμβάνονται 25.000 μηνιαίοι ενεργοί χρήστες",
				"$0.02 για κάθε επιπλέον",
			],
			"Όσες εφαρμογές και συνδεδεμένες εφαρμογές θέλετε",
			"Το δικό σας domain για κάθε εφαρμογή",
			"Σελίδες σύνδεσης χωρίς το «Secured by Entro Auth»",
			"Το Sentinel μπορεί να αρνηθεί μια εγγραφή ή μια σύνδεση",
			"90 ημέρες audit log",
		],
	},
	{
		id: "business",
		name: "Business",
		price: "Δεν πωλείται ακόμη",
		priceUnit: null,
		tagline:
			"Για ένα προϊόν που πωλείται σε εταιρείες. Σε προεπισκόπηση: ενεργοποιείται για ένα workspace κατόπιν αιτήματος.",
		features: [
			"Single sign-on για κάθε οργανισμό πελάτη",
			"Συγχρονισμός καταλόγου με SCIM",
			"Η εφαρμογή σας ως πάροχος ταυτότητας SAML",
			"Εξαγωγή audit log, θέσεις και ρόλοι στο dashboard",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Χρήση",
		rows: [
			{
				label: "Μηνιαίοι ενεργοί χρήστες",
				tip: "Ένας χρήστης μετρά μία φορά τον μήνα, την πρώτη φορά που συνδέεται σε οποιαδήποτε εφαρμογή.",
				values: [
					"10.000",
					["Περιλαμβάνονται 25.000", "μετά $0.02 ο καθένας"],
					"Θα ανακοινωθεί",
				],
			},
			{
				label: "Φιλοξενούμενες εφαρμογές",
				values: ["2", "Απεριόριστες", "Απεριόριστες"],
			},
			{
				label: "Συνδεδεμένες εφαρμογές",
				values: ["1", "Απεριόριστες", "Απεριόριστες"],
			},
			{
				label: "Άτομα στο workspace",
				values: ["3", "10", "Απεριόριστα"],
			},
		],
	},
	{
		title: "Λειτουργίες",
		rows: [
			{
				label: "Φιλοξενούμενες σελίδες σύνδεσης και εκδότης OpenID Connect",
				values: [true, true, true],
			},
			{ label: "Το δικό σας domain", values: [false, true, true] },
			{
				label: "Σελίδες σύνδεσης χωρίς το σήμα του Entro Auth",
				values: [false, true, true],
			},
			{
				label: "Sentinel",
				values: [
					"Καταγράφει",
					"Καταγράφει ή αρνείται",
					"Καταγράφει ή αρνείται",
				],
			},
			{
				label: "Audit log που εμφανίζεται",
				values: ["7 ημέρες", "90 ημέρες", "Θα ανακοινωθεί"],
			},
		],
	},
	{
		title: "Business, σε προεπισκόπηση",
		rows: [
			{
				label: "Single sign-on ανά οργανισμό πελάτη",
				values: [false, false, "Σε προεπισκόπηση"],
			},
			{
				label: "Συγχρονισμός καταλόγου με SCIM",
				values: [false, false, "Σε προεπισκόπηση"],
			},
			{
				label: "Πάροχος ταυτότητας SAML και provisioning",
				values: [false, false, "Σε προεπισκόπηση"],
			},
			{
				label: "Εξαγωγή audit log, θέσεις και ρόλοι",
				values: [false, false, "Σε προεπισκόπηση"],
			},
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
		title: "Entro Auth: έλεγχος ταυτότητας ανοιχτού κώδικα για TypeScript",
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
		install: "Εγκατάσταση",
		themeLabel: "Αλλαγή χρωματικού θέματος",
		release: {
			text: "Το Entro Auth 2.5 κυκλοφόρησε: εναλλαγή μυστικών χωρίς αποσύνδεση των χρηστών, αυστηρότερη σύνδεση με κωδικό και δεύτερο παράγοντα, και εντολές για τον πάροχο ταυτότητας SAML στο CLI. Πριν αναβαθμίσετε, διαβάστε τις αλλαγές που μπορεί να σταματήσουν κάτι που δούλευε.",
			link: "Τι νέο υπάρχει",
			dismiss: "Κλείσιμο της ανακοίνωσης έκδοσης",
		},
	},
	footer: {
		tagline: "Έλεγχος ταυτότητας για ανθρώπους και agents.",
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
		title: "Έλεγχος ταυτότητας για ανθρώπους και agents.",
		lead: "Σύνδεση, συνεδρίες, οργανισμοί, EU eID και πρόσβαση για agents στην εφαρμογή σας TypeScript, στη δική σας βάση δεδομένων. Ενεργά χωρίς ρύθμιση: τα OAuth tokens αποθηκεύονται κρυπτογραφημένα, οι συνεδρίες ανακαλούνται με την επαναφορά κωδικού πρόσβασης και τα JWT υπογράφονται με ML-DSA-65 όπου το υποστηρίζει το runtime.",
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
		defaultsTitle: "Ενεργά εξ ορισμού",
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
			eyebrow: "Αρχιτεκτονική · TypeScript από άκρη σε άκρη",
			title: "Ρυθμίζεται σε ένα αρχείο. Ζει στο δικό σας repo.",
			lead: "Ένα αρχείο δηλώνει τον adapter της βάσης δεδομένων, τη στρατηγική συνεδριών και τα plugins. Το CLI δημιουργεί ακριβώς τους πίνακες που χρειάζονται τα plugins σας και ο client συνάγει τους τύπους κάθε διαδρομής, payload και claim χωρίς παραγωγή κώδικα.",
			tables: "Πίνακες που δημιουργούνται με",
			blocks: "Typed handlers για τα blocks του Iris UI από το",
			isolated:
				"Κάθε plugin φέρνει τις δικές του διαδρομές και πίνακες· η προσθήκη του αφήνει τις διαδρομές σας όπως είναι",
			installGuide: "Οδηγός εγκατάστασης",
			irisBlocks: "Blocks του Iris UI",
			examples: "Παραδείγματα κώδικα",
			captions: {
				auth: "Instance διακομιστή: Drizzle adapter, cookie cache με JWT, passkeys, 2FA παντού, οργανισμοί, JWKS με ML-DSA-65 και έλεγχος ταυτότητας για AI agents.",
				proxy:
					"Τα middleware και τα edge proxies επαληθεύουν claims οργανισμού από το υπογεγραμμένο cookie, χωρίς ερώτημα στη βάση δεδομένων.",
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
					"Ο δεύτερος παράγοντας είναι φραγμός της συνεδρίας, όχι βήμα της φόρμας κωδικού: με το plugin two-factor, οι κωδικοί πρόσβασης, τα magic links, οι κωδικοί μιας χρήσης, οι πάροχοι κοινωνικής σύνδεσης, το SSO και το One Tap σταματούν όλα σε αυτόν εξ ορισμού. Με τα passkeys οι χρήστες μπορούν να μη χρησιμοποιούν καθόλου κωδικούς πρόσβασης.",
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
					"Υπογράψτε tokens για συνεργαζόμενες εφαρμογές και για μετα-κβαντικούς επαληθευτές.",
				intro:
					"Κάντε την εφαρμογή σας πάροχο OAuth 2.1 και OpenID Connect, δημοσιεύστε κλειδιά ML-DSA (RFC 9964) δίπλα στα EdDSA στο JWKS σας, ώστε οι υπηρεσίες να μεταβαίνουν μία προς μία, και στείλτε τα γεγονότα λογαριασμού ως υπογεγραμμένα webhooks με επαναλήψεις.",
				cards: {
					oauth: {
						title: "Ο δικός σας πάροχος OAuth 2.1",
						description:
							"Pushed authorization requests, συναίνεση χρήστη, ανταλλαγή κωδικού και access tokens δεμένα στο κλειδί DPoP του client.",
					},
					pq: {
						title: "Μετα-κβαντικό JWKS",
						description:
							"Δημοσιεύστε ένα κλειδί υπογραφής ML-DSA-65 δίπλα στο EdDSA στο /api/auth/jwks, ώστε οι εσωτερικοί και οι συνεργαζόμενοι επαληθευτές να μεταβαίνουν ένας ένας.",
					},
					webhooks: {
						title: "Γεγονότα λογαριασμού και outbox",
						description:
							"Βάλτε Standard Webhooks σε ουρά σε έναν πίνακα outbox και επαναλάβετε τις αποτυχημένες παραδόσεις με το αρχικό webhook-id.",
					},
				},
			},
			protection: {
				name: "Προστασία από κατάχρηση",
				navLabel: "Προστασία από κατάχρηση",
				title:
					"Απορρίψτε την αυτοματοποιημένη κίνηση, αντιμετωπίστε τους κακόβουλους.",
				intro:
					"Προστατέψτε τα δημόσια endpoints ελέγχου ταυτότητας πριν γίνει οποιαδήποτε εγγραφή στη βάση δεδομένων και δώστε στους διαχειριστές άμεσο αποκλεισμό και χρονικά περιορισμένη ανάληψη ταυτότητας χρήστη. Οι έλεγχοι σύνδεσης Sentinel έρχονται με το Entro Auth Infrastructure, που βρίσκεται σε προεπισκόπηση μόνο με πρόσκληση.",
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
						title: "Sentinel · σε προεπισκόπηση",
						description:
							"Ελέγχει εγγραφές και συνδέσεις για διευθύνσεις μίας χρήσης, credential stuffing, αδύνατες μετακινήσεις (impossible travel) και bots, μέσω του Entro Auth Infrastructure. Εδώ εμφανίζεται με δείγματα δεδομένων.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "Ζωντανό UI",
			eyebrow: "Ζωντανή απόδειξη · Πραγματικά components",
			title: "Components που σας ανήκουν, σε ζωντανή λειτουργία.",
			hint: "Διαδραστικά components · δοκιμάστε οποιοδήποτε email με τον κωδικό",
			alsoInBox: "Επίσης περιλαμβάνονται:",
			andMore: "και άλλα.",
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
				"Το Entro Auth είναι δωρεάν και ανοιχτού κώδικα, με άδεια MIT. Η φιλοξενούμενη υπηρεσία έχει πακέτο Free και Pro με $25 τον μήνα. Διατίθεται μόνο με πρόσκληση και δεν χρεώνεται τίποτα ακόμη.",
		},
		eyebrow: "Τιμολόγηση",
		title: "Το framework είναι δωρεάν. Το dashboard είναι σε προεπισκόπηση.",
		lead: "Το Entro Auth είναι δωρεάν και ανοιχτού κώδικα. Η φιλοξενούμενη υπηρεσία βρίσκεται σε προεπισκόπηση και διατίθεται μόνο με πρόσκληση. Τρέχει σελίδες σύνδεσης και κρατά τους χρήστες για τις εφαρμογές που φιλοξενείτε σε εμάς, και δίνει στις εφαρμογές που τρέχουν οι ίδιες το Entro Auth ένα dashboard, audit log και το Sentinel. Δεν χρεώνεται τίποτα ακόμη.",
		frameworkTitle: "Framework",
		free: "δωρεάν και ανοιχτού κώδικα",
		framework: [
			"Άδεια MIT",
			"Απεριόριστοι χρήστες",
			"Κάθε λειτουργία ελέγχου ταυτότητας και κάθε plugin",
			"Τρέχει στον διακομιστή σας και στη βάση δεδομένων σας",
		],
		install: "Διαβάστε τον οδηγό εγκατάστασης",
		readFramework: "Διαβάστε για το framework",
		plansTitle: "Πακέτα της φιλοξενούμενης υπηρεσίας",
		status: "Προεπισκόπηση με πρόσκληση",
		contactSales: "Επικοινωνία με τις πωλήσεις",
		requestAccess: "Ζητήστε πρόσβαση",
		businessStatus: "Σε προεπισκόπηση, μόνο με πρόσκληση",
		plansNote:
			"Φιλοξενούμενη εφαρμογή είναι μια σελίδα σύνδεσης, οι χρήστες της και ένας εκδότης OpenID Connect που τρέχουμε εμείς για εσάς. Συνδεδεμένη εφαρμογή είναι το δικό σας instance του Entro Auth, που αναφέρει στο dashboard. Οι χρεώσεις δεν έχουν ξεκινήσει: κάθε workspace είναι προς το παρόν στο Free και τα όριά του δεν εφαρμόζονται. Για να δοκιμάσετε την προεπισκόπηση, ζητήστε πρόσκληση.",
		compareTitle: "Σύγκριση πακέτων",
		previewTitle: "Τι δείχνει το dashboard",
		aboutInfrastructure: "Σχετικά με το Infrastructure",
		previewLead:
			"Μια απεικόνιση του dashboard. Όλα τα ονόματα και οι αριθμοί της είναι δείγματα δεδομένων.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Ιδιαίτερες ανάγκες ασφάλειας ή όγκου;",
		plans,
		compare: {
			sections: compareSections,
			caption: "Σύγκριση των πακέτων της φιλοξενούμενης υπηρεσίας",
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
				"Το Entro Auth για μεγαλύτερους οργανισμούς: το πακέτο Business, σε προεπισκόπηση, ή δικοί σας όροι. Γράψτε μας για τις απαιτήσεις σας.",
		},
		eyebrow: "Enterprise",
		title: "Το Entro Auth για τον οργανισμό σας.",
		lead: "Το framework ανοιχτού κώδικα τρέχει στους δικούς σας διακομιστές, με ενσωματωμένα SSO, οργανισμούς και έλεγχο πρόσβασης βάσει ρόλων. Η επί πληρωμή υποστήριξη δεν είναι ακόμη διαθέσιμη και το πακέτο Business είναι σε προεπισκόπηση, μόνο με πρόσκληση· πείτε μας τι χρειάζεστε.",
		viewPricing: "Δείτε την τιμολόγηση",
		planTitle: "Το πακέτο Business",
		planStatus: "Σε προεπισκόπηση",
		planLead:
			"Το Business, το πακέτο πάνω από το Pro, είναι σε προεπισκόπηση και δεν πωλείται ακόμη: ενεργοποιείται για ένα workspace κατόπιν αιτήματος. Πείτε μας ποια από αυτά χρειάζεστε.",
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
			genericFailure:
				"Η φόρμα δεν μπόρεσε να στείλει το μήνυμα. Δοκιμάστε ξανά ή γράψτε μας στο labs@entroauth.com.",
			send: "Αποστολή μηνύματος",
			consentBefore: "Με την αποστολή της φόρμας αποδέχεστε",
			terms: "τους όρους χρήσης",
			and: "και",
			privacy: "την πολιτική απορρήτου",
			consentAfter: ".",
			sentTitle: "Το μήνυμα στάλθηκε",
			sentBody: "Ευχαριστούμε. Θα απαντήσουμε στη διεύθυνση που δώσατε.",
		},
	},
	community: {
		meta: {
			title: "Κοινότητα",
			description:
				"Η κοινότητα του Entro Auth: συνεισφέροντες, στατιστικά του project και plugins και adapters της κοινότητας.",
		},
		eyebrow: "Κοινότητα",
		title: "Plugins, adapters και οι άνθρωποι που τα γράφουν.",
		lead: "Αναφέρετε προβλήματα, προτείνετε αλλαγές και μοιραστείτε τα plugins και τους adapters που γράφετε.",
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
				"Σημειώσεις έκδοσης για κάθε έκδοση του Entro Auth: λειτουργίες, διορθώσεις και αλλαγές που σπάνε τη συμβατότητα, από τα releases στο GitHub.",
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
			description:
				"Ανακοινώσεις εκδόσεων και τεχνικές σημειώσεις από την ομάδα που φτιάχνει το Entro Auth, το framework ελέγχου ταυτότητας ανοιχτού κώδικα για TypeScript.",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Blog του Entro Auth",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "Εκδόσεις και τεχνικές σημειώσεις.",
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
			infraTitle: "Ένα φιλοξενούμενο dashboard από πάνω, σε προεπισκόπηση.",
			infraLead:
				"Το Entro Auth Infrastructure προσθέτει dashboard, audit logs, ελέγχους σύνδεσης Sentinel και αποστολή e-mail σε μια εφαρμογή που τρέχει η ίδια το Entro Auth. Βρίσκεται σε προεπισκόπηση και διατίθεται μόνο με πρόσκληση.",
			readInfra: "Διαβάστε για το Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Entro Auth Infrastructure: φιλοξενούμενο dashboard, audit logs, έλεγχοι σύνδεσης Sentinel και αποστολή e-mail για εφαρμογές που τρέχουν το Entro Auth. Σε προεπισκόπηση μόνο με πρόσκληση.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			status: "Προεπισκόπηση με πρόσκληση",
			title:
				"Dashboard, ασφάλεια και audit logs για τον έλεγχο ταυτότητάς σας.",
			lead: "Ένα φιλοξενούμενο πρόσθετο για εφαρμογές που τρέχουν το framework ανοιχτού κώδικα: dashboard, audit logs, έλεγχοι σύνδεσης Sentinel και αποστολή e-mail. Το instance σας μένει στον server και στη βάση δεδομένων σας. Η υπηρεσία βρίσκεται σε προεπισκόπηση και διατίθεται μόνο με πρόσκληση, και η παρακάτω περιήγηση χρησιμοποιεί δείγματα δεδομένων.",
			pricing: "Δείτε τα πακέτα",
			requestAccess: "Ζητήστε πρόσβαση",
			preview: "Προεπισκόπηση",
			sampleData: "δείγματα δεδομένων",
			coversTitle: "Τι καλύπτει",
			capabilities: {
				dashboard: {
					title: "Dashboard",
					details: [
						"Εγγραφές, συνδέσεις και αποτυχημένες συνδέσεις ως συμβάντα λογαριασμού",
						"Λίστα, αποκλεισμός, άρση αποκλεισμού και διαγραφή χρηστών, και τερματισμός των συνεδριών τους",
					],
				},
				auditLogs: {
					title: "Audit logs",
					details: [
						"Συμβάντα χρηστών, συνεδριών και οργανισμών, με διεύθυνση, user agent και χώρα",
						"Ανάγνωση από τον server σας με το getAuditLogs",
					],
				},
				security: {
					title: "Sentinel",
					details: [
						"Ελέγχει εγγραφές και συνδέσεις για διευθύνσεις μίας χρήσης, credential stuffing, αδύνατες μετακινήσεις (impossible travel) και bots",
						"Κάθε έλεγχος είναι ανενεργός, μόνο καταγραφή ή αποκλεισμός, ανά συνδεδεμένη εφαρμογή",
					],
				},
				enterprise: {
					title: "Business",
					details: [
						"Σε προεπισκόπηση: single sign-on για κάθε οργανισμό πελάτη, SCIM και εξαγωγή audit log",
					],
				},
			},
			howTitle: "Πώς λειτουργεί",
			steps: [
				{
					label: "Τρέξτε το Entro Auth στην εφαρμογή σας",
					text: "Αυτοφιλοξενούμενο, στον server και στη βάση δεδομένων σας.",
				},
				{
					label: "Προσθέστε τα plugins",
					text: "Εγκαταστήστε το @entro-auth/infra, ορίστε το κλειδί μιας συνδεδεμένης εφαρμογής και προσθέστε τα dash() και sentinel().",
				},
				{
					label: "Παρακολουθήστε και ενεργήστε από το dashboard",
					text: "Συμβάντα λογαριασμών, αποφάσεις του Sentinel, και αποκλεισμός, διαγραφή χρηστών και τερματισμός συνεδριών.",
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
		draft:
			"Προσχέδιο υπό νομικό έλεγχο. Αυτά τα έγγραφα δεν έχουν ελεγχθεί από δικηγόρο και ενδέχεται να αλλάξουν. Η φιλοξενούμενη υπηρεσία βρίσκεται σε προεπισκόπηση μόνο με πρόσκληση.",
	},
};
