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
	ID_TOKEN_NOT_SUPPORTED: "Το id_token δεν υποστηρίζεται",
	INVALID_ID_TOKEN_NONCE:
		"Το nonce του id_token λείπει, έχει λήξει ή είναι άγνωστο",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Η έκδοση nonce για id_token δεν είναι ενεργοποιημένη για αυτόν τον πάροχο",
	CHANGE_EMAIL_DISABLED: "Η αλλαγή e-mail είναι απενεργοποιημένη",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Η σύνδεση μέσω πλοήγησης μεταξύ ιστότοπων μπλοκαρίστηκε. Το αίτημα μοιάζει με επίθεση CSRF.",
	INVALID_ORIGIN: "Η προέλευση δεν είναι έγκυρη",
	INVALID_CALLBACK_URL: "Το callbackURL δεν είναι έγκυρο",
	INVALID_REDIRECT_URL: "Το redirectURL δεν είναι έγκυρο",
	INVALID_ERROR_CALLBACK_URL: "Το errorCallbackURL δεν είναι έγκυρο",
	INVALID_NEW_USER_CALLBACK_URL: "Το newUserCallbackURL δεν είναι έγκυρο",
	MISSING_OR_NULL_ORIGIN: "Το Origin λείπει ή είναι null",
	CALLBACK_URL_REQUIRED: "Το callbackURL είναι υποχρεωτικό",
	FAILED_TO_CREATE_VERIFICATION: "Η επαλήθευση δεν δημιουργήθηκε",
	FIELD_NOT_ALLOWED: "Δεν επιτρέπεται ο ορισμός του πεδίου",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Η ασύγχρονη επικύρωση δεν υποστηρίζεται",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Η μέθοδος POST απαιτεί ενεργοποιημένο το deferSessionRefresh στις ρυθμίσεις session",
	BODY_MUST_BE_AN_OBJECT: "Το σώμα του αιτήματος πρέπει να είναι αντικείμενο",
	TOO_MANY_REQUESTS: "Πάρα πολλά αιτήματα. Δοκιμάστε ξανά αργότερα.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Δεν ήταν δυνατή η ακύρωση της πρόκλησης ελέγχου δύο παραγόντων",
	SECOND_FACTOR_REQUIRED:
		"Ο λογαριασμός έχει ενεργή την επαλήθευση δύο βημάτων. Επιβεβαιώστε με κωδικό του δεύτερου βήματος.",
	PROVIDER_NOT_LINKED:
		"Αυτός ο τρόπος σύνδεσης δεν είναι συνδεδεμένος με τον λογαριασμό. Συνδεθείτε με άλλον τρόπο και έπειτα συνδέστε τον από τον λογαριασμό σας.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Δεν επιτρέπεται να δημιουργήσετε νέο οργανισμό",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Έχετε φτάσει τον μέγιστο αριθμό οργανισμών",
	ORGANIZATION_ALREADY_EXISTS: "Ο οργανισμός υπάρχει ήδη",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Το slug του οργανισμού χρησιμοποιείται ήδη",
	ORGANIZATION_NOT_FOUND: "Δεν βρέθηκε ο οργανισμός",
	ORGANIZATION_DELETION_DISABLED:
		"Η διαγραφή οργανισμών είναι απενεργοποιημένη",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Ο χρήστης δεν είναι μέλος του οργανισμού",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να ενημερώσετε αυτόν τον οργανισμό",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να διαγράψετε αυτόν τον οργανισμό",
	NO_ACTIVE_ORGANIZATION: "Δεν υπάρχει ενεργός οργανισμός",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Ο χρήστης είναι ήδη μέλος αυτού του οργανισμού",
	MEMBER_NOT_FOUND: "Δεν βρέθηκε το μέλος",
	ROLE_NOT_FOUND: "Δεν βρέθηκε ο ρόλος",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Δεν επιτρέπεται να δημιουργήσετε νέα ομάδα",
	TEAM_ALREADY_EXISTS: "Η ομάδα υπάρχει ήδη",
	TEAM_NOT_FOUND: "Δεν βρέθηκε η ομάδα",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Δεν μπορείτε να αποχωρήσετε από τον οργανισμό ως μοναδικός ιδιοκτήτης",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Είστε ο μοναδικός ιδιοκτήτης ενός οργανισμού. Επιβεβαιώστε ότι μπορεί να μείνει χωρίς ιδιοκτήτη πριν διαγράψετε τον λογαριασμό σας",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Δεν μπορείτε να αφήσετε τον οργανισμό χωρίς ιδιοκτήτη",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Δεν επιτρέπεται να διαγράψετε αυτό το μέλος",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να προσκαλέσετε χρήστες σε αυτόν τον οργανισμό",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Ο χρήστης έχει ήδη προσκληθεί σε αυτόν τον οργανισμό",
	INVITATION_NOT_FOUND: "Δεν βρέθηκε η πρόσκληση",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Δεν είστε ο παραλήπτης της πρόσκλησης",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Απαιτείται επιβεβαίωση του e-mail πριν από την αποδοχή ή την απόρριψη της πρόσκλησης",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Απαιτείται επιβεβαίωση του e-mail για την προβολή ή τη λίστα προσκλήσεων για το e-mail της σύνδεσης",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Δεν επιτρέπεται να ακυρώσετε αυτή την πρόσκληση",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Δεν επιτρέπεται να δείτε τη λίστα προσκλήσεων αυτού του οργανισμού",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Ο αποστολέας της πρόσκλησης δεν είναι πια μέλος του οργανισμού",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Δεν επιτρέπεται να προσκαλέσετε χρήστη με αυτόν τον ρόλο",
	FAILED_TO_RETRIEVE_INVITATION: "Η πρόσκληση δεν ανακτήθηκε",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Έχετε φτάσει τον μέγιστο αριθμό ομάδων",
	UNABLE_TO_REMOVE_LAST_TEAM: "Η τελευταία ομάδα δεν μπορεί να αφαιρεθεί",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Δεν επιτρέπεται να ενημερώσετε αυτό το μέλος",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Συμπληρώθηκε το όριο μελών του οργανισμού",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να δημιουργήσετε ομάδες σε αυτόν τον οργανισμό",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να διαγράψετε ομάδες σε αυτόν τον οργανισμό",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Δεν επιτρέπεται να ενημερώσετε αυτή την ομάδα",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Δεν επιτρέπεται να διαγράψετε αυτή την ομάδα",
	INVITATION_LIMIT_REACHED: "Συμπληρώθηκε το όριο προσκλήσεων",
	INVITATION_EMAIL_NOT_SENT:
		"Το email της πρόσκλησης δεν ήταν δυνατό να σταλεί, επομένως δεν προσκλήθηκε κανείς",
	TEAM_MEMBER_LIMIT_REACHED: "Συμπληρώθηκε το όριο μελών της ομάδας",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Ο χρήστης δεν είναι μέλος της ομάδας",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Δεν επιτρέπεται να δείτε τη λίστα μελών αυτής της ομάδας",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Δεν έχετε ενεργή ομάδα",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Δεν επιτρέπεται να δημιουργήσετε νέο μέλος",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Δεν επιτρέπεται να αφαιρέσετε μέλος ομάδας",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Δεν επιτρέπεται να αποκτήσετε πρόσβαση σε αυτόν τον οργανισμό ως ιδιοκτήτης",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Δεν είστε μέλος αυτού του οργανισμού",
	MISSING_AC_INSTANCE:
		"Ο δυναμικός έλεγχος πρόσβασης απαιτεί προκαθορισμένο στιγμιότυπο ac στο πρόσθετο auth του διακομιστή. Δείτε τα αρχεία καταγραφής του διακομιστή για περισσότερες πληροφορίες",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Πρέπει να ανήκετε σε οργανισμό για να δημιουργήσετε ρόλο",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Δεν επιτρέπεται να δημιουργήσετε ρόλο",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Δεν επιτρέπεται να ενημερώσετε ρόλο",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Δεν επιτρέπεται να διαγράψετε ρόλο",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Δεν επιτρέπεται να διαβάσετε ρόλο",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Δεν επιτρέπεται να δείτε τη λίστα ρόλων",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Δεν επιτρέπεται να ανακτήσετε ρόλο",
	TOO_MANY_ROLES: "Αυτός ο οργανισμός έχει πάρα πολλούς ρόλους",
	TOO_MANY_MEMBER_ROLES: "Στο μέλος έχουν ανατεθεί πάρα πολλοί ρόλοι",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Ζητήθηκαν πάρα πολλά δικαιώματα σε έναν έλεγχο",
	INVALID_PERMISSION_REQUEST: "Μη έγκυρο αίτημα ελέγχου δικαιωμάτων",
	INVALID_RESOURCE: "Το δικαίωμα που δόθηκε περιλαμβάνει μη έγκυρο πόρο",
	ROLE_NAME_IS_ALREADY_TAKEN: "Αυτό το όνομα ρόλου χρησιμοποιείται ήδη",
	INVALID_ROLE_NAME: "Το όνομα ρόλου δεν είναι έγκυρο",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Ένας προκαθορισμένος ρόλος δεν μπορεί να διαγραφεί",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Ένας ρόλος που έχει ανατεθεί σε μέλη δεν μπορεί να διαγραφεί. Αναθέστε πρώτα στα μέλη διαφορετικό ρόλο",
	INVALID_TEAM_ID: "Το αναγνωριστικό της ομάδας περιέχει δεσμευμένο χαρακτήρα",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Δεν μπορείτε να αποκλείσετε τον εαυτό σας",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Δεν επιτρέπεται να αλλάξετε τον ρόλο χρηστών",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Δεν επιτρέπεται να δημιουργήσετε χρήστες",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Δεν επιτρέπεται να δείτε τη λίστα χρηστών",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Δεν επιτρέπεται να δείτε τη λίστα συνδέσεων των χρηστών",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Δεν επιτρέπεται να αποκλείσετε χρήστες",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Δεν επιτρέπεται να υποδυθείτε χρήστες",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Δεν επιτρέπεται να ανακαλέσετε συνδέσεις χρηστών",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Δεν επιτρέπεται να διαγράψετε χρήστες",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Δεν επιτρέπεται να ορίσετε τον κωδικό χρηστών",
	BANNED_USER: "Έχετε αποκλειστεί από αυτή την εφαρμογή",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Δεν επιτρέπεται να ανακτήσετε τον χρήστη",
	NO_DATA_TO_UPDATE: "Δεν υπάρχουν δεδομένα για ενημέρωση",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Το κλείδωμα της επαλήθευσης δύο βημάτων ενός λογαριασμού δεν μπορεί να οριστεί",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"Το twoFactorEnabled πρέπει να είναι true ή false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Ο λογαριασμός δεν έχει τρόπο για δεύτερο βήμα. Η επαλήθευση δύο βημάτων ενεργοποιείται από τον ίδιο τον λογαριασμό, διαφορετικά χρειάζεται κωδικούς με αποστολή ή κλειδί πρόσβασης.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "Δεν επιτρέπεται να ενημερώσετε χρήστες",
	YOU_CANNOT_REMOVE_YOURSELF: "Δεν μπορείτε να αφαιρέσετε τον εαυτό σας",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Δεν επιτρέπεται να ορίσετε τιμή ρόλου που δεν υπάρχει",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Δεν μπορείτε να υποδυθείτε διαχειριστές",
	INVALID_ROLE_TYPE: "Μη έγκυρος τύπος ρόλου",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Δεν επιτρέπεται να ενημερώσετε το e-mail χρηστών",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Δεν επιτρέπεται να ενημερώσετε τον αριθμό τηλεφώνου χρηστών",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Ο κωδικός δεν μπορεί να αλλάξει μέσω του update-user. Χρησιμοποιήστε στη θέση του το endpoint set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "Το αναγνωριστικό χρήστη δεν μπορεί να αλλάξει",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Ο αριθμός τηλεφώνου δεν είναι έγκυρος",
	PHONE_NUMBER_EXIST: "Ο αριθμός τηλεφώνου υπάρχει ήδη",
	PHONE_NUMBER_NOT_EXIST: "Ο αριθμός τηλεφώνου δεν είναι καταχωρισμένος",
	INVALID_PHONE_NUMBER_OR_PASSWORD:
		"Ο αριθμός τηλεφώνου ή ο κωδικός δεν είναι σωστά",
	UNEXPECTED_ERROR: "Μη αναμενόμενο σφάλμα",
	OTP_NOT_FOUND: "Δεν βρέθηκε ο κωδικός OTP",
	PHONE_NUMBER_NOT_VERIFIED: "Ο αριθμός τηλεφώνου δεν έχει επιβεβαιωθεί",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Ο αριθμός τηλεφώνου απαιτεί απόδειξη κατοχής του λογαριασμού",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Ο αριθμός τηλεφώνου δεν μπορεί να αλλάξει",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Ο αριθμός τηλεφώνου ορίζεται μόνο με την επιβεβαίωσή του",
	SEND_OTP_NOT_IMPLEMENTED: "Το sendOTP δεν έχει υλοποιηθεί",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Το όνομα χρήστη ή ο κωδικός δεν είναι σωστά",
	USERNAME_IS_ALREADY_TAKEN:
		"Το όνομα χρήστη χρησιμοποιείται ήδη. Δοκιμάστε άλλο.",
	USERNAME_TOO_SHORT: "Το όνομα χρήστη είναι πολύ σύντομο",
	USERNAME_TOO_LONG: "Το όνομα χρήστη είναι πολύ μεγάλο",
	INVALID_USERNAME: "Το όνομα χρήστη δεν είναι έγκυρο",
	INVALID_DISPLAY_USERNAME: "Το εμφανιζόμενο όνομα χρήστη δεν είναι έγκυρο",
	USERNAME_IS_IMMUTABLE: "Το όνομα χρήστη δεν μπορεί να αλλάξει",
	// Waitlist plugin
	INVITATION_REQUIRED: "Για την εγγραφή απαιτείται πρόσκληση",
	INVALID_INVITATION: "Η πρόσκληση δεν είναι έγκυρη ή έχει λήξει",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Δεν επιτρέπεται να διαχειριστείτε τη λίστα αναμονής",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Δεν επιτρέπεται να διαβάσετε αυτές τις εγγραφές του αρχείου ελέγχου",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Η προέλευση για τα κλειδιά πρόσβασης δεν έχει ρυθμιστεί. Ορίστε την επιλογή `origin` του πρόσθετου passkey ή ρυθμίστε το `baseURL`.",
	CHALLENGE_NOT_FOUND: "Δεν βρέθηκε η πρόκληση",
	SIGN_IN_DISABLED: "Η σύνδεση μόνο με κλειδί πρόσβασης είναι απενεργοποιημένη",
	SETUP_NOT_STARTED:
		"Δεν υπάρχει ρύθμιση της επαλήθευσης δύο βημάτων με κλειδί πρόσβασης που να περιμένει ολοκλήρωση.",
	USER_VERIFICATION_REQUIRED:
		"Ο λογαριασμός έχει ενεργή την επαλήθευση δύο βημάτων. Συνδεθείτε με τον κωδικό σας ή με κλειδί πρόσβασης που ελέγχει το PIN, το δακτυλικό αποτύπωμα ή το πρόσωπό σας.",
	PASSKEY_REMOVAL_PENDING:
		"Ένα κλειδί πρόσβασης του λογαριασμού βρίσκεται υπό αφαίρεση και η βάση δεδομένων δεν την έχει επιβεβαιώσει. Δεν μετρά πια ως κλειδί πρόσβασης του λογαριασμού. Ζητήστε ξανά την αφαίρεσή του· κανένα άλλο κλειδί πρόσβασης δεν μπορεί να αφαιρεθεί μέχρι να ολοκληρωθεί.",
	PASSKEY_NOT_REMOVED:
		"Το κλειδί πρόσβασης δεν ήταν δυνατό να αφαιρεθεί. Δεν άλλαξε τίποτα.",
	ONLY_SECOND_FACTOR:
		"Αυτό το κλειδί πρόσβασης είναι το μοναδικό δεύτερο βήμα του λογαριασμού. Προσθέστε άλλο ή απενεργοποιήστε την επαλήθευση δύο βημάτων πριν το αφαιρέσετε.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Δεν επιτρέπεται να καταχωρίσετε αυτό το κλειδί πρόσβασης",
	FAILED_TO_VERIFY_REGISTRATION: "Δεν ήταν δυνατή η επαλήθευση της καταχώρισης",
	PASSKEY_NOT_FOUND: "Δεν βρέθηκε το κλειδί πρόσβασης",
	AUTHENTICATION_FAILED: "Ο έλεγχος ταυτότητας απέτυχε",
	UNABLE_TO_CREATE_SESSION: "Η σύνδεση δεν ολοκληρώθηκε",
	FAILED_TO_UPDATE_PASSKEY: "Το κλειδί πρόσβασης δεν ενημερώθηκε",
	PREVIOUSLY_REGISTERED: "Έχει ήδη καταχωριστεί",
	REGISTRATION_CANCELLED: "Η καταχώριση ακυρώθηκε",
	AUTH_CANCELLED: "Ο έλεγχος ταυτότητας ακυρώθηκε",
	UNKNOWN_ERROR: "Κάτι πήγε στραβά",
	SESSION_REQUIRED: "Η καταχώριση κλειδιού πρόσβασης απαιτεί να έχετε συνδεθεί",
	RESOLVE_USER_REQUIRED:
		"Η καταχώριση κλειδιού πρόσβασης απαιτεί είτε να έχετε συνδεθεί είτε callback resolveUser όταν το requireSession είναι false",
	RESOLVED_USER_INVALID: "Ο χρήστης που προσδιορίστηκε δεν είναι έγκυρος",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "Το e-mail δεν δημιουργήθηκε σε έγκυρη μορφή",
	COULD_NOT_CREATE_SESSION: "Η σύνδεση δεν ολοκληρώθηκε",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Οι ανώνυμοι χρήστες δεν μπορούν να συνδεθούν ξανά ανώνυμα",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Ο ανώνυμος χρήστης δεν διαγράφηκε",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Οι συνδέσεις του ανώνυμου χρήστη δεν διαγράφηκαν",
	USER_IS_NOT_ANONYMOUS: "Ο χρήστης δεν είναι ανώνυμος",
	DELETE_ANONYMOUS_USER_DISABLED:
		"Η διαγραφή ανώνυμων χρηστών είναι απενεργοποιημένη",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Το διακριτικό σύνδεσης δεν είναι έγκυρο",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Οι ρυθμίσεις OAuth δεν είναι έγκυρες",
	TOKEN_URL_NOT_FOUND:
		"Οι ρυθμίσεις OAuth δεν είναι έγκυρες. Δεν βρέθηκε το URL του διακριτικού.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Το προωθημένο αίτημα εξουσιοδότησης απέτυχε",
	USER_INFO_SUBJECT_MISMATCH:
		"Η απόκριση UserInfo και το ID token αναφέρονται σε διαφορετικούς χρήστες",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Ο κωδικός συσκευής δεν είναι έγκυρος",
	EXPIRED_DEVICE_CODE: "Ο κωδικός συσκευής έληξε",
	EXPIRED_USER_CODE: "Ο κωδικός χρήστη έληξε",
	AUTHORIZATION_PENDING: "Η εξουσιοδότηση εκκρεμεί",
	ACCESS_DENIED: "Άρνηση πρόσβασης",
	INVALID_USER_CODE: "Ο κωδικός χρήστη δεν είναι έγκυρος",
	DEVICE_CODE_ALREADY_PROCESSED: "Ο κωδικός συσκευής έχει ήδη διεκπεραιωθεί",
	DEVICE_CODE_NOT_CLAIMED:
		"Ο κωδικός συσκευής δεν έχει δεσμευτεί από σύνδεση που τον επαληθεύει· καλέστε το `GET /device` με το `user_code` ενώ είστε συνδεδεμένοι, πριν από την έγκριση ή την απόρριψη",
	POLLING_TOO_FREQUENTLY: "Τα αιτήματα ελέγχου γίνονται πολύ συχνά",
	INVALID_DEVICE_CODE_STATUS: "Μη έγκυρη κατάσταση κωδικού συσκευής",
	AUTHENTICATION_REQUIRED: "Απαιτείται έλεγχος ταυτότητας",
	// Captcha plugin
	VERIFICATION_FAILED: "Η επαλήθευση Captcha απέτυχε",
	MISSING_RESPONSE: "Λείπει η απάντηση CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Η σύνδεση μέσω αναδυόμενου παραθύρου απέτυχε",
	POPUP_BLOCKED:
		"Το αναδυόμενο παράθυρο σύνδεσης μπλοκαρίστηκε από το πρόγραμμα περιήγησης",
	POPUP_CLOSED:
		"Το αναδυόμενο παράθυρο σύνδεσης έκλεισε πριν ολοκληρωθεί η σύνδεση",
	POPUP_TIMEOUT: "Έληξε ο χρόνος του αναδυόμενου παραθύρου σύνδεσης",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Ο κωδικός που δώσατε έχει παραβιαστεί. Επιλέξτε διαφορετικό κωδικό.",
	// API key plugin
	INVALID_METADATA_TYPE: "Το metadata πρέπει να είναι αντικείμενο ή undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"Το refillAmount είναι υποχρεωτικό όταν δίνεται το refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"Το refillInterval είναι υποχρεωτικό όταν δίνεται το refillAmount",
	USER_BANNED: "Ο χρήστης έχει αποκλειστεί",
	UNAUTHORIZED_SESSION:
		"Η σύνδεση δεν είναι εξουσιοδοτημένη ή δεν είναι έγκυρη",
	KEY_NOT_FOUND: "Δεν βρέθηκε το κλειδί API",
	KEY_DISABLED: "Το κλειδί API είναι απενεργοποιημένο",
	KEY_EXPIRED: "Το κλειδί API έληξε",
	USAGE_EXCEEDED: "Το κλειδί API έφτασε το όριο χρήσης του",
	KEY_NOT_RECOVERABLE: "Το κλειδί API δεν μπορεί να ανακτηθεί",
	EXPIRES_IN_IS_TOO_SMALL:
		"Το expiresIn είναι μικρότερο από την προκαθορισμένη ελάχιστη τιμή.",
	EXPIRES_IN_IS_TOO_LARGE:
		"Το expiresIn είναι μεγαλύτερο από την προκαθορισμένη μέγιστη τιμή.",
	INVALID_REMAINING: "Το υπόλοιπο είναι είτε πολύ μεγάλο είτε πολύ μικρό.",
	INVALID_PREFIX_LENGTH:
		"Το μήκος του προθέματος είναι είτε πολύ μεγάλο είτε πολύ μικρό.",
	INVALID_NAME_LENGTH:
		"Το μήκος του ονόματος είναι είτε πολύ μεγάλο είτε πολύ μικρό.",
	METADATA_DISABLED: "Τα μεταδεδομένα είναι απενεργοποιημένα.",
	RATE_LIMIT_EXCEEDED: "Ξεπεράστηκε το όριο αιτημάτων.",
	RATE_LIMITED: "Ξεπεράστηκε το όριο αιτημάτων.",
	NO_VALUES_TO_UPDATE: "Δεν υπάρχουν τιμές για ενημέρωση.",
	KEY_DISABLED_EXPIRATION:
		"Οι προσαρμοσμένες τιμές λήξης κλειδιών είναι απενεργοποιημένες.",
	INVALID_API_KEY: "Το κλειδί API δεν είναι έγκυρο.",
	INVALID_USER_ID_FROM_API_KEY:
		"Το αναγνωριστικό χρήστη από το κλειδί API δεν είναι έγκυρο.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"Το αναγνωριστικό αναφοράς από το κλειδί API δεν είναι έγκυρο.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Ο getter του κλειδιού API επέστρεψε μη έγκυρο τύπο κλειδιού. Αναμενόταν string.",
	SERVER_ONLY_PROPERTY:
		"Η ιδιότητα που προσπαθείτε να ορίσετε ορίζεται μόνο από το στιγμιότυπο auth του διακομιστή.",
	FAILED_TO_UPDATE_API_KEY: "Το κλειδί API δεν ενημερώθηκε",
	NAME_REQUIRED: "Το όνομα του κλειδιού API είναι υποχρεωτικό.",
	ORGANIZATION_ID_REQUIRED:
		"Το ID του οργανισμού είναι υποχρεωτικό για κλειδιά API που ανήκουν σε οργανισμό.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Δεν είστε μέλος του οργανισμού στον οποίο ανήκει αυτό το κλειδί API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Δεν έχετε δικαίωμα να εκτελέσετε αυτή την ενέργεια σε κλειδιά API του οργανισμού.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Δεν βρέθηκαν προεπιλεγμένες ρυθμίσεις api-key.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Το πρόσθετο organization είναι υποχρεωτικό για κλειδιά API που ανήκουν σε οργανισμό. Εγκαταστήστε και ρυθμίστε το πρόσθετο organization.",
	// CIBA plugin
	INVALID_SCOPE: "Το scope που ζητήθηκε πρέπει να περιλαμβάνει το 'openid'",
	RESOURCE_DROPS_OPENID:
		"Οι πόροι που ζητήθηκαν δεν επιτρέπουν το scope 'openid'",
	UNAPPROVED_RESOURCE: "Ο πόρος που ζητήθηκε δεν εγκρίθηκε για αυτό το αίτημα",
	INVALID_BINDING_MESSAGE: "Το binding_message πρέπει να είναι απλό κείμενο",
	UNKNOWN_USER_ID: "Δεν βρέθηκε ο χρήστης που προσδιορίζει η υπόδειξη",
	EXACTLY_ONE_HINT:
		"Απαιτείται ακριβώς ένα από τα login_hint, id_token_hint ή login_hint_token",
	UNSUPPORTED_HINT: "Υποστηρίζεται μόνο το login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Ο πελάτης δεν είναι καταχωρισμένος για τρόπο παράδοσης που υποστηρίζει αυτός ο διακομιστής",
	NOTIFICATION_TOKEN_REQUIRED:
		"Το client_notification_token είναι υποχρεωτικό για παράδοση με ping",
	INVALID_AUTH_REQ_ID:
		"Το auth_req_id δεν είναι έγκυρο ή έχει ήδη χρησιμοποιηθεί",
	EXPIRED_AUTH_REQ_ID: "Το auth_req_id έληξε",
	UNKNOWN_REQUEST:
		"Αυτό το αίτημα σύνδεσης δεν είναι έγκυρο, έχει λήξει ή στάλθηκε σε άλλον λογαριασμό",
	SCOPE_NOT_REQUESTED:
		"Τα εγκεκριμένα scopes πρέπει να περιλαμβάνονται στα scopes που ζητήθηκαν",
	INVALID_AUTHORIZATION_DETAILS:
		"Τα authorization_details έχουν εσφαλμένη μορφή, μη υποστηριζόμενο τύπο ή δεν είναι έγκυρα για τον τύπο τους",
	AUTHORIZATION_DETAILS_ON_POLL:
		"Το authorization_details δεν γίνεται δεκτό στα αιτήματα ελέγχου προς το endpoint διακριτικών",
	INVALID_ACTOR:
		"Ο actor για αυτό το αίτημα δεν είναι έγκυρο act claim κατά το RFC 8693",
	UNSUPPORTED_ACR:
		'Το acr, ή το "0" όταν δεν δηλώνεται κανένα, δεν περιλαμβάνεται στο acrValuesSupported του παρόχου',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Η ενιαία αποσύνδεση δεν είναι ενεργοποιημένη",
	INVALID_LOGOUT_RESPONSE: "Το LogoutResponse δεν είναι έγκυρο",
	INVALID_LOGOUT_REQUEST: "Το LogoutRequest δεν είναι έγκυρο",
	LOGOUT_FAILED_AT_IDP: "Η αποσύνδεση απέτυχε στον IdP",
	IDP_SLO_NOT_SUPPORTED: "Ο IdP δεν υποστηρίζει υπηρεσία ενιαίας αποσύνδεσης",
	SAML_PROVIDER_NOT_FOUND: "Δεν βρέθηκε ο πάροχος SAML",
	CERT_SOURCE_MISSING:
		"Το samlConfig απαιτεί είτε πιστοποιητικό υπογραφής (cert ή idpMetadata.cert) είτε έγγραφο XML στο idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Ο τομέας έχει ήδη επαληθευτεί",
	IDENTIFIER_TOO_LONG:
		"Το αναγνωριστικό επαλήθευσης υπερβαίνει το όριο των 63 χαρακτήρων μιας ετικέτας DNS",
	NO_PENDING_VERIFICATION: "Δεν υπάρχει επαλήθευση τομέα σε εκκρεμότητα",
	DOMAIN_VERIFICATION_FAILED:
		"Δεν ήταν δυνατή η επαλήθευση της κυριότητας του τομέα. Δοκιμάστε ξανά αργότερα",
	INVALID_DOMAIN: "Μη έγκυρος τομέας",
	SSO_PROVIDER_CHANGED:
		"Ο πάροχος SSO άλλαξε ενώ το αίτημα ήταν σε εξέλιξη. Φορτώστε ξανά τον πάροχο και δοκιμάστε πάλι",
	SSO_PROVIDER_MUTATION_REJECTED: "Η αλλαγή του παρόχου SSO δεν επιτρέπεται",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Τα μεταδεδομένα του παρόχου υπηρεσίας SAML πρέπει να απαιτούν υπογεγραμμένα assertions",
	SAML_INVALID_SP_METADATA: "Μη έγκυρα μεταδεδομένα παρόχου υπηρεσίας SAML",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"Η εγγραφή παρόχων SSO είναι απενεργοποιημένη",
	SSO_PROVIDER_LIMIT_REACHED: "Έχετε φτάσει τον μέγιστο αριθμό παρόχων SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Δεν είστε μέλος του οργανισμού",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Πρέπει να είστε ιδιοκτήτης ή διαχειριστής του οργανισμού για να εγγράψετε παρόχους SSO",
	SSO_PROVIDER_ID_RESERVED:
		"Αυτό το αναγνωριστικό παρόχου είναι δεσμευμένο και δεν μπορεί να χρησιμοποιηθεί για πάροχο SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Υπάρχει ήδη πάροχος SSO με αυτό το αναγνωριστικό",
	SSO_PROVIDER_NOT_FOUND: "Δεν βρέθηκε ο πάροχος SSO",
	SSO_DOMAIN_NOT_VERIFIED: "Ο τομέας του παρόχου δεν έχει επαληθευτεί",
	SSO_INVALID_PROVIDER: "Μη έγκυρος πάροχος SSO",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Αυτός ο πάροχος SSO βρίσκεται σε ιδιωτικό δίκτυο και δεν μπορεί να χρησιμοποιηθεί",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Αυτός ο πάροχος SSO έχει μια διεύθυνση που δεν βρίσκεται στη λίστα των επιτρεπόμενων διευθύνσεων",
	SSO_PROVIDER_ACCESS_DENIED: "Δεν έχετε πρόσβαση σε αυτόν τον πάροχο",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Τα πεδία ταυτότητας του παρόχου SSO δεν μπορούν να αλλάξουν όσο υπάρχουν συνδεδεμένοι λογαριασμοί",
	MISSING_USER_INFO:
		"Ο πάροχος ταυτότητας δεν έστειλε αναγνωριστικό χρήστη ή διεύθυνση email",
	SSO_PROFILE_MAPPING_FAILED: "Δεν ήταν δυνατή η αντιστοίχιση του προφίλ SSO",
	SSO_USER_RESOLUTION_FAILED: "Δεν ήταν δυνατός ο προσδιορισμός του χρήστη SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"Το SIWE getNonce πρέπει να επιστρέφει nonce ERC-4361: 8–250 αλφαριθμητικοί χαρακτήρες.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Μη εξουσιοδοτημένο: Το μήνυμα SIWE δεν αντιστοιχεί στο αναμενόμενο nonce, τομέα, διεύθυνση ή chain ID",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Μη εξουσιοδοτημένο: Μη έγκυρο ή ληγμένο nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Μη εξουσιοδοτημένο: Το μήνυμα SIWE έχει λήξει",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Μη εξουσιοδοτημένο: Το μήνυμα SIWE δεν είναι ακόμη έγκυρο",
	// DBSC plugin
	INVALID_REGISTRATION: "Μη έγκυρη καταχώριση συνεδρίας δεμένης με συσκευή",
	SESSION_ALREADY_BOUND: "Η συνεδρία είναι ήδη δεμένη με μια συσκευή",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "Το OpsisID δεν ήταν προσβάσιμο ή απέρριψε το αίτημα",
	WEBHOOK_NOT_CONFIGURED: "Δεν έχει οριστεί μυστικό webhook του OpsisID",
	INVALID_WEBHOOK_SIGNATURE:
		"Η υπογραφή του webhook του OpsisID δεν είναι έγκυρη",
	// Agent auth plugin
	INVALID_REQUEST:
		"Η αίτηση δεν έχει σωστή μορφή, της λείπουν υποχρεωτικά πεδία ή έχει μη έγκυρους τύπους παραμέτρων",
	INVALID_JWT:
		"Το JWT δεν είναι έγκυρο, έχει λήξει ή η υπογραφή του δεν επαληθεύτηκε",
	AGENT_REVOKED: "Ο agent έχει ανακληθεί",
	GRANT_REVOKED: "Η εκχώρηση της δυνατότητας έχει ανακληθεί",
	AGENT_EXPIRED: "Η σύνδεση του agent έληξε",
	ABSOLUTE_LIFETIME_EXCEEDED: "Η μέγιστη διάρκεια ζωής του agent έχει παρέλθει",
	AGENT_PENDING: "Ο agent περιμένει ακόμη έγκριση",
	AGENT_REJECTED: "Η καταχώριση του agent απορρίφθηκε",
	AGENT_CLAIMED: "Ο agent έχει διεκδικηθεί και δεν είναι πλέον ενεργός",
	AGENT_NOT_EXPIRED: "Ο agent δεν βρίσκεται σε κατάσταση λήξης",
	HOST_REVOKED: "Ο host έχει ανακληθεί",
	HOST_PENDING: "Ο host περιμένει ακόμη έγκριση",
	UNAUTHORIZED: "Δεν έχετε δικαίωμα για αυτή την ενέργεια",
	INTERNAL_ERROR: "Ο διακομιστής δεν μπόρεσε να ολοκληρώσει την αίτηση",
	UNSUPPORTED_MODE:
		"Ο ζητούμενος τρόπος λειτουργίας δεν υποστηρίζεται από αυτόν τον διακομιστή",
	UNSUPPORTED_ALGORITHM:
		"Ο αλγόριθμος του κλειδιού δεν ανήκει στους αλγορίθμους που υποστηρίζει ο διακομιστής",
	INVALID_CAPABILITIES:
		"Ένα ή περισσότερα ονόματα των ζητούμενων δυνατοτήτων δεν υπάρχουν ή είναι αποκλεισμένα",
	AGENT_EXISTS: "Υπάρχει ήδη καταχωρισμένος agent με αυτό το δημόσιο κλειδί",
	ALREADY_GRANTED: "Όλες οι ζητούμενες δυνατότητες έχουν ήδη εκχωρηθεί",
	CAPABILITY_NOT_GRANTED:
		"Ο agent δεν έχει ενεργή εκχώρηση για αυτή τη δυνατότητα",
	LIMIT_EXCEEDED:
		"Η αίτηση υπερβαίνει τα όρια του agent για αυτή τη δυνατότητα",
	CAPABILITY_BLOCKED:
		"Μία ή περισσότερες από τις ζητούμενες δυνατότητες είναι αποκλεισμένες από την πολιτική του διακομιστή",
	AGENT_NOT_FOUND: "Δεν βρέθηκε ο agent",
	HOST_NOT_FOUND: "Δεν βρέθηκε ο host",
	INVALID_PUBLIC_KEY:
		"Το δημόσιο κλειδί δεν είναι έγκυρο ή δεν έχει σωστή μορφή",
	JWT_REPLAY: "Το JWT έχει ήδη χρησιμοποιηθεί",
	REQUEST_BINDING_MISMATCH: "Η δέσμευση της αίτησης δεν αντιστοιχεί στο JWT",
	HOST_EXPIRED: "Ο host έχει λήξει",
	HOST_ALREADY_LINKED: "Ο host είναι ήδη συνδεδεμένος με άλλον χρήστη",
	HOST_KEY_PROOF_REQUIRED:
		"Αυτό το τελικό σημείο απαιτεί απόδειξη κλειδιού του host (ένα host-key-proof+jwt υπογεγραμμένο με το κλειδί) για να καταχωρίσει ένα κλειδί host. Αναβαθμίστε τα @entro-auth/agent και @entro-auth/agent-cli, που τη στέλνουν.",
	HOST_KEY_PROOF_INVALID:
		"Η απόδειξη κλειδιού του host δεν είναι έγκυρη, έχει λήξει, έχει ήδη χρησιμοποιηθεί ή δεν είναι δεσμευμένη σε αυτή την αίτηση",
	HOST_NOT_PENDING_ENROLLMENT:
		"Ο host δεν βρίσκεται σε κατάσταση εκκρεμούς εγγραφής",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Η δυναμική καταχώριση hosts είναι απενεργοποιημένη. Ενεργοποιήστε την περνώντας `allowDynamicHostRegistration: true` στο `agentAuth({...})` ή προεγγράψτε τον host σας μέσω `POST /host/create` + `POST /host/enroll`. Δείτε https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Το διακριτικό εγγραφής δεν είναι έγκυρο",
	ENROLLMENT_TOKEN_EXPIRED: "Το διακριτικό εγγραφής έληξε",
	CAPABILITY_REQUEST_NOT_FOUND: "Δεν βρέθηκε η αίτηση δυνατότητας",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Η αίτηση δυνατότητας έχει ήδη διεκπεραιωθεί",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Η αίτηση δυνατότητας δεν ανήκει σε αυτόν τον χρήστη",
	FRESH_SESSION_REQUIRED:
		"Αυτή η ενέργεια απαιτεί πρόσφατη ταυτοποίηση. Συνδεθείτε ξανά και δοκιμάστε πάλι.",
	CAPABILITY_DENIED: "Η αίτηση δυνατότητας απορρίφθηκε",
	AGENT_LIMIT_REACHED:
		"Έχει συμπληρωθεί ο μέγιστος αριθμός ενεργών agents ανά χρήστη",
	AUTONOMOUS_OWNER_REQUIRED:
		"Οι αυτόνομοι agents απαιτούν τον προσδιορισμό ενός κατόχου",
	CIBA_NOT_FOUND: "Δεν βρέθηκε η αίτηση ταυτοποίησης CIBA",
	CIBA_EXPIRED: "Η αίτηση ταυτοποίησης CIBA έληξε",
	CIBA_ALREADY_RESOLVED: "Η αίτηση ταυτοποίησης CIBA έχει ήδη διεκπεραιωθεί",
	CIBA_SLOW_DOWN: "Πολύ συχνοί έλεγχοι, μειώστε τον ρυθμό",
	UNKNOWN_CAPABILITIES:
		"Ένα ή περισσότερα ονόματα δυνατοτήτων δεν αναγνωρίζονται",
	CAPABILITY_NOT_FOUND: "Η δυνατότητα δεν υπάρχει",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Αυτός ο διακομιστής απαιτεί ταυτοποίηση για την εμφάνιση των δυνατοτήτων. Συνδέστε πρώτα έναν agent και δοκιμάστε ξανά με το JWT του agent.",
	CONSTRAINT_VIOLATED:
		"Παραβιάστηκαν ένας ή περισσότεροι περιορισμοί της δυνατότητας",
	EXECUTE_NOT_CONFIGURED:
		"Ο διακομιστής δεν έχει ρυθμίσει χειριστή εκτέλεσης δυνατοτήτων",
	UNKNOWN_CONSTRAINT_OPERATOR:
		"Ο περιορισμός περιέχει έναν μη αναγνωρισμένο τελεστή",
	APPROVAL_EXPIRED: "Η αίτηση έγκρισης έληξε",
	WEBAUTHN_NOT_ENROLLED:
		"Δεν υπάρχουν καταχωρισμένα κλειδιά πρόσβασης. Καταχωρίστε ένα κλειδί πρόσβασης πριν εγκρίνετε δυνατότητες που απαιτούν απόδειξη φυσικής παρουσίας.",
	WEBAUTHN_REQUIRED:
		"Αυτή η έγκριση απαιτεί απόδειξη φυσικής παρουσίας. Ολοκληρώστε την πρόκληση WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Η επαλήθευση WebAuthn απέτυχε",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Άγνωστος πάροχος υπηρεσιών SAML",
	ACS_URL_NOT_ALLOWED:
		"Το AssertionConsumerServiceURL δεν είναι καταχωρισμένο για αυτόν τον πάροχο υπηρεσιών",
	IDP_INITIATED_NOT_ALLOWED:
		"Αυτή η εφαρμογή δεν δέχεται σύνδεση που ξεκινά από τον πάροχο ταυτότητας",
	INVALID_SAML_REQUEST: "Μη έγκυρο αίτημα SAML",
	UNSIGNED_SAML_REQUEST:
		"Αυτός ο πάροχος υπηρεσιών απαιτεί υπογεγραμμένα AuthnRequests",
	DUPLICATE_REQUEST_ID:
		"Αυτό το AuthnRequest έχει ήδη υποβληθεί σε επεξεργασία",
	RELAY_STATE_TOO_LONG: "Το RelayState υπερβαίνει το επιτρεπόμενο μήκος",
	PENDING_REQUEST_NOT_FOUND:
		"Το αίτημα σύνδεσης SAML έληξε ή έχει ήδη χρησιμοποιηθεί",
	ACCOUNT_INACTIVE: "Ο λογαριασμός σας δεν είναι ενεργός",
	SESSION_NOT_ALLOWED:
		"Αυτό το είδος συνεδρίας δεν μπορεί να χρησιμοποιηθεί για σύνδεση σε άλλες εφαρμογές",
	REAUTHENTICATION_REQUIRED: "Αυτή η εφαρμογή απαιτεί να συνδεθείτε ξανά",
	LOGOUT_NOT_SUPPORTED:
		"Αυτή η εφαρμογή δεν έχει ρυθμιστεί για ενιαία αποσύνδεση",
	LOGOUT_STATE_NOT_FOUND: "Η αποσύνδεση έληξε ή έχει ήδη ολοκληρωθεί",
	INVALID_RETURN_TO:
		"Η διεύθυνση επιστροφής μετά την αποσύνδεση δεν επιτρέπεται",
	REGISTRY_NOT_ALLOWED:
		"Δεν επιτρέπεται να διαχειρίζεστε παρόχους υπηρεσιών SAML",
	INVALID_SERVICE_PROVIDER: "Μη έγκυρη ρύθμιση παρόχου υπηρεσιών",
	SERVICE_PROVIDER_EXISTS:
		"Υπάρχει ήδη πάροχος υπηρεσιών με αυτό το id ή entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Ο πάροχος υπηρεσιών δεν βρέθηκε",
	SERVICE_PROVIDER_IN_CODE:
		"Αυτός ο πάροχος υπηρεσιών ορίζεται στον κώδικα και δεν μπορεί να διαχειριστεί εδώ",
	INVALID_TENANT: "Μη έγκυρος μισθωτής",
	TENANT_EXISTS:
		"Αυτός ο οργανισμός είναι ήδη μισθωτής ή το κλειδί μισθωτή χρησιμοποιείται",
	TENANT_NOT_FOUND: "Ο μισθωτής δεν βρέθηκε",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Αυτός ο μισθωτής έχει ακόμη παρόχους υπηρεσιών· αφαιρέστε τους πρώτα",
	TENANT_KEY_RETIRED:
		"Αυτό το κλειδί μισθωτή ανήκε σε διαγραμμένο μισθωτή και δεν μπορεί να χρησιμοποιηθεί ξανά",
	INVALID_TENANT_SIGNING_KEY: "Μη έγκυρο κλειδί υπογραφής",
	TENANT_SIGNING_KEY_EXISTS:
		"Αυτός ο μισθωτής έχει ήδη επόμενο κλειδί υπογραφής· ενεργοποιήστε το πρώτα",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Αυτός ο μισθωτής δεν έχει κλειδί υπογραφής σε αυτή την κατάσταση",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Το επόμενο κλειδί υπογραφής δεν έχει δημοσιευτεί αρκετό καιρό ώστε να ενεργοποιηθεί",
	INVALID_SIGNING_KEY: "Μη έγκυρο κλειδί υπογραφής",
	SIGNING_KEY_EXISTS:
		"Υπάρχει ήδη επόμενο κλειδί υπογραφής· ενεργοποιήστε το πρώτα",
	SIGNING_KEY_NOT_FOUND: "Δεν υπάρχει κλειδί υπογραφής σε αυτή την κατάσταση",
	SIGNING_KEY_TOO_NEW:
		"Το επόμενο κλειδί υπογραφής δεν έχει δημοσιευτεί αρκετό καιρό ώστε να ενεργοποιηθεί",
};
