"""Generates the user guide by profile (deliverable D4, provisional version before the pilot) - English version.

Usage:  python tools/livrables/en/user-guide.py [output.docx]
Default: docs/livrables/D4-user-guide.en.docx
Screenshots come from docs/livrables/captures-guide-en/ (English interface, FICTITIOUS agents; same file names as captures-guide/).
Dependency: pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
CAPTURES = os.path.join(RACINE, 'docs', 'livrables', 'captures-guide-en')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-user-guide.en.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    'User guide',
    'Using the LMASC platform according to your profile: entering, validating, monitoring and analysing the register of community health workers',
    'LMASC-D4-UTI-EN', 'Version 0.10 (draft, before pilot) — 22/11/2026',
    'Draft — to be validated by the DOSTS; translation of the French original',
    langue='en',
)


def fig(nom, legende, largeur=15.8):
    L.image(os.path.join(CAPTURES, nom + '.png'), largeur, legende)


L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. How to read this guide')
L.p("The LMASC platform is the national register of community health workers (CHWs). Each person sees only what their profile allows. This guide therefore has a common part that everyone reads (parts 2 and 3), then **one part per profile**. The screenshots were taken in a demonstration environment: the names, numbers and places of agents that appear in them are fictitious.")
L.tableau([
    ['You are…', 'Read', 'What you mainly do'],
    ['Contributor (health area head)', 'Parts 2, 3 and 4', "Enter the records of the CHWs in your health area, submit them to the district, correct them."],
    ['District (district management team)', 'Parts 2, 3 and 5', "Review the records submitted by the health areas, register or reject them, handle change requests and duplicates."],
    ['Regional focal point (DRSP)', 'Parts 2, 3 and 6', "Confirm the records registered by the districts of the region, follow the indicators."],
    ['National manager (DOSTS)', 'Parts 2, 3 and 7', "Give records their final validation, import agents in bulk, manage accounts, the form and governance."],
    ['Quality controller (CIS)', 'Parts 2, 3 and 8', "Consult the whole register, check quality, read the audit log."],
    ['Read-only user (partner)', 'Parts 2 and 9', "Consult the dashboards and maps (aggregated data)."],
    ['System administrator (CI, the IT unit)', 'Part 10', "See the administrator manual."],
], largeurs=(5, 3, 8.3))
L.encadre('Need help?', "See part 11: what to do if something goes wrong, and how to contact the help desk.", couleur='E8F5EE')

# ---------------------------------------------------------------------------
L.h1('2. Getting started')
L.h2('2.1 Logging in')
L.puces([
    "Open the platform address in a recent browser (Chrome, Edge or Firefox).",
    "Enter your email address and your password, then click “Sign in”.",
    "**The very first time you log in**, the platform asks you to replace the temporary password you received: enter the current password, then the new one (twice). Choose a long password that only you know.",
], numerotees=True)
fig('01-connexion', 'Login screen')
L.p("Your session stays open for **8 hours**; after that, the platform asks you to log in again (what you had entered on the device is kept). After several wrong passwords in a row, the account is locked for a few minutes: wait a quarter of an hour or ask your administrator to reset the password.")
L.h2('2.2 Finding your way around the screen')
L.puces([
    "**Menu on the left**: it shows only the screens for your profile. A screen that is not in the menu is not accessible: if you open its address by hand, the platform displays “You do not have access to this screen.”",
    "**Top right**: the connection status (“Online” or “Offline”), the language (FR / EN) and your name, with the code of your role.",
    "**Your territory**: you see only the records of your health area, your district or your region depending on your profile, never those of another territory.",
])
fig('aire-01-menu-registre', "Menu of a health area head: CHW Register and Change requests")
L.h2('2.3 Working without a connection')
L.p("The register also works **offline** for consultation and data entry, which is useful in the field when the network is down. Everything you enter is kept on the device, then sent automatically as soon as the network returns (the “To sync” tag marks these records).")
L.puces([
    "Before leaving without a network, open the **Sync** screen: choose your work area (region, department, district), then “Save the area and download”. Only the records that have been downloaded remain available without a network.",
    "When the network returns, “Synchronise now” sends the queue. The Sync screen shows the last synchronisation, the number of records on the device and what is waiting to be sent.",
    "**Some actions require a connection**: validating or rejecting a record, exporting, viewing the history.",
])
fig('aire-10-synchronisation', "Sync screen: status, offline work area and queue")

# ---------------------------------------------------------------------------
L.h1('3. What everyone needs to know')
L.h2("3.1 A worker's record and its life cycle")
L.p("Each CHW has a **record**: identity, contacts, location, track record, training, supervision, funding. A record goes through a **four-level validation chain**, which guarantees that it is reviewed before it becomes final. **No step can be skipped**, whatever the profile.")
L.tableau([
    ['Status shown', 'What it means', 'Who acts next', 'Action'],
    ['Draft', "Record entered, not yet sent", "Health area head (or district)", '“Submit to district”'],
    ['Submitted to district', "Sent, awaiting review by the district", "District management team", '“Register” or “Reject”'],
    ['Registered (district)', "Reviewed by the district, awaiting the region", "Regional focal point", '“Confirm” or “Reject”'],
    ['Confirmed (region)', "Confirmed by the region, awaiting the DOSTS", "National manager", '“Validate” or “Reject”'],
    ['Validated (DOSTS)', "Final record", "No one directly", "Any change goes through a request (3.3)"],
    ['To correct', "Rejected with a reason; goes back to its author", "Author of the record", "Correct, then “Submit to district” again"],
], largeurs=(3.3, 5.2, 3.9, 3.9), taille=9)
L.p("As long as a record is going through validation, **its author can no longer edit it**: only the district, the region or the DOSTS can. A rejection must always say **what needs to be corrected** (3 characters minimum): the author sees the reason in red at the top of the record.")
L.h2('3.2 Searching and filtering the register')
L.p("The **CHW Register** screen lists the records of your territory, most recent first.")
L.puces([
    "**Search**: type a name or an ASCp code (example `ASC-2026-094013`) in the bar.",
    "**Quick filters** above the list: region, sex, age group, status.",
    "**More filters**: department, health district, health area, education level, category, contract, capacity-building need, validation step, registration date…",
    "**Sort**: sort by one or more criteria (region, name, code…).",
    "**Export**: downloads the filtered list (connection required). Exports contain personal data: see 3.4.",
])
fig('district-04-filtres', "CHW Register with the detailed filters open")
L.h2("3.3 Changing an already validated record: the change request")
L.p("A validated record can no longer be edited directly. If a piece of information has to change (new phone number, new status…), open the record, click **Edit**, change the value and **explain the reason** (“Reason for the request” field): the platform creates a **change request** instead of changing the record. A manager then reviews it: if it is accepted, the value is applied; if it is rejected, it is not (a rejection always comes with a reason). You follow your requests in the **Change requests** screen (statuses: Submitted, Under review, Accepted, Rejected) and can edit a request as long as it has not been reviewed.")
L.h2('3.4 Protecting the data')
L.puces([
    "Records contain **personal data** (national ID number, phone number, photo). Share them only with authorised people, and not through unprotected messaging.",
    "Never share your password; do not leave your session open on a shared computer (log out).",
    "Every creation, change, validation or merge is **traced** with your name and the time.",
])

# ---------------------------------------------------------------------------
L.h1('4. Contributor (health area head)')
L.p("You are the authority entitled to register a CHW in your health area; in your absence, the district head can do so. You see the records of your health area.")
fig('aire-02-registre', "Register of a health area head: the records of their health area")
L.h2('4.1 Registering a new agent')
L.puces([
    "In **CHW Register**, click “New ASCp”.",
    "Fill in the form in **five steps**, using “Next” and “Previous”. Fields marked with an asterisk are mandatory (the full name, the region of residence). The lists (region, district, health area…) come from the reference data: you choose from them, you do not type them.",
    "At the last step, click “Save”: the record is created as a **Draft**.",
    "Open the record and click “**Submit to district**” to send it for review.",
], numerotees=True)
L.tableau([
    ['Step', 'Content'],
    ['1. Identification', "Personal details, contacts, photo, CHW categories (ASCp, ACCRA, community relay, etc.)."],
    ['2. Location', "Region, department, district, subdivision, commune, health area, neighbourhood; assigned health facility; area of intervention; home position."],
    ['3. Background', "Education level, profession, place of work, computer and language skills."],
    ['4. Training', "Enrolment year, modules completed, equipment and supplies received, capacity-building needs."],
    ['5. Monitoring & funding', "Agent status, supervision, contract and incentive, activities carried out, difficulties encountered."],
], largeurs=(4, 12.3), taille=9)
fig('aire-05-saisie-etape1', "Entry form, step 1 of 5: identification")
fig('aire-06-saisie-etape2', "Step 2: location (lists taken from the geographic reference data)")
L.p("The platform **checks the entry rules** (formats, possible duplicates) and flags errors before saving. If the network is down, the record is kept on the device and sent later (2.3).")
L.h2('4.2 Correcting a rejected record')
L.p("A record rejected by the district appears with the “**To correct**” tag and a red banner showing the **reason for rejection**. Click “Edit”, correct what is requested, save, then click “Submit to district” again: the record goes back for a new review.")
fig('aire-03-fiche-a-corriger', "Record to correct: the reason for rejection is shown in red")
L.h2('4.3 Following your records and reporting a change')
L.puces([
    "The tag on each record in the register shows its step (Draft, Submitted, Registered, Confirmed, Validated).",
    "A change in an agent's situation (inactivity, death, departure) is reported **within 30 days at most** (procedure POS-02 of the governance manual): change the status in the record; if it is validated, the change goes through a request (3.3) with the justification and, if possible, a supporting document.",
    "The district has **10 working days** to ask for corrections or register the record (POS-01): if a record stays “Submitted” longer than that, remind your district.",
])
L.h2('4.4 What you cannot do')
L.p("Validate, confirm or register a record; import files; see the records of other health areas; edit a record that is going through validation. These actions belong to other profiles.")

# ---------------------------------------------------------------------------
L.h1('5. District (district management team)')
L.p("You see the records of your district. Your central role is the **review** of the records submitted by the health areas.")
fig('district-01-tableau-de-bord', "Dashboard of a district: figures for its territory")
L.h2('5.1 Reviewing a submitted record')
L.puces([
    "In **CHW Register**, filter on the validation step “Submitted to district” (More filters) to see the records to process.",
    "Open the record and read it through (tabs Identification, Background, Training, Monitoring & Funding).",
    "If it is correct: click “**Register**” then confirm. The record moves on to the Region step.",
    "If it is incorrect: click “**Reject**”, write precisely what needs to be corrected, then confirm. The record goes back to its author with your reason.",
], numerotees=True)
fig('district-02-fiche-soumise', "Submitted record: the district can Register, Reject or Edit")
L.p("You have **10 working days** to process a submitted record (POS-01). You can also create and edit records yourself; if the health area head is absent, you can register a CHW in their place.")
L.h2('5.2 Handling change requests')
L.p("The **Change requests** screen lists the requests concerning the validated records of your district. Open a request with “Review”, compare the current value and the requested value, read the reason, then **accept** or **reject** (a rejection needs a reason).")
fig('district-05-demandes', "Change requests: filters by status and by type")
L.h2('5.3 Handling duplicates')
L.p("The **Duplicates** screen lists pairs of records that look alike (the “Matching criteria” column shows why). The “Run a scan” button looks for new cases. For each pair: **merge** the two records (if it is the same agent) or **dismiss** the pair (if they are two different people). A merge is traced in the audit log: compare the two records carefully before merging (procedure POS-03).")
fig('district-06-doublons', "Duplicates screen")

# ---------------------------------------------------------------------------
L.h1('6. Regional focal point (DRSP)')
L.p("You see the records of your region. You are the **third step** of the validation chain.")
L.h2('6.1 Confirming or rejecting a registered record')
L.puces([
    "In **CHW Register**, filter on the step “Registered (district)” to see the records registered by the districts of your region.",
    "Open the record: click “**Confirm**” if it is correct (it moves on to the DOSTS), or “**Reject**” stating the reason (it goes back to its author).",
], numerotees=True)
fig('region-02-fiche-enregistree', "Record registered by the district: the region can Confirm or Reject")
L.h2('6.2 Other screens')
L.puces([
    "**Dashboard** and **Analytics dashboards**: the indicators for your region (headcount, breakdown, coverage, training, supervision…); see part 7.5.",
    "**Change requests**: you can review, accept or reject the requests from your region.",
    "**Duplicates**: consultation of the queue; merging is done by the district or the DOSTS.",
    "**Training log**: you record in it the training sessions you organise for the districts and the health areas (POS-07), see 7.6.",
    "**Dashboard alert**: a yellow banner flags the records that have been waiting for a validation step for more than 10 working days; one click opens the list of these records in the register.",
])
fig('region-03-analytique', "Analytics dashboards")

# ---------------------------------------------------------------------------
L.h1('7. National manager (DOSTS)')
L.p("You see the whole register and have all the screens. Your own role: **final validation**, **bulk import**, management of **accounts**, of the **form** and of **governance**.")
L.h2('7.1 Giving a record its final validation')
L.p("A record at the “Confirmed (region)” step is waiting for your decision. Open the record: “**Validate**” makes it final; “**Reject**” sends it back to its author with your reason. You can carry out the previous steps yourself, but **one at a time**: no step can be skipped.")
fig('gest-02-fiche-confirmee', "Record confirmed by the region: the DOSTS can Validate or Reject")
L.h2('7.2 Importing agents in bulk')
L.p("The **Agent import** screen creates or updates records from an Excel or CSV file (60,000 rows and 30 MB at most).")
L.puces([
    "Download the **template** if needed, fill in the file (one row per agent; columns are recognised by their heading).",
    "Drag the file into the drop zone and choose the **mode**: “Create or update (repeatable)” (can be replayed without creating duplicates), “Create only” or “Update only”.",
    "Leave **“Simulate first”** switched on and click “Simulate the import”: the platform checks and counts the rows without writing anything, and flags the rejected rows and the warnings.",
    "Correct the file if necessary, then run the simulation again. When the result is satisfactory, switch the simulation off and run the real import. It continues in the background (allow 25 to 35 minutes for 38,000 rows); the screen shows the progress and keeps the history of imports.",
], numerotees=True)
fig('gest-04-import', "Agent import: file, mode and import history")
L.p("Imported records remain **drafts** and follow the validation chain, unless you tick “Mark the records as validated” (takeover of a base already validated by the DOSTS; option reserved for holders of the final validation permission). A validated record is no longer modified by an import. Make a backup before any real import (see the administrator manual) and read the details of the rules in the import documentation.")
L.h2('7.3 Accounts, roles and territories')
L.p("**Users** menu: create an account, reset a password, deactivate an account, add or remove a role. **For the region, district and health area roles, you must choose the territory** (“Role scope” field: region, then district, then health area): without a territory, the account would see the whole country, and the platform refuses to save it. The details and the security instructions are in the administrator manual (part 6); an account is created only after the person has been trained (POS-07) and at the request of their line manager (POS-05).")
L.p("**Training is checked at creation**: the platform looks in the Training log for a validated training for the email address entered, and refuses to create the account if there is none. Record the training first (7.6). In an exceptional case, the **“Waiver of the prior training (optional)”** field lets you create the account by justifying the decision (at least 15 characters); the waiver is written to the log.")
L.p("The Users screen shows the **last login** of each account. A red tag **“No login for over 90 days”** flags the active accounts that have not logged in for three months (an account that has never been used counts from its creation): filter on this tag every month, then keep the account with the manager's agreement or deactivate it (POS-05).")
fig('gest-06-creation-compte-territoire', "Creating an account: the territory is required for the Contributor (health area head) role")
L.h2('7.4 Collection tool and attribute governance')
L.puces([
    "**Collection tool**: add, edit or deactivate the fields and value lists of the record, without a developer. Each change creates a version that can be consulted (“Version history” tab). The base fields (identity, category, status, location, validation) are protected. Any request to change the form is approved beforehand by the steering committee (POS-04).",
    "**Attribute governance**: for each field, choose the change regime: “Direct” (editable without approval, even on a validated record), “Approval” (any change goes through a reviewed request) or “Forbidden”.",
])
fig('gest-08-outil-de-collecte', "Collection tool: added fields, base fields and version history")
L.h2("7.5 Dashboards, maps and audit log")
L.puces([
    "**Dashboard**: key figures (Total CHWs, Active CHWs, Validated records, Records to validate, Under contract, Capacity-building need), breakdown by region, by sex and by age; clicking an indicator opens the matching list.",
    "**Analytics dashboards**: detailed indicators (categories, contracts, data completeness, training by module, equipment, activities, supervision) with maps by region, department, subdivision or district.",
    "**Geospatial analysis**: CHW coverage maps by health area and by district.",
    "**Audit log**: who did what and when on accounts, roles and records; filters by entity, operation, user and period; “View” opens the detail of the operation.",
])
fig('gest-01-tableau-de-bord', "National dashboard, with the alert banner for records waiting for more than 10 working days")
fig('gest-10-audit', "Audit log")

# ---------------------------------------------------------------------------
L.h2('7.6 Training log and incident log')
L.p("Two registers of the governance manual are kept in the platform. The **Training log** is kept by the national manager and by the regional focal point, who record the training sessions in it; the system administrator, who creates the accounts, can consult it but not write in it, so that the check remains independent. The **Incident log** is kept by the national manager and by the system administrator. The quality controller consults both.")
L.p("**Training log (POS-07).** **Training log** menu, **Record a training** button: one row per person trained (name, **email address**, target profile, home structure if it is outside the MINSANTE, organiser, session date, modules completed, result “Validated” or “Not validated”). The address must be the one that will be used to create the account. The log cannot be edited: a mistake is corrected with a new row, and the person's **most recent row** is the one that counts (a “Not validated” row entered after a validation made by mistake cancels it).")
fig('gest-13-journal-formation', "Training log: one row per person trained; waivers appear in orange")
L.p("**Incident log (POS-08).** **Incident log** menu. The designated channel for reporting an incident is shown at the top of the screen (if it has not been set, a warning says so). For each incident reported:")
L.puces([
    "**Record an incident** (title, description, category, person who reported it, and **date and time the report was received**, which is the starting point of the deadlines): it receives a reference of the form INC-YYYY-NNNN (for example INC-2026-0007).",
    "**Acknowledge** it and classify it as **Critical** (data loss, unavailability, security breach) or **Standard**: the acknowledgement is due within 72 hours.",
    "**Hand over** to the platform provider if the IT unit cannot resolve it (also inform the national coordinator: the platform keeps no record of this), or **Resolve** it by noting the resolution: a critical incident must be resolved or handed over within 72 hours, a standard incident must be **resolved** within 5 days (a hand-over to the provider is not enough).",
    "The deadlines are shown for each incident and the **Late** tag appears in red as soon as a deadline is exceeded. After the quarterly governance meeting, **Mark reviewed**.",
], numerotees=True)
fig('gest-14-journal-incidents', "Incident log (demonstration data): deadlines in red when they are exceeded; here, no reporting channel has been set yet")
L.h1('8. Quality controller (CIS)')
L.p("You consult **the whole register** to check the quality of the data, without modifying it. Your menu: Dashboard, Analytics dashboards, Geospatial analysis, CHW Register, Change requests, Duplicates, Audit log, Training log and Incident log (the last two for consultation, to prepare the quarterly governance meeting).")
L.puces([
    "**CHW Register**: search and filters as in 3.2, with the identifying data visible for the check.",
    "**Duplicates**: consultation of the queue of probable duplicates and launching a scan; merging is done by the district or the DOSTS.",
    "**Audit log**: monitoring of operations (part 7.5).",
    "**Quality indicators**: the analytics screen contains the completeness rates of the key variables (unique identifier, GPS, enrolment year, supervision date).",
])
L.p("The annual audit of field data (POS-10) relies on these screens: cross-check the active status, place of work and contact details against the physical registers; discrepancies are corrected by the health area head concerned within 30 days, subject to validation by the district.")

# ---------------------------------------------------------------------------
L.h1('9. Read-only user (partner)')
L.p("You consult **aggregated data** (no data identifying individuals). Your menu: Dashboard, Analytics dashboards and Geospatial analysis. The other screens are not accessible to you.")
fig('lecture-01-tableau-de-bord', "Dashboard of a read-only user: three screens, no register of individual records")
L.p("If you open a restricted screen by mistake, the platform displays “You do not have access to this screen.”: this is normal. To obtain wider access, the request goes through the Technical Secretariat (data sharing, POS-06).")
fig('lecture-02-acces-refuse', "Restricted screen opened without the corresponding permission", largeur=11)

# ---------------------------------------------------------------------------
L.h1('10. System administrator')
L.p("The system administrator manages the technical accounts, the roles and the reference data, but has no access to records that identify individuals. They consult the **Training log** (without being able to write in it) and keep the **Incident log** (part 7.6) and monitor the accounts with no login for more than 90 days (part 7.3). Their procedures (installation, backup, monitoring, incidents) are in the **administrator manual**.")

# ---------------------------------------------------------------------------
L.h1('11. If something goes wrong')
L.tableau([
    ['Situation', 'What to do'],
    ["I cannot log in", "Check the address and the password. After several errors, wait a quarter of an hour. If the password is lost, ask the administrator to reset it."],
    ["The platform says “Your session has expired”", "Log in again: what was entered on the device is kept and will be sent."],
    ["I have no network", "Keep working: your entries are kept on the device. When the network returns, open the Sync screen and synchronise."],
    ["A button or a screen is missing", "Your profile does not have the right to it. If you think this is a mistake, ask your line manager to contact the administrator."],
    ["A record has been “Submitted to district” for a long time", "Remind the district (10 working day deadline). The dashboard flags with a yellow banner the records that have been waiting for more than 10 working days."],
    ["A new user's account is refused: “No validated training is recorded…”", "First record their training in the Training log, with the same email address (part 7.6)."],
    ["I see an unexpected result or an error", "Note the screen, the time and the message, take a screenshot, and report it to the help desk."],
    ["I suspect a security problem (account used by a third party, data leak)", "Report it to the help desk and to your manager **immediately**; in the event of a data breach, the district or the regional focal point notifies the Technical Secretariat within 24 hours."],
], largeurs=(5.5, 10.8))
L.p("**Help desk**: any incident (login failure, entry error, unexpected behaviour, security problem) is reported to the help desk through the designated channel: **[email address or ticketing system: to be filled in at delivery]**. The administrator acknowledges receipt within 72 hours (counted in calendar hours); a critical incident (data loss, platform unavailable, security breach) is resolved or handed over to the provider within 72 hours, a standard incident is resolved within 5 days (POS-08).")

# ---------------------------------------------------------------------------
L.h1('Annex. Short glossary')
L.tableau([
    ['Term', 'Meaning'],
    ['CHW', "Community health worker."],
    ['Record', "The file of a CHW in the register."],
    ['Health area / District / Region', "Health administrative divisions: the health area is the smallest unit, the district groups several of them, the region several districts."],
    ['DOSTS', "Directorate of the Ministry of Public Health responsible for the register: the national manager reports to it."],
    ['Validation chain', "The four levels a record goes through: entry at the health area, district, region, DOSTS."],
    ['Change request', "Request to change an already validated record, reviewed before being applied."],
    ['Duplicate', "Two records that probably concern the same person."],
    ['Draft', "Record saved but not yet submitted."],
    ['Synchronisation', "Sending to the server what was entered offline."],
    ['National ID', "National identity card."],
    ['POS', "Standard operating procedure of the governance manual (POS-01 to POS-10)."],
], largeurs=(4.5, 11.8), taille=9)

L.enregistrer(SORTIE)
print('Written:', SORTIE)
