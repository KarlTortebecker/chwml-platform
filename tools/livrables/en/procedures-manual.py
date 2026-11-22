"""Generates the procedures manual (standard operating procedures, deliverable D4, provisional version before the pilot) - English version.

Usage:  python tools/livrables/en/procedures-manual.py [output.docx]
Default: docs/livrables/D4-procedures-manual.en.docx
Source of the rules: LMASC governance manual (POS-01 to POS-10, docs/LMASC Gouvernance Suivi Evaluation dernière version.docx).
Dependency: pip install python-docx
"""
import os
import sys

DOSSIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(DOSSIER))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(DOSSIER, '..', '..', '..'))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-procedures-manual.en.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)

L = Livrable(
    'Procedures manual',
    "Standard operating procedures of the LMASC platform: use, governance and operation",
    'LMASC-D4-POS-EN', 'Version 0.10 (draft, before pilot) — 22/11/2026',
    'Draft — to be validated by the steering committee; translation of the French original',
    langue='en',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Purpose')
L.p("This manual describes, step by step, **how to do** in the LMASC platform what the governance manual decides: the standard operating procedures (POS-01 to POS-10). It does not replace the governance manual: it takes up its rules (responsible parties, deadlines) and states, for each one, the actions to take in the platform, the trace that remains and, where applicable, what the platform does not yet do. The detailed on-screen actions are in the **user guide**; installation and technical operation are in the **administrator manual**.")
L.encadre('Status.', "Draft version before the pilot. The rules cited are those of the governance manual in its latest version; the points where the platform does not yet cover a rule are gathered in part 4 and are to be decided with the DOSTS.")
L.h2('The procedures')
L.tableau([
    ['Code', 'Procedure', 'Responsible party', 'Deadline', 'Part'],
    ['POS-01', "Registration of a new CHW", "Health area head, then ECD, region, DOSTS", "ECD: 10 working days", '2.1'],
    ['POS-02', "Updating the status of a CHW", "Health area head, then ECD", "30 days maximum after the change", '2.2'],
    ['POS-03', 'Deduplication', 'Technical Secretariat, ECD', "Ongoing", '2.3'],
    ['POS-04', "Data model change", "Technical Secretariat after agreement of the steering committee", "According to the committee's calendar", '2.4'],
    ['POS-05', 'User access management', "Administrator, at the request of the line manager", "5 working days; departure reported within 10 working days", '2.5'],
    ['POS-06', 'Data sharing request', "Technical Secretariat, steering committee, IT unit", "Committee: 30 calendar days", '2.6'],
    ['POS-07', 'Training of new users', "Technical Secretariat (national, regional); regional focal point (districts, health areas)", "Before credentials are handed over", '2.7'],
    ['POS-08', "Help desk and technical support", "Administrator (IT unit)", "Acknowledgement of receipt 72 working hours; critical 72 h; standard 5 days", '2.8'],
    ['POS-09', "API integration", "IT unit, steering committee", "Test of at least 15 days in pre-production", '2.9'],
    ['POS-10', 'Annual data audit', "Technical Secretariat, CIS, regional focal points", "Discrepancies corrected within 30 days", '2.10'],
    ['PT-01 to PT-05', "Technical operating procedures", "System administrator", "See part 3", '3'],
], largeurs=(1.9, 4.6, 4.4, 3.9, 1.5), taille=8.5)


def pos(code, titre, responsable, declencheur, delai, etapes, trace, ecart=None):
    L.h2(f'{code} — {titre}')
    L.tableau([
        ['Responsible party', responsable],
        ['Trigger', declencheur],
        ['Deadline', delai],
        ['Trace in the platform', trace],
    ], entete=False, largeurs=(3.8, 12.5), taille=9)
    L.puces(etapes, numerotees=True)
    if ecart:
        L.encadre('Gap with the platform.', ecart)


# ---------------------------------------------------------------------------
L.h1("2. Usage and governance procedures")
pos('POS-01', "Registration of a new CHW",
    "Health area head (data entry), district management team (review), regional focal point (confirmation), DOSTS (validation)",
    "A new agent works in the health area.",
    "The ECD has 10 working days to request corrections or to register.",
    [
        "The **health area head** enters the complete record (“New ASCp”, five steps, mandatory fields filled in). The platform checks the formats and flags possible duplicates before saving. The record is created as Draft.",
        "The health area head **submits** the record to the district (“Submit to district”).",
        "The **ECD** reviews the record. If correct: “Register”. If incorrect: “Reject” with a precise reason; the record goes back to its author (“To correct”), who corrects it and submits it again.",
        "The **regional focal point** confirms (“Confirm”) or rejects with a reason.",
        "The **DOSTS** validates (“Validate”) or rejects with a reason. The record is then final.",
    ],
    "Status of the record and reasons for rejection on the record; full history (who, what, when) in the History tab and in the Audit log. The **Dashboard** shows an alert (“records have been awaiting a validation step for over 10 working days”) that opens the list of these records in the CHW Register; the count starts from the date the record entered its current status (working days Monday to Friday, public holidays not deducted). The count applies to the three steps (district, region, DOSTS), whereas the manual sets the deadline only for the district; for records predating this version, it starts from their last modification.",
    "The manual provides for an **automatic reminder** for records not processed within the deadline: the platform does not send any in this version. Follow-up is done with the “Validation step” filter of the CHW Register (district: “Submitted to district”; region: “Registered (district)”; DOSTS: “Confirmed (region)”) and by a human reminder (part 4).")
pos('POS-02', "Updating the status of a CHW",
    "Health area head (reporting), district management team (review)",
    "An agent becomes inactive, dies or leaves their duties.",
    "Reporting no later than 30 days after the change.",
    [
        "The **health area head** opens the record and clicks “Edit”. They change the agent's **status** (Active, Inactive, Deceased) and fill in the effective date.",
        "If the record is **validated**, the change is not applied directly: it becomes a **change request**. The health area head explains the reason in the field provided and, if possible, attaches the reference of a supporting document.",
        "The **ECD reviews** the request in the “Change requests” screen: it accepts or rejects it (rejection with a stated reason).",
        "Once accepted, the value is applied; the previous status remains in the history.",
    ],
    "Change request (status Submitted, Under review, Accepted, Rejected); history of the record's values; no physical deletion.")
pos('POS-03', 'Deduplication',
    "Technical Secretariat (organisation), district management team (processing), quality controller (consultation)",
    "Ongoing: at each scan, and when a file is imported.",
    "Ongoing.",
    [
        "In the **Duplicates** screen, run a scan (“Run a scan”): the platform lists the pairs of records that look alike and shows the matching criteria.",
        "For each pair to be examined, **compare** the two records (identity, birth, telephone, national ID number, health area).",
        "If it is the same agent: **merge** (right of the ECD and the DOSTS). Otherwise: **dismiss** the pair so that it is no longer proposed.",
        "After a bulk import, run a scan again and process the new pairs.",
    ],
    "List of pairs (“To review” filter) and their outcome; merge logged in the Audit log.")
pos('POS-04', 'Data model change',
    "Technical Secretariat, after approval by the steering committee",
    "Need to add or remove a field of the record, or to change a list of values.",
    "According to the steering committee's calendar.",
    [
        "The requester sends their request **in writing** to the Technical Secretariat (field concerned, reason, list of values).",
        "The Technical Secretariat submits it to the **steering committee**; the agreement is recorded.",
        "After agreement, the national manager changes the form in the **Collection tool** screen (add, edit or deactivate a field or a list). A deactivated field disappears from the form but its data is kept.",
        "Each change **creates a version** of the form (“Version history” tab). To decide whether a field is edited directly or by request, adjust the regime in **Attribute governance**.",
        "Inform the users and organise a refresher (POS-07) if the change is significant.",
    ],
    "Time-stamped version of the form; regime of the attributes shown in the governance screen.")
pos('POS-05', 'User access management',
    "Administrator (creation, modification, suspension); line manager (request)",
    "Arrival, departure, change of post, prolonged inactivity, or replacement of a focal point.",
    "The administrator processes the request within 5 working days; the line manager reports a departure or a change of post within 10 working days.",
    [
        "The **line manager** sends the request to the administrator: national coordinator for national and regional profiles, district management team for district and health area profiles. For a structure not provided for in the governance framework, access is submitted to the technical committee.",
        "The administrator checks that the person's **training** is validated in the **Training log** (POS-07), then creates the account (Users screen): identity, temporary password, **role** and, for a region, district or health area role, the **territory**. The platform refuses the creation if no validated training is recorded for the email address entered; a **justified waiver**, also entered in the log with its justification, makes it possible to proceed anyway. The log is a **check, not proof**: anyone who can write in it (national manager, regional focal point) takes on responsibility, each line carries the name of its author, and the system administrator, who creates the accounts, cannot write in it.",
        "The administrator sends the credentials **directly to the user**; the user changes their password at the first login.",
        "Any change of **role or territory** is exclusively the administrator's responsibility.",
        "In case of departure, change of duties or inactivity, the administrator **deactivates** the account without delay, on official notification; in case of replacement of a focal point, they reset the password and transfer the account to the designated replacement.",
        "Every month, the administrator runs the **territory check query** (administrator manual, 6.3): it must return zero rows.",
        "Every month, they filter the Users screen on the red tag **“No login for over 90 days”** and deal with each flagged account together with the line manager: justified retention, or deactivation.",
    ],
    "Account, role, territory and dated assignments in the Users screen, with the **date of last login** and the flagging of inactive accounts; creation, modification and role assignment in the Audit log.",
    "The platform stores the **last** login of each account, but does not log every login in the Audit log. An account that has never logged in is counted from its creation date.")
pos('POS-06', 'Data sharing request',
    "Technical Secretariat (review), steering committee (decision), IT unit (implementation)",
    "An entity outside MINSANTE requests data beyond those of the public dashboard.",
    "The steering committee has 30 calendar days to approve, reject or request additional information.",
    [
        "The request states the **purpose**, the **data elements** required, the **intended use** and the **security measures** in place; the Technical Secretariat checks that it is complete.",
        "The steering committee decides within 30 calendar days.",
        "If the request is approved, the Technical Secretariat prepares a **data sharing agreement**, signed by both parties **before any transfer**.",
        "The IT unit configures the corresponding rights (read-only account, or aggregated export) and records the exchange in the interoperability register.",
    ],
    "Read-only role and territory configured by the administrator; agreement and decision kept outside the platform (register in part 5). The substantive rules are covered by the data governance policy (deliverable D5, DOSTS).")
pos('POS-07', 'Training of new users',
    "Technical Secretariat (national and regional profiles); regional focal point (districts and health areas)",
    "A person is to receive an account, or a significant update is being rolled out.",
    "Before credentials are handed over.",
    [
        "Organise a standardised training covering the workflows of the **profile** (user guide), data entry standards, data confidentiality and reporting to the help desk, with the materials validated by the steering committee.",
        "Record the **validation of each person's training** in the **Training log** screen (one line per person: email address, date, organiser, modules completed, result). The log cannot be edited: a mistake is corrected by a new line, and the person's most recent line prevails.",
        "The administrator creates the account only after this confirmation (POS-05): the platform checks it against the email address entered.",
        "After a significant update of the platform or of the data model, organise a **refresher session** for all active users.",
        "For a structure outside MINSANTE, the full training is provided by the Technical Secretariat, at the structure's expense.",
    ],
    "Training log of the platform (**Training log** screen, append-only); waivers of the prior training are entered there with their justification.",
    "**Refresher** sessions after a significant update are not access conditions: they are entered in the log like other training sessions, but the platform does not block an account whose user did not attend.")
pos('POS-08', "Help desk and technical support",
    "Administrator (IT unit); platform provider for incidents handed over",
    "A user encounters a login failure, a data entry error, unexpected behaviour or a suspected security problem.",
    "Acknowledgement of receipt within 72 working hours; critical incident resolved or handed over to the provider within 72 hours; standard incident resolved within 5 days.",
    [
        "The user reports the incident through the **designated channel** (email or ticketing system), stating the screen, the time and the error message (screenshot). The channel is displayed at the top of the **Incident log** screen; operations sets it with the variable `ASSISTANCE_CANAL`.",
        "The administrator **records** the incident in the log, then **acknowledges receipt** within 72 hours and classifies it: **critical** (data loss, platform unavailable, security breach) or **standard**.",
        "They resolve the incident, or **hand it over to the provider** (“Hand over” button, with the provider's name) and inform the national coordinator (outside the platform: the log keeps no trace of it) if the IT unit cannot resolve it.",
        "Every incident and its resolution remain in the **Incident log**; at the quarterly governance meeting, the incidents reviewed are marked using “Mark reviewed”.",
        "For a **major incident** (unavailability of four hours or more, or loss or exposure of personal data — proposed definition), the provider submits a report within 48 hours (PT-03).",
        "Every month, the provider submits the **maintenance report** (deliverable D8): tickets, deadlines, availability, incidents, versions, backups.",
    ],
    "Incident log of the platform (reference of the form INC-YYYY-NNNN, for example INC-2026-0007; acknowledgement and resolution deadlines, delays flagged); monthly maintenance reports, whose tickets can be extracted from the log.",
    "The log's deadlines are counted in **hours and calendar days** (72 h for the acknowledgement of receipt; 72 h for a critical incident; 5 days for a standard incident), as in the maintenance report: a stricter reading than the manual's “working hours”. To be confirmed (part 4). The log sends no alert: the delay is displayed on screen. For a critical incident, handing over to the provider counts as a deadline met (the earlier date between handover and resolution is used); for a standard incident, only the resolution counts. The deadline runs from the **date the report was received**, which the administrator enters: if it is entered later than the real date, delays are underestimated.")
pos('POS-09', "Management of API integration",
    "IT unit (assessment, configuration); steering committee (authorisation)",
    "A health information system requests an active connection with the platform.",
    "Test of at least 15 days in pre-production before go-live; annual review.",
    [
        "The requesting system sends a **technical integration request** to the IT unit: description of the system, flows, data elements, security protocols.",
        "The IT unit assesses feasibility and compliance with the HL7 FHIR and OpenHIE standards, then presents the request to the steering committee, which authorises it.",
        "After authorisation, the IT unit configures the connection and carries out a **test phase of at least 15 days** in pre-production, then validates before go-live.",
        "Every active connection is recorded in the **interoperability register** (activation date, system, scope of data) and reviewed every year.",
    ],
    "Connection variables (`MFL_*`) and synchronisation history with the MFL (administrator manual, 7.2); interoperability register outside the platform.")
pos('POS-10', 'Annual data audit',
    "Technical Secretariat (organisation), CIS (sample with the regional focal points), district management teams (verification)",
    "Once a year.",
    "Discrepancies are corrected within 30 days by the health area head concerned, subject to validation by the district.",
    [
        "The CIS selects a **representative sample of districts** with the regional focal points.",
        "For these districts, extract from the register the active status, place of work, contact details and GPS (filtered and exported register, completeness tables of the Analytics dashboards screen) and **cross-check** them against the physical registers, the supervision registers and direct verification by the district management team.",
        "Correct the discrepancies in the platform: direct edit of the record, or change request if the record is validated (3.3 of the guide).",
        "Compile the results in the **annual data quality report**, presented to the steering committee, which feeds the improvement plan for the following year.",
    ],
    "Corrected records and requests logged in the Audit log; annual report outside the platform.")

# ---------------------------------------------------------------------------
L.h1("3. Technical operating procedures")
L.p("These five procedures are intended for the system administrator. Each refers to the section of the **administrator manual** that gives the commands.")
L.tableau([
    ['Code', 'Procedure', 'When', 'Steps', 'Administrator manual'],
    ['PT-01', "Daily backup and verification", "Every day (automatic); verification every month", "1. Check the log of the day's backup (exit code 0). 2. Every month, restore a backup into the disposable database (`restaurer.sh --verifier`) and note the result. 3. Check the off-server copy.", '9.2 to 9.4'],
    ['PT-02', "Platform update", "At each delivery", "1. Back up. 2. Retrieve the version and rebuild. 3. Wait for the API, load the catalogue if needed. 4. Check (health, login). 5. Note the version deployed. In case of problems: roll back according to 8.3.", '8.2, 8.3'],
    ['PT-03', "Major incident", "Unavailability of four hours or more, loss or exposure of data", "1. Establish and note the time. 2. Apply the troubleshooting sheet. 3. Notify the DOSTS and the provider without delay. 4. Submit the major incident report within 48 hours.", '11.1, 11.2, 11.6'],
    ['PT-04', "Administrator account: creation and recovery", "Installation; locked account; departure of an administrator", "1. Create at least two administrators (`seed:admin`). 2. If locked out, reset with `ADMIN_REINITIALISER=oui`. 3. Record who did what and why.", '4.6, 11.3'],
    ['PT-05', "Disaster recovery", "Loss of the server or of the database", "1. Prepare a compliant server. 2. Reinstall the stack with the same secrets file. 3. Check the backup, then restore. 4. Check and inform the users of the date of the last backup restored.", '11.5, 9.5'],
], largeurs=(1.4, 3.2, 3, 6.2, 2.5), taille=8.5)

# ---------------------------------------------------------------------------
L.h1('4. Gaps and points to decide')
L.p("The governance manual provides for functions that the platform does not yet provide. In the meantime, here is the proposed workaround, and the decision to be taken.")
L.tableau([
    ['Governance manual rule', 'Platform situation', 'In the meantime', 'Decision / next step'],
    ["POS-01: reminder for records not processed within 10 working days", "On-screen alert on the Dashboard and CHW Register filter; no reminder email", "Each manager checks the Dashboard alert at least once a week and follows up the step concerned", "Retain the on-screen alert, or request reminder emails (requires a mail service)"],
    ["POS-05: flagging of accounts with no login for over 90 days", "Provided: last login and tag in the Users screen; not every login is logged in the Audit log", "Monthly review of the flagged accounts by the administrator with the line managers", "Decide whether every login should be logged in the Audit log"],
    ["POS-07: training log in the platform, which conditions account creation", "Provided: Training log screen; account creation is refused without validated training, except for a justified waiver entered in the log", "The Technical Secretariat and the regional focal points record each training", "Confirm that the justified waiver is accepted by governance, or remove it; decide whether the national manager may both record a training and create the account"],
    ["POS-08: incident log; acknowledgement of receipt within 72 working hours", "Provided: Incident log screen (classification, handover, resolution, quarterly review, delays). The reporting channel is displayed if it is filled in (variable `ASSISTANCE_CANAL`)", "No automatic email: the report arrives through the designated channel, the administrator records it", "Designate the channel (email address or ticketing tool) and its owner, then fill in `ASSISTANCE_CANAL`"],
    ["Deadlines in “working” days", "The maintenance report counts in hours and calendar days", "Stricter reading than the manual", "Confirm the convention (calendar or working, public holidays)"],
    ["POS-06: data sharing agreement", "No tool: the agreement is a document", "Register in part 5", "Agreement template provided by the governance policy (deliverable D5)"],
], largeurs=(4.2, 3.8, 4.4, 3.9), taille=8.5)

# ---------------------------------------------------------------------------
L.h1('5. Registers to be kept outside the platform')
L.p("Two registers of the manual, the **training log** (POS-07) and the **incident log** (POS-08), are kept in the platform (menu “Training log” and “Incident log”). Two other procedures rely on registers that the platform does not keep. Proposed columns for each (a shared workbook is enough).")
L.tableau([
    ['Register', 'Columns'],
    ["Interoperability register (POS-09)", "Connected system, activation date, flows and data elements, committee authorisation (date), test phase (dates, result), date of last annual review."],
    ["Data sharing requests (POS-06)", "Entity, date of request, purpose, data requested, committee decision (date, decision), signed agreement (date), rights configured (date, role, territory)."],
], largeurs=(4.6, 11.7), taille=9)

L.enregistrer(SORTIE)
print('Written:', SORTIE)
