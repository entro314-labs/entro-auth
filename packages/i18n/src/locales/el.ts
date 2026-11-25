import type { TranslationDictionary } from "../types";

/**
 * Greek translations
 */
export const el: TranslationDictionary = {
	USER_NOT_FOUND: "Δεν βρέθηκε ο χρήστης",
	FAILED_TO_CREATE_USER: "Ο χρήστης δεν δημιουργήθηκε",
	FAILED_TO_CREATE_SESSION: "Η σύνδεση δεν ολοκληρώθηκε",
	FAILED_TO_UPDATE_USER: "Ο χρήστης δεν ενημερώθηκε",
	FAILED_TO_DELETE_USER: "Ο χρήστης δεν διαγράφηκε",
	FAILED_TO_GET_SESSION: "Δεν βρέθηκε η σύνδεση",
	INVALID_PASSWORD: "Ο κωδικός δεν είναι σωστός",
	INVALID_EMAIL: "Η διεύθυνση e-mail δεν είναι έγκυρη",
	INVALID_EMAIL_OR_PASSWORD: "Το e-mail ή ο κωδικός δεν είναι σωστά",
	INVALID_USER: "Ο χρήστης δεν είναι έγκυρος",
	SOCIAL_ACCOUNT_ALREADY_LINKED:
		"Ο λογαριασμός κοινωνικού δικτύου είναι ήδη συνδεδεμένος",
	PROVIDER_NOT_FOUND: "Δεν βρέθηκε ο πάροχος",
	INVALID_TOKEN: "Το διακριτικό δεν είναι έγκυρο",
	TOKEN_EXPIRED: "Το διακριτικό έληξε",
	FAILED_TO_GET_USER_INFO: "Τα στοιχεία του χρήστη δεν ανακτήθηκαν",
	USER_EMAIL_NOT_FOUND: "Δεν βρέθηκε το e-mail του χρήστη",
	EMAIL_NOT_VERIFIED: "Το e-mail δεν έχει επιβεβαιωθεί",
	PASSWORD_TOO_SHORT: "Ο κωδικός είναι πολύ σύντομος",
	PASSWORD_TOO_LONG: "Ο κωδικός είναι πολύ μεγάλος",
	USER_ALREADY_EXISTS: "Ο χρήστης υπάρχει ήδη",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Ο χρήστης υπάρχει ήδη. Χρησιμοποιήστε άλλο e-mail.",
	EMAIL_CAN_NOT_BE_UPDATED: "Το e-mail δεν μπορεί να αλλάξει",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Δεν βρέθηκε λογαριασμός με κωδικό πρόσβασης",
	SESSION_EXPIRED: "Η σύνδεση έληξε. Συνδεθείτε ξανά για αυτή την ενέργεια.",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"Δεν μπορείτε να αποσυνδέσετε τον τελευταίο σας λογαριασμό",
	ACCOUNT_NOT_FOUND: "Δεν βρέθηκε ο λογαριασμός",
	USER_ALREADY_HAS_PASSWORD:
		"Ο χρήστης έχει ήδη κωδικό. Δώστε τον για να διαγραφεί ο λογαριασμός.",
	VERIFICATION_EMAIL_NOT_ENABLED:
		"Το e-mail επιβεβαίωσης δεν είναι ενεργοποιημένο",
	EMAIL_ALREADY_VERIFIED: "Το e-mail έχει ήδη επιβεβαιωθεί",
	EMAIL_MISMATCH: "Το e-mail δεν ταιριάζει",
	SESSION_NOT_FRESH: "Χρειάζεται να συνδεθείτε ξανά για αυτή την ενέργεια",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Ο συνδεδεμένος λογαριασμός υπάρχει ήδη",
	VALIDATION_ERROR: "Τα στοιχεία δεν είναι έγκυρα",
	MISSING_FIELD: "Το πεδίο είναι υποχρεωτικό",
	PASSWORD_ALREADY_SET: "Ο χρήστης έχει ήδη ορίσει κωδικό",
	// Email OTP plugin
	OTP_EXPIRED: "Ο κωδικός έληξε",
	INVALID_OTP: "Ο κωδικός δεν είναι έγκυρος",
	TOO_MANY_ATTEMPTS: "Πάρα πολλές προσπάθειες",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Η αποστολή email επαλήθευσης δεν έχει ρυθμιστεί",
	INVALID_OTP_TYPE: "Μη έγκυρος τύπος κωδικού",
	OTP_IS_HASHED:
		"Ο κωδικός αποθηκεύεται κατακερματισμένος και δεν μπορεί να επιστραφεί ως απλό κείμενο",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Η αλλαγή email με κωδικό είναι απενεργοποιημένη",
	EMAIL_IS_THE_SAME: "Το email είναι το ίδιο",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Απαιτείται κωδικός για την επαλήθευση του τρέχοντος email",
	EMAIL_ALREADY_IN_USE: "Το email χρησιμοποιείται ήδη",
	OTP_VERIFICATION_FAILED: "Δεν ήταν δυνατή η επαλήθευση του κωδικού",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Οι κωδικοί μίας χρήσης δεν είναι ενεργοί",
	OTP_NOT_CONFIGURED: "Οι κωδικοί μίας χρήσης δεν είναι διαθέσιμοι",
	OTP_HAS_EXPIRED: "Ο κωδικός έληξε",
	TOTP_NOT_ENABLED: "Η εφαρμογή ελέγχου ταυτότητας δεν είναι ενεργή",
	TOTP_ALREADY_ENABLED: "Η εφαρμογή ελέγχου ταυτότητας είναι ήδη ενεργή",
	TOTP_NOT_CONFIGURED: "Η εφαρμογή ελέγχου ταυτότητας δεν είναι διαθέσιμη",
	PASSKEY_NOT_CONFIGURED:
		"Τα κλειδιά πρόσβασης δεν είναι διαθέσιμα ως δεύτερο βήμα",
	PASSKEY_NOT_REGISTERED: "Καταχωρίστε πρώτα ένα κλειδί πρόσβασης",
	SETUP_ALREADY_STARTED:
		"Ξεκίνησε ταυτόχρονα άλλη ρύθμιση της επαλήθευσης δύο βημάτων. Ξεκινήστε ξανά.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Μια άλλη αλλαγή στα κλειδιά πρόσβασης ή στην επαλήθευση δύο βημάτων του λογαριασμού δεν έχει ολοκληρωθεί. Δοκιμάστε ξανά.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Η αλλαγή στην επαλήθευση δύο βημάτων κράτησε πολύ και διακόπηκε. Ελέγξτε αν είναι ενεργή και ξεκινήστε ξανά.",
	TWO_FACTOR_NOT_ENABLED: "Η επαλήθευση δύο βημάτων δεν είναι ενεργή",
	BACKUP_CODES_NOT_ENABLED: "Οι εφεδρικοί κωδικοί δεν είναι ενεργοί",
	INVALID_BACKUP_CODE: "Ο εφεδρικός κωδικός δεν είναι έγκυρος",
	INVALID_CODE: "Ο κωδικός δεν είναι έγκυρος",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Πάρα πολλές προσπάθειες. Ζητήστε νέο κωδικό.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Πάρα πολλές αποτυχημένες προσπάθειες. Ο λογαριασμός σας κλειδώθηκε προσωρινά. Δοκιμάστε ξανά αργότερα.",
	INVALID_TWO_FACTOR_COOKIE:
		"Το βήμα σύνδεσης δεν ισχύει πια. Συνδεθείτε ξανά.",
	SECOND_FACTOR_REQUIRED:
		"Ο λογαριασμός έχει ενεργή την επαλήθευση δύο βημάτων. Επιβεβαιώστε με κωδικό του δεύτερου βήματος.",
};
