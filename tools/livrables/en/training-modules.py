"""Generates the training modules (deliverable D4: training material, draft version before the pilot) - English version.

Usage:  python tools/livrables/en/training-modules.py [output.docx]
Default: docs/livrables/D4-training-modules.en.docx
Relies on the demonstration environment (tools/livrables/demo/creer-environnement-demo.sh) and on the user
guide; the rules come from the governance manual (POS-01 to POS-10).
Dependency: pip install python-docx
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
CAPTURES = os.path.join(RACINE, 'docs', 'livrables', 'captures-guide')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-training-modules.en.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    'Training modules',
    'Session plans, exercises, check questions and validation criteria, by user profile',
    'LMASC-D4-FOR-EN', 'Version 0.10 (draft, before pilot) — 22/11/2026',
    'Draft — to be validated by the steering committee; translation of the French original',
    langue='en',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Principles')
L.p("Training is **mandatory before login credentials are handed over** (procedure POS-07 of the governance manual) and is repeated after each major update of the platform or of the data model. It is organised by the **Technical Secretariat** for national and regional profiles, and by the **regional focal point** for districts and health areas, using materials validated by the steering committee: this document is the basis for them.")
L.puces([
    "**One module per profile**, preceded by a common module. A person attends the common module and the one for their profile.",
    "**Practice first**: every module has participants work on the platform in a **demonstration environment** populated with fictitious agents, never on the real register.",
    "**Validation**: a person is declared trained if they pass the exercises and score at least **80 %** on the check questions; the result is first noted on the attendance sheet (annex B), then recorded in the **platform's Training log** (one line per person, with their email address): the platform refuses to create the account as long as no validated training appears there, except for a justified waiver by the administrator (POS-05, POS-07).",
    "**Groups of at most 15 people**, at most two people per workstation, one facilitator and one assistant.",
])
L.tableau([
    ['Module', 'Audience', 'Duration', 'Materials'],
    ['M0 — Common', 'All profiles', '1 h 30', "User guide, parts 2 and 3"],
    ["M1 — Health area head", "Contributors (health areas)", '3 h', "Guide, part 4"],
    ['M2 — District management team', 'District management teams', '3 h', "Guide, part 5"],
    ['M3 — Regional focal point', 'DRSP', '1 h 30', "Guide, part 6"],
    ['M4 — National manager', 'DOSTS (manager, coordination)', '4 h', "Guide, part 7; procedures manual"],
    ['M5 — Quality control and read-only access', 'Quality controllers (CIS), partners', '1 h 30', "Guide, parts 8 and 9"],
    ['M6 — System administrator', 'IT unit', '3 h', "Administrator manual"],
], largeurs=(4.6, 5.1, 1.8, 4.8), taille=9)

L.h2("Preparing the demonstration environment")
L.puces([
    "The script `tools/livrables/demo/creer-environnement-demo.sh` creates a demonstration database (`chwml_demo`), an API on port 3011 and one account per profile (`admin.demo`, `systeme.demo`, `region.demo`, `district.demo`, `aire.demo`, `controle.demo`, `partenaire.demo`, all under `@exemple.cm`). Passwords are handed out by the facilitator on the day of the training, never written in the materials.",
    "Then import a file of fictitious agents (`tools/import/generer-fichiers-test.py`) with the `admin.demo` account: a few thousand records at various validation steps are enough.",
    "The `aire.demo` account is limited to one health area, `district.demo` to one district, `region.demo` to one region: participants see that everyone sees only their own territory.",
    "**Before the session**: check that every workstation opens the platform, and prepare at least one record to correct, one submitted record, one registered record and one confirmed record in the demonstration territories.",
])


def module(code, titre, public, duree, prerequis, objectifs, deroule, exercices, questions, validation):
    L.saut()  # each module starts on a new page: it can be distributed and printed separately
    L.h1(f'{code} — {titre}')
    L.tableau([
        ['Audience', public],
        ['Duration', duree],
        ['Prerequisites', prerequis],
    ], entete=False, largeurs=(3.2, 13.1), taille=9)
    L.h2('Objectives')
    L.p("By the end of the module, the person is able to:")
    L.puces(objectifs)
    L.h2('Session outline')
    L.tableau([['Duration', 'Sequence']] + deroule, largeurs=(2.2, 14.1), taille=9)
    L.h2('Practical exercises (demonstration environment)')
    L.puces(exercices, numerotees=True)
    L.h2('Check questions')
    L.tableau([['Question', 'Expected answer']] + questions, largeurs=(8.2, 8.1), taille=9)
    L.p(f"**Validation**: {validation}")


# ---------------------------------------------------------------------------
module('M0', 'Common module', 'All profiles', '1 h 30',
       "A connected workstation, a demonstration account for the profile.",
       [
           "log in, change their password and log out;",
           "read the menu and understand why it varies by profile;",
           "explain the four-level validation chain and the statuses of a record;",
           "search and filter records in the register of their territory;",
           "work offline and synchronise;",
           "protect personal data and report a problem.",
       ],
       [
           ['10 min', "Why a national register: objectives, who sees what, territories (guide 1 and 2.2)."],
           ['15 min', "Logging in, first login, password, 8-hour session length (guide 2.1) — demonstration then practice."],
           ['20 min', "The record and the validation chain: Draft, Submitted to district, Registered (district), Confirmed (region), Validated (DOSTS), To correct; who acts at each step (guide 3.1) — diagram on the board."],
           ['20 min', "Searching and filtering the register; opening a record and its tabs (guide 3.2) — practice."],
           ['15 min', "Offline: work area, queue, synchronisation; what requires a connection (guide 2.3) — demonstration."],
           ['10 min', "Data confidentiality, audit trails, reporting problems (guide 3.4 and 11)."],
       ],
       [
           "Log in with the demonstration account for the profile; locate the menu, the language and the connection status.",
           "Search for an agent by name, then by ASCp code; filter on a region and a validation step.",
           "Open a record and go through the five tabs, including History.",
           "Open a restricted screen (by its address) and read the message “You do not have access to this screen.”",
           "On the Sync screen, locate the last synchronisation and the queue.",
       ],
       [
           ["How many levels does the validation chain have?", "Four: entry at the health area, district, region, DOSTS. No step can be skipped."],
           ["A record is “To correct”: what does its author see?", "A red banner with the reason for rejection; they correct it, then submit it again."],
           ["Why does a user not see the records of another area?", "They see only the records of their territory (area, district or region depending on their role)."],
           ["How long does a session last?", "8 hours; after that, log in again (what was entered on the device is kept)."],
           ["Name two actions that require a connection.", "Validating or rejecting a record; exporting; viewing the history."],
           ["What should you do if you suspect a data leak?", "Report it immediately to the help desk and to your line manager."],
       ],
       "exercises passed and at least 5 correct answers out of 6.")

module('M1', "Health area head", "Contributors (health area head role)", '3 h',
       "Module M0 validated; `aire.demo` demonstration account.",
       [
           "register a new agent in five steps and submit the record to the district;",
           "correct a rejected record based on the reason given;",
           "report a change in an agent's status within the 30-day deadline;",
           "modify an already validated record through a change request;",
           "enter data offline, then synchronise.",
       ],
       [
           ['20 min', "Reminder of the health area head's role and of the responsibilities in procedure POS-01 (procedures manual)."],
           ['50 min', "Entering a new agent: the five steps, mandatory fields, reference data lists, the photo, the categories (guide 4.1) — demonstration then guided entry."],
           ['20 min', "Submitting to the district; following the step of one's records in the register."],
           ['30 min', "Correcting a rejected record: reading the reason, correcting, submitting again (guide 4.2)."],
           ['30 min', "Status change and validated record: the change request, the reason, following up requests (guide 3.3 and 4.3; POS-02)."],
           ['30 min', "Offline entry and synchronisation: saving the area, entering a record without a network, synchronising (guide 2.3)."],
       ],
       [
           "Enter a complete fictitious agent (name, birth, contacts, category, region, district, area, occupation) and save: the record is in Draft.",
           "Submit the record to the district and check its new status in the register.",
           "Open the prepared “To correct” record: read the reason, correct the information, save, submit again.",
           "On a validated record, change a phone number with a reason: note that a request is created and find it in “Change requests”.",
           "Cut the browser's network, enter a record (it carries the “To sync” tag), restore the network and synchronise.",
       ],
       [
           ["Which button sends the record to the district?", "“Submit to district”."],
           ["Within what time frame is the death or departure of an agent reported?", "No later than 30 days afterwards (POS-02)."],
           ["What happens when a validated record is modified?", "The modification becomes a change request, reviewed before being applied; a reason must be given."],
           ["Can a record already submitted to the district be modified?", "No: while it is under validation, only the district, region or DOSTS can do so."],
           ["Where are the region, district and health area chosen?", "In lists fed by the geographic reference data: they are selected, not typed in."],
           ["What should you do if the district does not process a submitted record?", "Follow up with the district: it has 10 working days (POS-01)."],
       ],
       "exercises 1 to 4 passed without help and at least 5 correct answers out of 6.")

module('M2', 'District management team', 'District management teams', '3 h',
       "Module M0 validated; `district.demo` demonstration account.",
       [
           "find the records submitted by the areas and review them;",
           "register a correct record, reject an incorrect record with a usable reason;",
           "review a change request;",
           "handle a pair of duplicates (merge or dismiss);",
           "read the indicators of their district.",
       ],
       [
           ['20 min', "Role of the ECD in the validation chain, 10-working-day deadline (POS-01), authorisation to register in the absence of the health area head."],
           ['50 min', "Reviewing submitted records: “Submitted to district” filter, re-reading the tabs, Register or Reject (guide 5.1)."],
           ['30 min', "Writing a good reason for rejection: precise, verifiable, actionable — examples and counter-examples."],
           ['30 min', "Change requests: reading the current value and the requested value, accepting or refusing (guide 5.2; POS-02)."],
           ['30 min', "Duplicates: running a scan, comparing, merging or dismissing (guide 5.3; POS-03)."],
           ['20 min', "District dashboard and exports."],
       ],
       [
           "Filter the register on the “Submitted to district” step and open a record; re-read its tabs.",
           "Register a correct record; reject another with a precise reason; check the effect on the health area head's side.",
           "Review a change request: accept it, then refuse another giving a reason for the refusal.",
           "Run a duplicate scan; compare two records of a pair; dismiss one pair and merge another (demonstration records).",
           "Read the district dashboard and click an indicator to open the matching list.",
       ],
       [
           ["What happens when you click “Reject”?", "The record goes back to its author as “To correct” with the reason entered (3 characters minimum)."],
           ["What is the ECD's deadline to process a submitted record?", "10 working days (POS-01)."],
           ["Which step follows registration by the district?", "Confirmation by the region."],
           ["When is a pair of duplicates dismissed?", "When the two records concern two different people."],
           ["Must a refusal of a change request be justified?", "Yes."],
           ["Does an ECD see the records of other districts?", "No: only their own district."],
       ],
       "exercises 1 to 4 passed and at least 5 correct answers out of 6.")

module('M3', 'Regional focal point', 'Regional focal points (DRSP)', '1 h 30',
       "Module M0 validated; `region.demo` demonstration account.",
       [
           "confirm or reject the records registered by the districts of their region;",
           "review change requests;",
           "read the regional indicators and the maps.",
       ],
       [
           ['15 min', "Role of the region, third step of the chain; relationship with the districts and the DOSTS."],
           ['30 min', "Confirm or reject: “Registered (district)” filter, re-reading, decision, reason (guide 6.1)."],
           ['20 min', "Change requests of the region and duplicates in read-only mode (guide 6.2)."],
           ['25 min', "Analytics dashboards and maps: reading and commenting on the region's indicators (guide 7.5)."],
       ],
       [
           "Filter on the “Registered (district)” step and confirm a record; reject another with a reason.",
           "Review a change request of the region.",
           "Open the analytics screen and locate three indicators of the region (headcount, training, supervision).",
       ],
       [
           ["What does “Confirm” do?", "It passes the record to the DOSTS for final validation."],
           ["Can a focal point give a record its definitive validation?", "No: final validation is done by the DOSTS."],
           ["Where is the distribution of the region's agents shown?", "On the dashboard and on the analytics screen."],
           ["Can a focal point merge duplicates?", "No, they view them; merging is done by the district or the DOSTS."],
       ],
       "exercises passed and at least 3 correct answers out of 4.")

module('M4', 'National manager', 'DOSTS: manager, coordination, data quality officer', '4 h',
       "Module M0 validated; `admin.demo` demonstration account.",
       [
           "give a record its final validation or rejection;",
           "prepare and launch a bulk import, starting with the simulation;",
           "create an account with its role and territory, reset a password, deactivate an account;",
           "modify the record form and set attribute governance;",
           "read the audit log, the dashboards and the maps.",
       ],
       [
           ['20 min', "The role of the DOSTS: final validation, responsibilities in the governance manual."],
           ['30 min', "Validating or rejecting a confirmed record; going through the steps without skipping any (guide 7.1)."],
           ['60 min', "Bulk import: template, mode, simulation, reading the report, real import, history (guide 7.2)."],
           ['50 min', "Accounts, roles and territories: creation, mandatory territory, reset, deactivation; approval from the line manager and prior training (guide 7.3; POS-05, POS-07)."],
           ['40 min', "Collection tool and attribute governance: adding a field, versions, Direct, Approval, Forbidden regimes (guide 7.4; POS-04)."],
           ['40 min', "Audit log, dashboards and maps (guide 7.5)."],
       ],
       [
           "Validate a “Confirmed (region)” record; reject another with a reason.",
           "Download the import template, prepare a small fictitious file of a few rows with a deliberate error, **simulate** the import, read the rejected rows, correct and simulate again.",
           "Create a health area head account: note that the territory is required; then create a district account; reset a password; deactivate an account.",
           "Add a field to the form, then deactivate it; view the version history.",
           "In the audit log, find the account creation and the validation done during the session.",
       ],
       [
           ["Can a record that has not been confirmed by the region be validated?", "No: no step can be skipped, not even by the national manager."],
           ["Why simulate before importing?", "The simulation checks and counts the rows without writing anything; it shows the rejections before the real import."],
           ["What becomes of an imported record?", "A draft, which follows the validation chain (except with the “Mark the records as validated” option)."],
           ["What happens if a district account is created without a territory?", "The platform refuses: without a territory, the account would see the whole country."],
           ["What becomes of a deactivated form field?", "It disappears from the form; its data is kept."],
           ["Before creating an account, what must you have?", "The request from the line manager and the validation of the person's training (POS-05, POS-07)."],
       ],
       "exercises passed without help and at least 5 correct answers out of 6.")

module('M5', 'Quality control and read-only access', 'Quality controllers (CIS) and read-only users (partners)', '1 h 30',
       "Module M0 validated; `controle.demo` and `partenaire.demo` demonstration accounts.",
       [
           "read the dashboards, the completeness indicators and the maps;",
           "(controller) view the full register, probable duplicates and the audit log;",
           "(partner) understand that only aggregated data is accessible.",
       ],
       [
           ['15 min', "Roles: quality control (read access to the whole register, audit) and read-only (aggregated data, no names)."],
           ['30 min', "Dashboards and indicators: reading, definitions, filters by geographic level (guide 7.5)."],
           ['20 min', "Coverage maps by health area and district."],
           ['25 min', "Controller: register, completeness (identifier, GPS, enrolment, supervision), duplicates, audit log; preparing the annual audit (POS-10)."],
       ],
       [
           "Open the dashboard, then the analytics screen; locate the completeness rates of the key variables.",
           "Open the coverage map and change the geographic level.",
           "(Controller) find, in the register, the records of a district without GPS coordinates; view the audit log.",
           "(Partner) open a restricted screen and read the access denied message.",
       ],
       [
           ["What does a read-only user see?", "The dashboards, the analytics screen and the maps: aggregated data."],
           ["Can a quality controller modify a record?", "No: they view and check."],
           ["Where can you see who modified a record?", "In the History tab of the record and in the audit log."],
           ["What does the annual audit cross-check?", "Active status, workplace, contact details and GPS against the physical and supervision registers and the ECD's verification (POS-10)."],
       ],
       "exercises passed and at least 3 correct answers out of 4.")

module('M6', 'System administrator', 'IT unit', '3 h',
       "A demonstration server; command-line access; administrator manual.",
       [
           "install the platform and create the first administrators;",
           "back up, check a backup and restore;",
           "read the operations probe and apply a troubleshooting sheet;",
           "update the platform and roll back;",
           "create an account with its territory and check for missing territories.",
       ],
       [
           ['30 min', "Architecture, secrets, installing the stack (administrator manual, parts 2 to 4)."],
           ['40 min', "Accounts and territories: creation, check query, locked account (parts 6 and 11.3)."],
           ['40 min', "Backup, monthly check, restoration (part 9) — practice."],
           ['30 min', "Monitoring: probe, log, availability for the month (part 10)."],
           ['30 min', "Update and rollback; incidents and major incident report (parts 8 and 11)."],
           ['10 min', "Monthly maintenance reports (deliverable D8)."],
       ],
       [
           "On the demonstration server, run a backup, check its fingerprint, then restore it into the disposable database with `restaurer.sh --verifier`.",
           "Create an administrator with `seed:admin`, then a health area head on the Users screen; run the territory check query.",
           "Deliberately stop the API: read the probe alert, apply the troubleshooting sheet, restore service.",
           "Generate the month's availability block from a supplied probe log.",
       ],
       [
           ["What does a full backup contain?", "The database and the agents' photos, with their fingerprints."],
           ["What does `restaurer.sh --verifier` do?", "It restores into a disposable database, counts the agents, then deletes it: the live database is not touched."],
           ["What is the trap of a district account created without a territory?", "It sees the records of the whole country; the platform now refuses this, but older accounts are checked by query."],
           ["Why create at least two administrators?", "An administrator cannot reset their own password."],
           ["What should you do before an update?", "Back up and note the deployed version."],
       ],
       "exercises passed without help and at least 4 correct answers out of 5.")

# ---------------------------------------------------------------------------
L.h1('Annex A. Practical organisation')
L.tableau([
    ['Before', 'During', 'After'],
    ["Register the participants and their profile; check the demonstration environment and the accounts; print the part of the guide for the profile; prepare the demonstration records at each step; book a room with a network (and plan an offline exercise).",
     "Present the objectives; alternate demonstration and practice; have the check questions answered without help; note the difficulties encountered (they feed the maintenance reports).",
     "Mark the questions; record the results in the platform's Training log (“Training log” screen); inform the administrator of the people validated; plan a make-up session for the others; collect the questions for the frequently asked questions."],
], largeurs=(5.4, 5.4, 5.5), taille=9)
L.h1("Annex B. Attendance sheet")
L.p("To be kept by the organiser: it proves attendance and results. The results are then transferred to the platform's Training log, which the administrator and the platform check before creating an account (POS-05, POS-07).")
L.tableau([
    ['Surname and first name', 'Structure', 'Profile', 'Module(s)', 'Date', 'Present (signature)', 'Exercises passed', 'Score (%)', 'Validated (yes / no)', 'Trainer'],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', '', '', ''],
], largeurs=(2.6, 1.8, 1.4, 1.4, 1.3, 1.6, 1.5, 1.2, 1.5, 1.5), taille=7.5)
L.p("A person who has not been validated may retake the questions and the exercises; the training is repeated in full after a major update.", italique=True)

L.enregistrer(SORTIE)
print('Written:', SORTIE)
