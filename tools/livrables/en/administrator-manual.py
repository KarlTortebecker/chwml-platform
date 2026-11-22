"""Generates the administrator manual, English version (deliverable D4, provisional version before the pilot).

Usage:  python tools/livrables/en/administrator-manual.py [output.docx]
Default: docs/livrables/D4-administrator-manual.en.docx
Dependency: pip install python-docx
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from _docx import Livrable  # noqa: E402

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
SORTIE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RACINE, 'docs', 'livrables', 'D4-administrator-manual.en.docx')
os.makedirs(os.path.dirname(SORTIE), exist_ok=True)
DC = 'docker compose -f docker-compose.production.yml'

L = Livrable(
    'Administrator manual',
    'Installation, configuration, accounts, backup and restore, monitoring, incident recovery',
    'LMASC-D4-ADM-EN', 'Version 0.12 (draft, before pilot) — 22/11/2026',
    'Draft — to be validated by the DOSTS and the MINSANTE IT unit; translation of the French original',
    langue='en',
)
L.sommaire()

# ---------------------------------------------------------------------------
L.h1('1. Purpose and audience')
L.p("This manual is intended for the people who install, operate and maintain the LMASC platform (the national register of community health workers): the MINSANTE IT unit, the system administrator and the DOSTS national manager. It describes what they do, in the order in which they do it. The manuals for each user profile, the standard operating procedures and the training material are separate documents of the same deliverable D4.")
L.encadre('Status.', "Draft version, written before the pilot; this is the English version of the French original. The points that depend on the MINSANTE server (system, resources, off-site backups, certificate, access to the code) are marked “**to be confirmed**”; the known gaps between the application and what an operator expects are gathered in Annex C. Both will be settled with the IT unit before the final version handed over at delivery (D7).")
L.encadre('Two stacks.', "This manual describes the **production** stack (`docker/docker-compose.production.yml`). The shared test server uses `docker/docker-compose.server.yml` (same commands with this file name): it runs in development mode, with the API documentation open and an automatically managed database schema.", couleur='E8F5EE')
L.h2('Who does what')
L.tableau([
    ['Profile', 'Responsibilities covered by this manual'],
    ["System administrator (IT unit, role `ADMIN_SYSTEME`)", 'Server, installation, updates, backups, monitoring, technical accounts, roles and reference data.'],
    ['National manager (DOSTS, role `ADMIN_NATIONAL`)', "User accounts and roles, final validation, bulk import, collection tool (record form), attribute governance."],
    ['SNT Partners', "Initial installation, updates during the maintenance period, maintenance reports."],
], largeurs=(5.5, 10.8))

# ---------------------------------------------------------------------------
L.h1('2. Architecture and components')
L.p("The platform runs in three Docker containers orchestrated by Docker Compose.")
L.tableau([
    ['Container', 'Role', 'Details'],
    ['`chwml_web`', 'Interface and entry point', "nginx serves the application (single page) and relays `/api/` to the API. Published port: `8080` (`CHWML_WEB_PORT`), bound by default to `127.0.0.1` in production (`CHWML_WEB_BIND`, see 5.2)."],
    ['`chwml_api`', 'Application service', "NestJS (Node.js 22), compiled code, internal port `3000`, not published. Route prefix: `/api/v1`. The interactive documentation `/api/docs` is closed in production."],
    ['`chwml_postgres`', 'Database', "PostgreSQL 15 with PostGIS. No port published on the server. The schema is created and updated by the application's migrations."],
], largeurs=(3, 4, 9.3))
L.p("Two Docker volumes hold the data to protect: `chwml_pgdata` (the database) and `chwml_uploads` (the agents' photos, in `/app/uploads` of the API container). The code, for its part, is rebuilt from the repository.")
L.p("**User session**: an access token valid for 8 hours by default (`JWT_EXPIRY`), with no automatic renewal; after this time the user logs in again. Restarting the API does not log anyone out.")

# ---------------------------------------------------------------------------
L.h1('3. Server prerequisites')
L.tableau([
    ['Item', 'Proposed minimum', 'Status'],
    ['System', 'Recent 64-bit Linux (Ubuntu Server 22.04 LTS or later)', 'To be confirmed with the IT unit'],
    ['Docker', "Docker Engine 24 or later, Docker Compose v2 plugin; the operating account belongs to the `docker` group", 'To be confirmed: Docker allowed or not'],
    ['Processor / memory', '2 cores, 4 GB of memory', 'Proposal to be validated (load measurements to come)'],
    ['Disk', "50 GB free: the current database (38,000 agents) weighs about 150 MB once backed up; allow for growth, backups and Docker images", 'To be validated'],
    ['Network', "Inbound HTTPS access (443); outbound access to the npm registry while the images are built (otherwise images delivered already built) and to the MFL / OpenHIM once access is granted", 'To be confirmed'],
    ['Certificate', 'TLS certificate for the chosen domain name, installed on the server or on the MINSANTE reverse proxy', 'To be confirmed'],
    ['Access to the code', "The repository is private: the IT unit receives read access, or a versioned archive handed over with deliverable D7", 'To be agreed'],
], largeurs=(3.2, 8.8, 4.3))
L.p("The firewall must keep the database (5432) and API (3000) ports closed: the stack does not publish them. The web port is covered in 5.2.")

# ---------------------------------------------------------------------------
L.h1('4. Installation')
L.h2('4.1 Get the code')
L.code('''git clone <repository address provided by SNT Partners> chwml-platform
cd chwml-platform
git checkout dev      # no tagged version to date: reference branch to be agreed''')
L.h2('4.2 Create the secrets file')
L.p("In `docker/`, create a `.env` file (never versioned) next to `docker-compose.production.yml`. Use hexadecimal secrets: a database password containing `@ / : # % $` would break the connection address.")
L.code('''openssl rand -hex 32    # JWT_SECRET
openssl rand -hex 24    # DATABASE_PASSWORD''')
L.code('''DATABASE_NAME=chwml
DATABASE_USER=chwml
DATABASE_PASSWORD=<48 hexadecimal characters>
JWT_SECRET=<64 hexadecimal characters>
CORS_ORIGINS=https://<platform domain name>
CHWML_WEB_PORT=8080''')
L.code('chmod 600 docker/.env')
L.p("The operating scripts (`docker/scripts/`) read this same file to find the database name. The commands in this manual that write `-U chwml -d chwml` assume these names: replace them if `DATABASE_USER` or `DATABASE_NAME` are different.")
L.h2("4.3 Build, start and wait for the API")
L.code(f'''cd docker
{DC} up -d --build
PORT=$(grep -E '^CHWML_WEB_PORT=' .env | cut -d= -f2); PORT=${{PORT:-8080}}
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{{http_code}}' http://127.0.0.1:$PORT/api/v1/acces/menu)" = "401" ] && break; sleep 5
done
{DC} ps''')
L.p("The loop waits up to five minutes for the API to respond (`401` expected without a token). At the first start, the API **applies the migrations**: it creates the PostgreSQL extensions (PostGIS, fuzzy search), the 35 tables of the schema and the CHW code sequence. If the time limit is exceeded, read `" + DC + " logs api --tail 100`. The three containers must be “Up” (“healthy” once the health checks have passed).")
L.h2('4.4 Check the schema')
L.code('''docker exec chwml_postgres psql -U chwml -d chwml -At -c "SELECT name FROM migrations"
docker exec chwml_postgres psql -U chwml -d chwml -At -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"''')
L.p("Expected result: `ReferenceInitiale1700000000000`, `DerniereConnexion1763700000000`, `StatutDepuis1763800000000` and `RegistresGouvernance1795287857103`, then `37` (the 35 tables of the application, the migrations table and the PostGIS `spatial_ref_sys` table).")
L.h2('4.5 Load the catalogue (roles, permissions, menu, geography)')
L.code(f'''{DC} exec -T api npm run seed:catalogue''')
L.p("This command creates the roles, their permissions, the menu, the data-entry reference lists (training modules, contractual organisations…) and the geography (regions, departments, subdivisions, districts and health areas). It creates no account.")
L.encadre('Good to know.', "The catalogue **realigns the delivered roles** (permissions, label, description) with the version of the code, each time it is replayed, that is to say on any update that changes it. A permission added to or removed from a delivered role by hand may therefore disappear: for a need specific to your organisation, create a custom role (6.5). The same load also runs idempotent catch-up steps on the existing records (status of validated records, code prefix). `-- --force` forces a replay even if nothing has changed, and **then also overwrites the menu entries and locality names edited on screen**.")
L.h2('4.6 Create the first administrator')
L.p("Enter the lines **one by one** (do not paste the whole block into a terminal without bracketed paste: the next line would be read as the password).")
L.code(f'''read -rs -p "Temporary password (at least 12 characters): " ADMIN_PASSWORD; export ADMIN_PASSWORD; echo
{DC} exec -T \\
  -e ADMIN_EMAIL=firstname.lastname@example.cm -e ADMIN_PASSWORD \\
  -e ADMIN_NOM=Lastname -e ADMIN_PRENOM=Firstname \\
  api npm run seed:admin
unset ADMIN_PASSWORD''')
L.p("The password is entered without echo and passed through the environment: it appears neither in the shell history nor in the process list. The account receives the `ADMIN_NATIONAL` role (or another one with `-e ADMIN_ROLE=ADMIN_SYSTEME`). The password is temporary: the application asks for it to be changed at first login. If the address already exists, neither its password nor its roles are modified.")
L.p("**Create at least two administrators**, who are different people: an administrator account cannot reset its own password (see 11.3 for recovery).")
L.encadre("Do not use `npm run seed` in production.", "This command creates demonstration accounts with known passwords. It is reserved for development and test workstations.", couleur='FDECEC')
L.h2('4.7 Check locally')
L.tableau([
    ['Check', 'Command', 'Expected result'],
    ["API probe", '`curl http://127.0.0.1:8080/api/v1/health`', '`{"status":"ok", …}`'],
    ['Authentication required', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/v1/acces/menu`', '`401` (without a token)'],
    ['Interface', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/`', '`200`'],
    ['API documentation closed', '`curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/api/docs`', '`404`'],
], largeurs=(3.8, 7.5, 5))
L.p("Logging in from a browser and checking the certificate are done **after** HTTPS is set up (5.2).")

# ---------------------------------------------------------------------------
L.h1('5. Configuration')
L.h2("5.1 Environment variables (docker/.env)")
L.tableau([
    ['Variable', 'Role', 'Value / remark'],
    ['`DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`', 'PostgreSQL database', "Read by the stack and by the operating scripts. Read **only when the database is first created**: changing them afterwards does not change the existing account (see 11.4)."],
    ['`JWT_SECRET`', "Signing of access tokens", "64 hexadecimal characters. Changing it logs all users out."],
    ['`JWT_EXPIRY`', "Session duration", "`8h` by default (examples: `12h`, `30m`). No renewal: log in again when it expires."],
    ['`CORS_ORIGINS`', 'Allowed origins', "Public address(es) of the platform, separated by commas."],
    ['`CHWML_WEB_PORT`, `CHWML_WEB_BIND`', 'Port and binding address of the web container', "`8080` and `127.0.0.1` by default in production (see 5.2)."],
    ['`ASSISTANCE_CANAL`', "Designated channel for reporting an incident (POS-08)", "Email address or ticketing tool, as free text (example: `assistance@example.cm`). Displayed at the top of the Incident log screen; if empty, the screen warns that no channel is designated. Also to be communicated to users."],
    ['`SWAGGER_ENABLED`', "Interactive API documentation", "`false` in production. `true` to open it occasionally (then close it again)."],
    ['`NPM_STRICT_SSL`', "SSL verification of the npm registry at build time", "`true` by default. `false` only behind a proxy that intercepts TLS."],
    ['`MFL_BASE_URL`, `MFL_OPENHIM_USER`, `MFL_OPENHIM_PASSWORD`, `MFL_USER`, `MFL_PASSWORD`', "Access to the list of health facilities (MFL) behind the OpenHIM", "Empty until access is granted by the MINSANTE."],
    ['`MFL_TIMEOUT_MS`, `MFL_STATUT_VALIDATION`, `MFL_COORDONNEES`, `MFL_ATTRIBUTS_JSON`, `MFL_SYNC_INTERVALLE_HEURES`', 'MFL synchronisation settings', "Suitable default values; see `docs/mfl-tests-reels.md`."],
    ['`NODE_EXTRA_CA_CERTS`', "Internal certificate authority to reach the MFL", "To be set if the MFL uses an internal authority."],
], largeurs=(5, 4.6, 6.7))
L.p("After any change to `docker/.env`, recreate the containers concerned: `" + DC + " up -d`.")
L.p("Values set by the stack, not to be changed: `NODE_ENV=production`, `API_PREFIX=api/v1`.")
L.h2('5.2 Domain name, HTTPS and web port')
L.p("The web container speaks HTTP on port 8080. TLS encryption must be provided **in front of** it: MINSANTE reverse proxy, or nginx / Caddy on the server, relaying to `127.0.0.1:8080` and passing on `X-Forwarded-For` and `X-Forwarded-Proto`.")
L.puces([
    "By default, port 8080 is bound to `127.0.0.1`: it can only be reached from the server itself, hence by a TLS proxy installed on this server, and passwords cannot travel in clear text to `http://address:8080`.",
    "If the TLS proxy is **on another machine**, set `CHWML_WEB_BIND=0.0.0.0` and restrict access to port 8080 to the proxy's addresses only (rules in the `DOCKER-USER` chain): the system's ordinary firewall does not filter the ports published by Docker.",
])
L.p("**To be confirmed** with the IT unit: encryption solution, domain name, certificate and its renewal.")
L.h2('5.3 Settings screens')
L.puces([
    "**Attribute governance**: for each field of the record, the location or the health structure, choose whether it is edited directly, through a reviewed request, or not at all.",
    "**Collection tool** (reserved for holders of `FORMULAIRE_MANAGE`): add, edit or deactivate fields and value lists of the record; each change creates a version that can be consulted.",
])

# ---------------------------------------------------------------------------
L.h1('6. Managing accounts and roles')
L.h2('6.1 Principle')
L.p("A user receives one or more **roles**. Each role carries **permissions** (what one can do) and a **scope** (where: national, region, district, health area). A user sees and edits only the records within their scope.")
L.encadre("The territory is mandatory for bounded roles.", "A role assignment **without a territory is equivalent to national access**. The Users screen therefore requires the territory (region, district or health area) to be chosen for region, district and health-area roles, and the API refuses the assignment without one or with a territory of another type. Accounts created **before** this version, or directly in the database, may still lack one: spot them with the query in 6.3.", couleur='FFF7E0')
L.tableau([
    ['Role (code)', 'Label', 'Scope'],
    ['`ADMIN_NATIONAL`', 'National manager (DOSTS)', 'National'],
    ['`ADMIN_SYSTEME`', 'System administrator (CI)', 'National'],
    ['`POINT_FOCAL_REGIONAL`', 'Regional focal point (DRSP)', 'Region'],
    ['`EQUIPE_CADRE_DISTRICT`', 'District (district management team)', 'District'],
    ['`RESPONSABLE_FOSA`', "Contributor (health area head)", 'Health area'],
    ['`UNITE_SIS_AUDIT`', 'Quality controller (CIS)', 'National'],
    ['`PARTENAIRE_TECHNIQUE`', 'Read-only user (aggregated data)', 'Configurable'],
], largeurs=(4.8, 7.7, 3.8))
L.p("The `ADMIN_SYSTEME` role does not give access to the records, but it allows roles to be managed: a system administrator can therefore assign themselves a role that gives access to them. The assignment is recorded in the audit log.", italique=True)
L.h2('6.2 Create an account')
L.puces([
    "**Users** menu, “New user” button.",
    "Fill in the identity (last name, first name, email address) and the access: temporary password of at least 8 characters, role.",
    "For a region, district or health-area role, choose the **territory** (“Role scope” field: region, then district, then health area depending on the role): the form cannot be saved without it.",
    "Before saving, check that the person's training appears in the **Training log** (menu of the same name) for the same email address: otherwise the platform refuses the creation (POS-07). A **justified waiver** (field provided in the form, at least 15 characters) allows this to be bypassed; it is written to the log with its justification. The `ADMIN_SYSTEME` account cannot write to the log (it can only view it): trainings are recorded by the national manager or the regional focal point.",
    "Pass the temporary password on to the person through a secure channel. At first login, the application asks them to choose another one.",
], numerotees=True)
L.p("Permissions required: `USER_CREATE`, `USER_READ`, `ACCES_ROLE_ASSIGN`; to edit an account or reset a password: `USER_UPDATE` (national manager and system administrator). The obligation to change the password is enforced by the interface; the API, for its part, accepts the token obtained with the temporary password.")
L.p("**Inactive accounts (POS-05).** The Users screen shows the last login of each account and flags in red the active accounts with no login for more than 90 days; accounts created before this version have no login date and are counted from their creation. This date is stored at each successful login; the detail of each login is not recorded (Annex C, item 3).", italique=True)
L.h2('6.3 Territory of an existing account, and check')
L.p("To add a role to an account, or change its territory: **Users, “Manage roles”**, choose the role then its territory. An existing assignment cannot be edited: revoke the old one and add a new one.")
L.p("**Check to run after every account creation or role addition, and every month**: this query lists the accounts with a non-national role that have no territory (and therefore see the whole country). It must return zero rows.")
L.code('''docker exec -it chwml_postgres psql -U chwml -d chwml -c "
SELECT u.email, r.code FROM users u
  JOIN user_role_assignments a ON a.\\"userId\\" = u.id AND a.\\"dateFin\\" IS NULL
  JOIN roles r ON r.id = a.\\"roleId\\"
 WHERE r.\\"typePerimetre\\" <> 'NATIONAL' AND a.\\"perimetreLocaliteId\\" IS NULL;"''')
L.p("The `PARTENAIRE_TECHNIQUE` role (configurable scope) sees only aggregated data: it may appear in this list without being an anomaly. For an old account that lacks a territory, the fix goes through the screen (revoke the assignment, recreate it with its territory); as a last resort, from the database console: `UPDATE user_role_assignments SET \"perimetreLocaliteId\" = '<locality id>' WHERE …` after looking up the identifier with `SELECT id, type, nom FROM localites WHERE type = 'DISTRICT' AND nom = '…'` (this route is not recorded in the audit log: write it down).")
L.h2('6.4 Other operations on an account')
L.tableau([
    ['Operation', 'Where', 'Effect'],
    ["Edit the identity", 'Users, “Edit profile”', 'Updates last name, first name, address.'],
    ['Reset the password', 'Users, “Reset password”', "Sets a temporary password; the change is required at the next login."],
    ['Deactivate / reactivate', 'Users, status switch', "Blocks or restores login without deleting the account or its history."],
    ['Add or remove a role', 'Users, “Manage roles”', "Dated revocation: the history of assignments is kept."],
], largeurs=(4.5, 5.2, 6.6))
L.p("Safeguards: one cannot deactivate or reset one's own account; a role that is still assigned cannot be deleted. Passwords: 8 characters minimum, no other rule imposed by the application: requiring long passwords is an operating instruction. **Login attempts**: after 10 failures in 15 minutes on the same account (60 from the same address), the application replies “Too many login attempts”; the counters are held in memory and restart from zero when the API restarts.")
L.h2('6.5 Custom roles')
L.p("**Roles & Permissions** menu: create a role, choose its scope, tick its permissions (grouped by domain), enable the masking of sensitive fields. A deleted role must no longer be assigned. **For a need specific to your organisation, create a custom role rather than modifying a delivered role**: the delivered roles are realigned by the catalogue (4.5).")
L.h2('6.6 Matrix of roles and permissions')
L.p("State of the delivered code (`ROLE_PERMISSIONS_MATRIX`); ● = permission granted. The screens are reserved for holders of the corresponding permission: a user without it sees a “You do not have access to this screen” message if they open the address by hand.")
perms = [
    ('View records', 'ASCP_READ', 'ADPFU'),
    ('Create a record', 'ASCP_CREATE', 'ADF'),
    ('Edit a record', 'ASCP_UPDATE', 'ADF'),
    ('Submit to the district (step 1)', 'ASCP_SUBMIT', 'ADF'),
    ('Register at the district (step 2)', 'ASCP_REGISTER', 'AD'),
    ('Confirm at the region (step 3)', 'ASCP_CONFIRM', 'AP'),
    ('Validate / reject (final step)', 'ASCP_VALIDATE', 'A'),
    ('Bulk import agents', 'ASCP_IMPORT', 'A'),
    ('Dashboards and exports', 'ASCP_STATS_READ', 'ASPDUT'),
    ('Submit a change request', 'DEMANDE_CREATE', 'ADF'),
    ('Edit one\'s request before review', 'DEMANDE_UPDATE', 'ADF'),
    ('Review a change request', 'DEMANDE_REVIEW', 'APD'),
    ('View requests', 'DEMANDE_READ', 'ADPFU'),
    ('Merge duplicates', 'DOUBLON_MERGE', 'AD'),
    ('View duplicates', 'DOUBLON_READ', 'ADPU'),
    ('View the geography', 'GEO_READ', 'ASPDFU'),
    ('Manage reference data', 'REFERENTIEL_MANAGE', 'AS'),
    ('Create / edit an account', 'USER_CREATE, USER_UPDATE', 'AS'),
    ('Activate / deactivate an account', 'USER_DEACTIVATE', 'AS'),
    ('View accounts', 'USER_READ', 'AS'),
    ('Manage roles and their permissions', 'ROLE_MANAGE, ACCES_ROLE_ASSIGN', 'AS'),
    ('View the audit log', 'AUDIT_READ', 'ASU'),
    ('Edit the collection tool', 'FORMULAIRE_MANAGE', 'A'),
]
cols = [('A', 'Nat. mgr'), ('S', 'Sys. admin'), ('P', 'Reg. focal pt'), ('D', 'District'), ('F', 'Health area'), ('U', 'Controller'), ('T', 'Partner')]
lignes = [['Function', 'Permission'] + [c[1] for c in cols]]
for lib, code, qui in perms:
    lignes.append([lib, code] + ['●' if c[0] in qui else '' for c in cols])
L.tableau(lignes, largeurs=(4.3, 3.3, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2, 1.2), taille=8)
L.p("Note: `FORMULAIRE_MANAGE` is currently granted to the national manager, whereas the meeting of 07/10/2026 reserved it for the DOSTS super-administrator: to be settled with the DOSTS (Annex C).", italique=True)

# ---------------------------------------------------------------------------
L.h1('7. Reference data and agent data')
L.h2('7.1 Geographic reference data')
L.p("It is loaded with the catalogue (4.5): 10 regions, 58 departments, 360 subdivisions, 214 health districts and 2,251 health areas, taken from the DOSTS shapefile and lists. The **Geographic reference data** menu allows an item to be corrected. To add a health area or a district: edit `backend/src/database/data/districts-aires-sante.csv`, rebuild the API image (`up -d --build`), then run the load **inside the container**:")
L.code(f'{DC} exec -T api npm run seed:geo')
L.p("Reloading the catalogue may overwrite locality names corrected on screen: note down the corrections made by hand.")
L.h2('7.2 Health facilities (MFL)')
L.p("In this version, synchronisation with the MFL has **no screen**: it is driven by calls to the API, with the `REFERENTIEL_MANAGE` permission. As the interactive documentation is closed in production, use `curl` from the server:")
L.code('''PORT=8080
TOKEN=$(curl -s -X POST http://127.0.0.1:$PORT/api/v1/auth/login -H 'Content-Type: application/json' \\
  -d '{"email":"firstname.lastname@example.cm","password":"<password>"}' | sed -E 's/.*"access_token":"([^"]+)".*/\\1/')
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:$PORT/api/v1/mfl/etat
curl -s -X POST -H "Authorization: Bearer $TOKEN" http://127.0.0.1:$PORT/api/v1/mfl/connexion/tester
curl -s -X POST -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"simuler": true}' http://127.0.0.1:$PORT/api/v1/mfl/synchronisations''')
L.tableau([
    ['Call', 'Role'],
    ['`GET /api/v1/mfl/etat`', "State of the configuration and of the last synchronisation."],
    ['`POST /api/v1/mfl/connexion/tester`', "Tests the connection to the MFL with the `MFL_*` variables."],
    ['`POST /api/v1/mfl/synchronisations`', "Starts a synchronisation. **Without a parameter, it is a simulation**: to write, send `{\"simuler\": false}`."],
    ['`GET /api/v1/mfl/synchronisations`', "History of runs."],
], largeurs=(6.5, 9.8))
L.p("The connection requires the `MFL_*` variables (5.1) to be filled in by the MINSANTE. The “Sync” menu is something else: it concerns the offline synchronisation of the user's device. Avoid leaving the password in the shell history (enter it without echo as in 4.6).")
L.h2('7.3 Bulk import of agents')
L.p("**Agent import** screen (`ASCP_IMPORT` permission): .csv or .xlsx file, 60,000 rows and 30 MB at most. The procedure is always the same: simulate first, read the report (created, updated, already up to date, rejected, warnings), correct the file, then run the real import. Imported records stay in draft and enter the validation chain, unless the national manager ticks “Mark the records as validated”. Detail of the columns, modes and rules: `docs/import-agents.md`.")
L.encadre('Precautions.', "Make a **backup** (section 9) before any real import. A validated record is no longer modified by an import. An empty cell never erases an existing value. An import of 38,000 rows takes **25 to 35 minutes**; progress is shown on screen, and an import interrupted by a restart can be relaunched with the same file without creating duplicates: do not launch a second one while the first is “Running”.")
L.h2('7.4 Duplicates')
L.p("The **Duplicates** screen lists the records that look alike and allows a scan to be launched, two records to be merged or a pair to be dismissed. The scan uses the `pg_trgm` extension, created by the reference migration. The merge is recorded in the audit log.")

# ---------------------------------------------------------------------------
L.h1('8. Updates and deployment')
L.h2('8.1 Principle')
L.p("The test server is updated automatically: every merge into the `dev` branch triggers the `Déploiement serveur de développement` workflow (GitHub Actions) which **first checks** that the API compiles, that its tests pass and that the interface builds, then, over SSH on the server: fetches the code, rebuilds the stack, waits for the API to respond (`401` expected without a token), then upgrades the catalogue **only if it has changed**. No entered data is touched. The MINSANTE server requires a separate workflow, with its own approvals, to be agreed with the IT unit (automatic or manual deployment, version tag).")
L.p("Changes to the database schema go through **migrations**, replayed when the API starts in production: an update that contains one modifies the database as soon as it starts.")
L.h2('8.2 Manual update')
L.code(f'''cd chwml-platform
docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes            # back up BEFORE (exit code 0 required)
git fetch --prune origin
git checkout <branch> && git pull --ff-only origin <branch>
cd docker
{DC} up -d --build
PORT=$(grep -E '^CHWML_WEB_PORT=' .env | cut -d= -f2); PORT=${{PORT:-8080}}
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{{http_code}}' http://127.0.0.1:$PORT/api/v1/acces/menu)" = "401" ] && break; sleep 5
done
{DC} exec -T api npm run seed:catalogue
git rev-parse --short HEAD                                      # deployed version, to be noted''')
L.p("Note the deployed version: it appears in the monthly maintenance report (D8).")
L.h2('8.3 Rollback')
L.puces([
    f"Code: `git checkout <previous version>` (the tree goes into “detached HEAD”: then return with `git checkout <branch>` before the next `git pull`), then `{DC} up -d --build` from `docker/`.",
    "**After a schema migration, rolling back the code is not enough**: the new schema stays in place. Restore the backup made just before the update (9.5), then return to the previous version.",
], numerotees=True)

# ---------------------------------------------------------------------------
L.h1('9. Backup and restore')
L.h2('9.1 What is backed up')
L.p("Three scripts delivered in `docker/scripts/` (to be made executable: `chmod +x docker/scripts/*.sh`): `sauvegarder.sh` (database and photos, with SHA-256 checksums), `restaurer.sh` and `sonde.sh` (10.1). They read `docker/.env`; the files produced are readable only by their owner; each line displayed is dated (Cameroon time), which makes the log evidence for the maintenance report.")
L.h2('9.2 Back up')
L.code('''docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes''')
L.p("The script creates `base_<database>_<date>.dump`, `chwml_uploads_<date>.tar.gz` and `chwml_<date>.sha256`, checks that the database is readable by `pg_restore`, then deletes the backups and safety copies older than 30 days (`CHWML_RETENTION_JOURS`). Exit codes: **0** everything is fine; **1** the database could not be backed up (incomplete files deleted); **3** the database is backed up but not the photos (the database file is kept). A non-zero code shows up in the check in 10.1.")
L.h2('9.3 Schedule')
L.p("Daily backup at 2 a.m., through the `cron` table of the operating account (`crontab -e`). The backup folder and the log folder must belong to this account (create the first with administrator rights then `chown`):")
L.code('''sudo mkdir -p /srv/chwml-sauvegardes && sudo chown "$USER": /srv/chwml-sauvegardes
mkdir -p ~/chwml-logs
0 2 * * *  cd ~/chwml-platform && docker/scripts/sauvegarder.sh /srv/chwml-sauvegardes >> ~/chwml-logs/sauvegarde.log 2>&1''')
L.p("**Test the real task** after installing it: run the command the same way cron does (`env -i PATH=/usr/bin:/bin:/usr/local/bin HOME=$HOME bash -c '…'`), then read the log. **To be confirmed**: location of the backups on the MINSANTE server, retention period, and the **off-server copy**, encrypted (the backups contain national ID numbers and phone numbers): a second medium or a second site. A backup that stays on the disk it protects does not protect against a failure of that disk.")
L.p("Proposed objectives, to be validated: recovery point (maximum data lost) **24 hours**; recovery time (service restored) **8 working hours**.", italique=True)
L.h2('9.4 Verify a backup (to be done every month)')
L.code('''docker/scripts/restaurer.sh --verifier /srv/chwml-sauvegardes/base_chwml_2026-11-20_0200.dump''')
L.p("The script checks the checksum, restores the backup into a disposable database (`chwml_verif`), counts the agents, users and localities, then deletes the disposable database: the database in service is never touched. It exits with an error if the checksum does not match or if no agent is restored. The result (“Restauration vérifiée : N agents, …”) is entered in the monthly maintenance report (D8). First trial, on the test database of 20/11/2026: 38,228 agents, 6 users, 2,893 localities restored; a deliberately altered file is refused.")
L.h2('9.5 Restore after a disaster')
L.puces([
    "Mandatory order: (1) `restaurer.sh --verifier` on the chosen backup; (2) `restaurer.sh --remplacer`.",
    "`--remplacer` checks the checksum and readability, makes a **safety copy of the current database** next to the file (`securite_avant_restauration_…dump`), asks for the database name to be typed again, stops the API, restores, counts the agents and restarts the API.",
    "If the current database is too damaged to be copied, the script stops: relaunch with `CHWML_SANS_COPIE_SECURITE=oui` to restore anyway.",
    "If the restore fails after the database has been dropped, **the API stays stopped** (it would recreate an empty schema) and the message indicates the safety copy to put back.",
    "The photos are restored with the command below.",
], numerotees=True)
L.code('''docker/scripts/restaurer.sh --remplacer /srv/chwml-sauvegardes/base_chwml_2026-11-20_0200.dump
docker exec -i chwml_api tar -C /app -xzf - < /srv/chwml-sauvegardes/chwml_uploads_2026-11-20_0200.tar.gz''')
L.p("After a restore: check (4.7), log in, open a record with a photo, then inform the users of the possible loss of entries made since the backup.")

# ---------------------------------------------------------------------------
L.h1('10. Monitoring')
L.h2("10.1 Operating probe")
L.p("`docker/scripts/sonde.sh` checks, in a single pass: the response of `/api/v1/health`, that the database accepts connections, that the three containers are running, disk usage (alert at 80%, on `/` and on the backup folder) and the age of the last backup (alert beyond 26 hours). It writes one dated line per problem and exits with a non-zero code, which allows it to be plugged into the MINSANTE monitoring.")
L.code('''*/5 * * * *  cd ~/chwml-platform && CHWML_JOURNAL=~/chwml-logs/sonde.csv docker/scripts/sonde.sh /srv/chwml-sauvegardes >> ~/chwml-logs/sonde.log 2>&1''')
L.p("With `CHWML_JOURNAL`, each pass adds a `date;OK` or `date;KO` line (KO: service not responding, database unreachable or container stopped). Exit codes: 1 service or database; 2 container stopped; 3 disk; 4 backup missing or too old. The address probed follows `CHWML_WEB_PORT` and `CHWML_WEB_BIND`; `CHWML_URL_SONDE` replaces it (for example to probe the public address).")
L.p("**Tickets of the month**: the platform's Incident log (POS-08) provides the tickets in the format of the maintenance report (`tickets` field): `GET /api/v1/gouvernance/incidents/maintenance?du=2026-12-01&au=2027-01-01`, with the token of an account that has the `INCIDENT_READ` right. An incident not yet classified (critical or standard) comes out without a severity and the generator refuses it: classify the incident before drawing up the report. For a critical incident, handing over to the provider counts as resolution (the earlier of the two dates is kept); for a standard incident, only resolution counts, as in the table of deadlines.")
L.p("**Calculate the availability of the month** for the maintenance report (D8):")
L.code('''python3 tools/livrables/disponibilite-journal.py --journal ~/chwml-logs/sonde.csv --mois 2026-12 --planifiee 20''')
L.p("The tool counts the KO passes (5 minutes each) **and the gaps** between two passes (server switched off, cron stopped: without a pass, one cannot claim that the service was responding), then writes the `disponibilite` block to paste into the report's data file; `--planifiee` gives the minutes of maintenance announced in advance. A probe that runs on the server does not see the shutdown of the server itself: an external probe (MINSANTE monitoring) remains desirable.")
L.p("**To be agreed**: who is warned and how (cron email, MINSANTE monitoring tool), and the escalation contact at SNT Partners (name, channel, hours): “to be filled in” at delivery. The probe does not see the expiry of the certificate or the freshness of the off-server copies.")
L.h2('10.2 Other checks')
L.tableau([
    ['Check', 'How', 'Frequency'],
    ["State of the containers", f"`{DC} ps` (“healthy” for the database, the API and the web)", 'Daily'],
    ['Application errors', f'`{DC} logs api --tail 100`', 'Daily'],
    ['Audit log', "**Audit log** menu: see what it covers in 12", 'Weekly'],
    ["Accounts without a scope", "Query in 6.3", 'After every account creation or role addition, and every month'],
    ['Server memory', '`free -h`', 'Weekly'],
], largeurs=(4, 9, 3.3), taille=9)
L.h2('10.3 Logs')
L.code(f'''{DC} logs -f api
{DC} logs --tail 200 postgres''')
L.p("The stack limits each log to 5 files of 20 MB. In production (`NODE_ENV=production`), the API does not log SQL queries. **On the test server (development mode), it logs them with their values**, hence agents' names, national ID numbers and phone numbers, in particular during an import: treat the logs there as personal data.")
L.h2('10.4 Availability')
L.p("The monthly maintenance report (D8) gives the availability of the month: minutes of correct response relative to the duration of the month excluding announced planned maintenance; target 99.5%, that is at most 3 h 36 of unplanned unavailability for a 30-day month.")

# ---------------------------------------------------------------------------
L.h1('11. Incidents and recovery')
L.h2('11.1 First steps')
L.puces([
    "Observe: does the probe (4.7) respond? Does another user see the same fault?",
    "Look at the state of the containers and the last lines of the logs (10.3).",
    "Note the start time, the symptoms and the actions taken: these notes feed the incident report.",
    "Apply the corresponding sheet below; if it is not enough, escalate to SNT Partners.",
], numerotees=True)
L.h2('11.2 Troubleshooting sheets')
L.tableau([
    ['Symptom', 'Probable cause', 'Action'],
    ["The page does not open", 'Web container stopped, firewall, expired certificate', f"`{DC} ps`; relaunch `up -d`; check the certificate and the reverse proxy."],
    ["The interface opens, login fails (server error)", 'API stopped or database unavailable', f"`{DC} logs api --tail 100`; `{DC} restart api`; check the database (10.2)."],
    ["“Invalid credentials” for a user", 'Forgotten password, deactivated account', 'Reset or reactivate the account (6.4); for an administrator, see 11.3.'],
    ["“Too many login attempts”", "10 failures in 15 minutes on the account, or 60 from the address", "Wait 15 minutes, or restart the API (the counters are in memory) after checking that it is not an attack."],
    ["A user must log in again", "8-hour token expired, or `JWT_SECRET` changed", "Normal after the session duration or a change of secret."],
    ["The API restarts in a loop", 'Missing variable or unreachable database', f"Read the last 40 lines of the API log; complete `docker/.env`; `{DC} up -d`."],
    ['Disk full', 'Too many backups, Docker images or data', "`df -h`; delete old backups **already copied elsewhere**; `docker image prune`."],
    ["Import stuck on “Running”", "Large file, or API restarted during the import", "Wait (25 to 35 minutes for 38,000 rows); if the API has restarted, relaunch the same file: the import is repeatable."],
    ['Map or dashboard empty', "No record within the user's scope, or geography not loaded", f"Check the account's scope (6.3); as a last resort `{DC} exec -T api npm run seed:catalogue -- --force` (warning: overwrites the menu and the locality names edited, see 4.5)."],
    ['Duplicate scan in error', "`pg_trgm` extension missing (database created before the reference migration)", 'Run: `docker exec chwml_postgres psql -U chwml -d chwml -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"`.'],
    ['MFL synchronisation failing', 'Access not granted, certificate, timeout', "Check the `MFL_*` variables (5.1) and call `POST /api/v1/mfl/connexion/tester` (7.2)."],
], largeurs=(4.2, 4.8, 7.3), taille=9)
L.h2("11.3 Locked administrator account")
L.p("If all the administrators have lost their password, `seed:admin` replaces it for an **existing** account when `ADMIN_REINITIALISER=oui` is specified; the account is reactivated and the password change is required at the next login. **Its roles are not modified**: resetting the password of a focal point does not make them an administrator. Only `-e ADMIN_ROLE=<role>`, specified explicitly, adds a role to the account.")
L.code(f'''read -rs -p "New temporary password: " ADMIN_PASSWORD; export ADMIN_PASSWORD; echo
{DC} exec -T -e ADMIN_EMAIL=firstname.lastname@example.cm -e ADMIN_PASSWORD -e ADMIN_REINITIALISER=oui api npm run seed:admin
unset ADMIN_PASSWORD''')
L.p("The operation requires access to the server: it is recorded by the operating history, not by the platform's audit log. Write down who did it and why.")
L.h2('11.4 Rotation of secrets')
L.puces([
    "`JWT_SECRET`: edit `docker/.env`, recreate the API (`up -d`); all users log in again.",
    "`DATABASE_PASSWORD`: **first change the password in the database**, then `docker/.env`. Enter the new password without echo and pass it through standard input (it does not appear in the command line): `read -rs -p 'New database password: ' NOUVEAU; echo \"ALTER USER chwml PASSWORD '$NOUVEAU'\" | docker exec -i chwml_postgres psql -U chwml -d chwml; unset NOUVEAU`. Then copy the value into `docker/.env` and `" + DC + " up -d`: this command **also recreates the database container** (brief outage). Changing only the file cuts the API off from the database, because the original password is read only when the database is created.",
    "`DATABASE_NAME` and `DATABASE_USER` cannot be changed on an existing database.",
])
L.h2('11.5 Disaster recovery')
L.puces([
    "Prepare a server that meets section 3.",
    "Reinstall the stack (4.1 to 4.3) with the **same** `docker/.env` file: keep an encrypted copy of this file off the server.",
    "Restore the database and the photos from the last backup (9.5).",
    "Check (4.7), then inform the users of the date and time of the last backup restored.",
], numerotees=True)
L.h2('11.6 Major incident')
L.p("A major incident is reported to the DOSTS and to SNT Partners without delay; SNT Partners submits the report (timeline, impact, cause, actions) **within 48 hours**, outside the monthly cycle (deliverable D8, template `tools/livrables/rapport-incident-majeur.py`). **Proposed definition, to be agreed**: service unavailable for four or more consecutive hours, or loss, alteration or exposure of personal data. Any unavailable service is a “critical” incident within the meaning of the governance manual (POS-08: acknowledgement within 72 working hours, resolution or handover to the provider within 72 hours).")

# ---------------------------------------------------------------------------
L.h1("12. Operational security")
L.puces([
    "**Secrets**: `docker/.env` file with restricted read access, encrypted copy off the server, never in the repository or in a message.",
    "**Passwords**: temporary at creation, change requested at first login (6.2); require long passwords; deactivate the accounts of people who leave their post.",
    "**Scope**: assign the most restricted role that is sufficient and **choose the territory** (6.2, 6.3).",
    "**Login attempts**: limited to 10 failures in 15 minutes per account and 60 per address (6.4).",
    "**Audit log**: it records accounts, roles and their permissions, role assignments, the menu, and the agent's record with all its components (identity, categories, career, activities, supervision, contract, difficulties, areas, assignments, equipment, needs). It records **neither logins, nor reference data (localities, structures), nor the configuration of the collection tool**.",
    "**Ports**: never publish the database or the API; keep the web port on `127.0.0.1` behind the TLS proxy (5.2).",
    "**Personal data**: the records contain national ID numbers, phone numbers and photos; limit exports, logs and backups to authorised people, in line with the data governance policy (deliverable D5, DOSTS); encrypt off-server copies.",
    "**Updates**: apply security updates to the system and the Docker images according to a schedule agreed with the IT unit.",
])

# ---------------------------------------------------------------------------
L.h1('Annex A. Useful commands')
L.p("The `docker compose` commands are run from `docker/`; the scripts from the root of the repository.")
L.tableau([
    ['Purpose', 'Command'],
    ['State of the stack', f'`{DC} ps`'],
    ["Restart the API", f'`{DC} restart api`'],
    ['Stop / start', f'`{DC} stop` / `{DC} start`'],
    ["API logs", f'`{DC} logs --tail 100 api`'],
    ['Database console', '`docker exec -it chwml_postgres psql -U chwml -d chwml`'],
    ["Number of agents", '`docker exec chwml_postgres psql -U chwml -d chwml -At -c "select count(*) from ascp"`'],
    ['Catalogue', f'`{DC} exec -T api npm run seed:catalogue`'],
    ['First administrator', '4.6'],
    ['Backup', '`docker/scripts/sauvegarder.sh <folder>`'],
    ['Restore test', '`docker/scripts/restaurer.sh --verifier <file.dump>`'],
    ["Operating probe", '`docker/scripts/sonde.sh <backup folder>`'],
    ['Availability of the month', '`python3 tools/livrables/disponibilite-journal.py --journal <sonde.csv> --mois YYYY-MM`'],
    ['Deployed version', '`git rev-parse --short HEAD`'],
], largeurs=(4.5, 11.8), taille=9)

L.h1('Annex B. Go-live checklist')
L.tableau([
    ['', 'Step', 'Section'],
    ['☐', 'Server compliant (system, Docker, resources, disk, access to the code)', '3'],
    ['☐', '`docker/.env` file created, hexadecimal secrets, `600` permissions', '4.2'],
    ['☐', 'Stack started, API returning `401`, three containers “Up”', '4.3'],
    ['☐', 'Migrations applied (37 tables)', '4.4'],
    ['☐', 'Catalogue loaded', '4.5'],
    ['☐', 'Two administrators created, passwords changed', '4.6'],
    ['☐', "Probe, `401` without a token, interface, closed documentation checked locally", '4.7'],
    ['☐', 'HTTPS in place, valid certificate, web port bound to `127.0.0.1` or restricted', '5.2'],
    ['☐', 'Log in from a browser on the domain name', '5.2'],
    ['☐', "User accounts created with roles **and territories**; check query at zero rows", '6.2, 6.3'],
    ['☐', 'Daily backup scheduled and tested as cron, encrypted off-server copy arranged', '9.3'],
    ['☐', 'First restore verified', '9.4'],
    ['☐', "Probe scheduled, alert recipients and escalation contact settled", '10.1'],
    ['☐', "Gaps in Annex C resolved or accepted in writing", 'C'],
], largeurs=(1, 13, 2.3))

L.h1('Annex C. Known gaps and prerequisites before production')
L.p("Points known to the development team, to be dealt with before the pilot and go-live, or to be accepted in writing. The points already fixed in this version no longer appear here: reference migration (installation on an empty database), mandatory territory for bounded roles, change of the temporary password, screen guards by permission, limiting of login attempts, API documentation closed in production, production image, configurable session duration, Redis removed from the stack, deployment conditional on the checks.")
L.tableau([
    ['No.', 'Point', 'Consequence', 'Planned action'],
    ['1', "Photos are served under `/uploads/` without access control", "A photo can be read by anyone who knows its address", "Serve the photos through the API, with a scope check"],
    ['2', "No screen for MFL synchronisation; the call simulates by default", "Operation through API calls (7.2)", "Synchronisation screen (S16 of the tracking)"],
    ['3', "The audit log records neither logins, nor reference data, nor the collection tool", "Limited detection of unusual use", "Extend the audit to logins and reference data"],
    ['4', "`FORMULAIRE_MANAGE` granted to the national manager, contrary to the decision of 07/10/2026", "More people than planned edit the record", "Settle with the DOSTS and correct the catalogue or the decision"],
    ['5', "The obligation to change the temporary password is enforced only by the interface; the API accepts the token obtained with it", "A client that does not go through the interface keeps the temporary password", "Refuse any request on the API side (except the password change) until the change is made"],
    ['6', "The territory of an existing assignment cannot be edited (revoke then recreate)", "Two-step operation", "Direct editing from the screen"],
    ['7', "Accounts created before this version may lack a territory", "Unintended national access", "Check query in 6.3; correction case by case"],
    ['8', "The `ADMIN_SYSTEME` role can assign itself a role that gives access to the records", "Circumvention of the separation of roles", "Forbid self-assignment, or make it visible through an audit alert"],
    ['9', "HTTPS not included in the stack", "Passwords in clear text without a TLS proxy", "MINSANTE TLS proxy or nginx/Caddy (5.2)"],
    ['10', "The production image also contains the development tools (needed to load the catalogue)", "Heavier image", "Separate an administration container from the service container"],
    ['11', "The test server deployment is not yet adapted for production; no tagged version or delivery package", "Installation by the IT unit to be framed", "Version tags and versioned package (D7)"],
    ['12', "Demonstration accounts in `npm run seed`", "Known passwords if run in production", "Reserved for development; `seed:admin` in production (4.6)"],
    ['13', "Training log: the national manager can record a training and create the account; the justified waiver is not provided for by the governance manual", "The POS-07 control rests on the responsibility of the people who write to the log (each line carries its author)", "Have the DOSTS decide: separate the roles, or remove the waiver"],
    ['14', "The training log, with names and addresses, can be read by all the regional focal points, all regions combined", "Wider circulation than each person's territory", "Limit the list to the focal point's territory if the DOSTS requests it"],
    ['15', "Incident log: an incident cannot be reclassified after acknowledgement, and the quarterly review cannot be cancelled; no email alert; the national coordinator is not notified by the platform", "A classification error is corrected outside the platform; delays are visible only on screen", "Add traced reclassification and alerts if the DOSTS adopts them"],
    ['16', "Account email addresses are compared with exact case at creation (the training log, for its part, normalises them)", "Two accounts possible for the same person (A@x.cm and a@x.cm)", "Normalise the addresses at creation and at login"],
], largeurs=(0.9, 5.7, 4.7, 5), taille=9)

L.enregistrer(SORTIE)
print('Written:', SORTIE)
