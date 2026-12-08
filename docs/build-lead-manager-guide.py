"""Populate the supplied System Design template; retain its formatting and parts."""
from pathlib import Path
import sys, json, zipfile, hashlib, tempfile, subprocess
ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home()
SKILL = HOME / '.codex/skills/docx-official'
TEMPLATE = HOME / '.codex/plugins/cache/openai-curated-remote/openai-templates/0.1.1/skills/artifact-template-system-design/assets/reference.docx'
sys.path.insert(0, str(SKILL))
from scripts.document import Document
LOCAL = ROOT / '.local/lead-manager-guide'
LOCAL.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(LOCAL)
digest = hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()
with zipfile.ZipFile(TEMPLATE) as archive:
    archive.extractall(LOCAL / 'template')
doc = Document(str(LOCAL / 'template'), author='CIRIL IOTS', initials='CI')
dom = doc['word/document.xml'].dom
body = dom.getElementsByTagName('w:body')[0]
nodes = [n for n in body.childNodes if n.nodeType == n.ELEMENT_NODE]
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
def fill(node, value):
    if node.nodeName == 'w:tc':
        paragraphs = node.getElementsByTagName('w:p')
        if not paragraphs:
            node.appendChild(dom.createElementNS(W, 'w:p'))
            paragraphs = node.getElementsByTagName('w:p')
        for paragraph in paragraphs:
            for item in list(paragraph.getElementsByTagName('w:t')):
                while item.firstChild: item.removeChild(item.firstChild)
        node = paragraphs[0]
    texts = node.getElementsByTagName('w:t')
    if not texts:
        run = dom.createElementNS(W, 'w:r')
        item = dom.createElementNS(W, 'w:t')
        run.appendChild(item)
        node.appendChild(run)
        texts = [item]
    for item in texts:
        while item.firstChild:
            item.removeChild(item.firstChild)
    texts[0].appendChild(dom.createTextNode(str(value)))
def table(index, rows):
    node = nodes[index]
    originals = [n for n in node.childNodes if n.nodeName == 'w:tr']
    for n in originals:
        node.removeChild(n)
    for i, values in enumerate(rows):
        row = originals[0 if i == 0 else min(1, len(originals)-1)].cloneNode(True)
        for j, cell in enumerate(n for n in row.childNodes if n.nodeName == 'w:tc'):
            fill(cell, values[j] if j < len(values) else '')
        node.appendChild(row)
def replace(index, value):
    fill(nodes[index], value)
markdown = ['# Lead Manager Dashboard\n\n8 December 2026. Implementation and account acceptance guide.\n']
def add(value, heading=False):
    p = dom.createElementNS(W, 'w:p')
    if heading:
        pr = dom.createElementNS(W, 'w:pPr')
        style = dom.createElementNS(W, 'w:pStyle')
        style.setAttribute('w:val', 'Heading2')
        pr.appendChild(style)
        p.appendChild(pr)
    fill(p, value)
    body.insertBefore(p, nodes[98])
    markdown.append(('\n## ' if heading else '\n') + value + '\n')

replace(8, 'CIRIL IOTS')
replace(9, 'Lead Manager Dashboard')
metadata=nodes[20].getElementsByTagName('w:tc')
for cell,value in zip([metadata[0],metadata[2],metadata[4]],['Implemented locally; account acceptance pending','CIRIL operations and management','8 December 2026']):
    fill(cell.getElementsByTagName('w:p')[1],value)
table(22, [['Authors', 'CIRIL IOTS implementation guide'], ['Reviewers', 'Lead / Operations Manager, GM/SM and Chairman'], ['Related docs', 'LeadManager-Dashboard.pdf (55 pages); repository tests and delivery notes'], ['Scope', 'Existing CRM and new operational coordination with evidence, review, tasks and daily activity.']])
replace(24, 'This guide explains the Lead / Operations Manager dashboard and the connected GM/SM and Chairman workflows. Open an office or work item, identify the next action and owner, record communication and evidence, and see the decision on the same source record.')
replace(25, 'The implementation extends the running IOTS application and inherits its visual language. Existing authentication, attendance, CRM grants and financial approvals remain authoritative. Automated tests use isolated fixtures. No demonstration records were added to the live application. Human account acceptance is still required before production sign-off.')
table(28, [['Goals', 'Boundaries'], ['One source with owner, due date, communication and evidence.', 'No separate duplicate tasks for the same operational action.'], ['Employee to GM/SM to Chairman, with retained decisions and corrections.', 'GM/SM approves and sends review to Chairman for final approval; existing payment proof checks remain.'], ['Annual office membership/agreement continuity.', 'DBMS subscription dues remain separate from membership receipts.'], ['Responsive pages, source reports and shared daily activity.', 'External sending, publishing, Drive upload and DBMS administration are logged confirmations.']])
replace(31, 'The existing application already covered office cards and normalized vertical filters, annual memberships and receipt review, assigned CRM leads and royalty updates, lead communication follow-ups, agreement upload/review/signature tracking, shared tasks, alerts, plans and daily reports. The PDF adds coordination registers that needed complete source pages and role handoffs.')
replace(32, 'The operations framework supplies module-specific fields and stage gates on one persistent record model. CRM remains the source for lead facts. Existing membership and royalty ledgers remain the source for money. A contact note or forwarded enquiry cannot approve a payment or conclude a CRM deal.')
replace(36, 'Figure 1. Shared operational records and role boundaries. External services require actual confirmation.')
table(40, [['Component', 'Responsibility', 'Storage', 'Failure behavior'], ['Operations pages', 'Lists, details, communication, documents, review and exports.', 'Authenticated operations API', 'Visible error and retry.'], ['Policy and role gates', 'Validate ownership, fields, stages, evidence and reviews.', 'operations_records payload + revision', 'Reject incomplete, unauthorized and stale writes.'], ['Existing CRM / finance', 'Granted leads, annual memberships and payment decisions.', 'Existing snapshot and ledgers', 'Existing access and approval rules apply.'], ['Tasks / daily activity', 'Derive work and alerts from source events.', 'Source history + per-user acknowledgements', 'Unacknowledged alerts survive reload.']])
lifecycle = [
    '1. Open the module or office workspace. Create a record with type, title, office/vertical where required, owner, due date and instructions. Management can assign another employee; the Lead / Operations Manager creates work for their own account.',
    '2. Record actual communication: date, channel, contact, outcome and discussion notes. Schedule the agreed next action and due date. A callback survives intermediate stage changes until Complete follow-up or terminal closure.',
    '3. Upload evidence with drag and drop or Browse. Operations accepts one file up to 10 MB; agreements retain their 2 MB limit. Each upload creates a version rather than overwriting earlier evidence.',
    '4. Complete stage offers only permitted next stages. Missing requirements remain visible. At a review gate, Send to GM/SM transfers the current action to the reviewer while retaining the assigned employee.',
    '5. GM/SM approves and sends the work to the Chairman, or returns it with a reason and due date. Correct the same source and resubmit. Critical content replacement after final approval returns to the appropriate review gate.',
    '6. Chairman records final approval or returns the work to GM/SM. Final approval completes the review without another GM/SM approval. GM/SM receives a pane notification; the assigned Lead Manager receives both a pane notification and an acknowledgement popup.',
    '7. Completion/archive retains the documents, communication and dated history. Relevant work appears in shared tasks and management actions; own events feed daily activity. Only current assignments and the Lead Manager final Chairman approval require popups. Other updates stay in notifications. Popup acknowledgement and notification read state are independent; neither completes work.'
]
for i, value in enumerate(lifecycle, 44):
    replace(i, value)
table(55, [['Field', 'Type', 'Required', 'Meaning'], ['id / revision', 'UUID / integer', 'Yes', 'Stable source and concurrency version.'], ['module / type / stage', 'Schema keys', 'Yes', 'Server definitions determine allowed work.'], ['officeId / verticalId', 'Master references', 'By type', 'Office-wide work may be General.'], ['ownerId / review / dueDate', 'Employee / role / date', 'Yes', 'Assigned employee differs from current reviewer.'], ['values / checklist', 'Validated object', 'By stage', 'Business details and audit observations.'], ['documents / communications / events', 'Retained arrays', 'As work proceeds', 'Evidence versions, contact outcomes and dated history.']])
for index, value in {
59:'The server validates session, source visibility, role, fields and evidence before a change. Stage requirements are enforced in the API and displayed in the UI.',
60:'Creation and updates use stable event identifiers. Repeated requests by the same actor do not duplicate the event or file. A stale revision receives a conflict and requires reload.',
61:'History retains actor, timestamp, action, notes, stage, reviewer, owner and relevant previous values. Documents retain category, version, digest, size and an authorized source download.',
62:'Operational records prove coordination. They do not replace CRM lead truth or approved receipt ledgers. GM/SM must verify quarterly source eligibility against the chosen reporting period, vertical and office.',
63:'Contracts: backend/src/operations/definitions.js, policy.js and routes.js. Agreement and collection APIs retain their own contracts.',
64:'GET /api/auth/operations; GET /records/:id; POST /records; POST /records/:id; authorized /records/:id/documents/:file. Record paths use the same operations prefix.',
68:'New schema is additive. Each operation uses transaction, row lock and revision checks. Duplicate member submissions, office/quarter/vertical summaries and portal references are rejected. No live sample data is seeded.'
}.items(): replace(index,value)
table(69, [['Scenario', 'Expected behavior', 'Reason'], ['Repeated event', 'One retained change.', 'Safe retry.'], ['Stale browser tab', 'Conflict and reload.', 'Protect newer work.'], ['Storage failure', 'Rollback and remove uncommitted file.', 'Avoid partial acceptance.'], ['Critical file replaced', 'Review approval revoked.', 'Approval applies to reviewed content.'], ['Reassigned employee', 'Existing restricted parent link retained.', 'Assignment does not grant parent access.']])
security = [
    'Existing session and punch guards remain. Management has operational oversight. Employees see assigned, created or contributed operational work. Unassigned employees cannot open another record or its files.',
    'Directory fields are explicitly whitelisted; legacy spreadsheet passwords are excluded. Address, joining date and representatives are optional additions that preserve existing private data.',
    'CRM grants govern source lead links. Non-CRM assignees may retain existing links but cannot change them or acquire finance access. Restricted parent links do not reveal the parent contents.',
    'Operations files require allowed extensions and matching signatures: PDF, PNG/JPEG, DOCX, PPTX, XLSX or CSV, at most 10 MB. Final market reports require PDF; photo categories require images. No malware scanning integration is claimed.',
    'Back up database and evidence together. No retention deletion or reset was run. CSV exports guard formula prefixes. Follow CIRIL access and data retention policy for downloaded reports.'
]
for i,value in enumerate(security,73): replace(i,value)
table(81, [['Signal', 'Validation / expectation', 'Owner', 'Gate'], ['Backend', 'Focused policy, API and regression tests passed; see delivery notes.', 'Implementation', 'Required'], ['Browser', 'Calls, real uploads, returns, three-role decisions, archive and mobile.', 'Implementation', 'Required'], ['Existing UI', 'Agreement, office directory, lead follow-up and unified-task regressions passed.', 'Implementation', 'Required'], ['Runtime', 'Authenticated CRM read and additive local migrations.', 'Local operator', 'Required'], ['Account acceptance', 'Authorized real records in the three role accounts.', 'CIRIL reviewers', 'Before production sign-off']])
table(86, [['Alternative', 'Benefit', 'Decision'], ['Separate tasks per module', 'Easy isolated tasks.', 'Rejected: duplicates state; use source-derived work.'], ['Popup for every update', 'Immediate visibility.', 'Rejected: assignments and LM final Chairman approvals require acknowledgement; other updates use the pane.'], ['Automatic external completion', 'Fewer steps.', 'Rejected: require actual send/publication/access evidence.'], ['Global UI replacement', 'New appearance.', 'Rejected: inherit existing workspace.']])
questions = [
    'Email, WhatsApp, portal publishing and Drive APIs are not configured by this delivery. Choose later service integrations and credentials policies separately.',
    'GM/SM must verify quarterly source scope. Generated CSV separates coordinator reporting scope from actual per-lead source dates/verticals and does not infer deal success.',
    'Operational exports cover selected operational source records. Existing financial histories remain in their original ledgers. Current open work is distinct from period activity.',
    'Confirm retention, backups, SLAs and production acceptance with CIRIL. Automated lifecycle tests are implementation evidence, not acceptance of every business exception.'
]
for i,value in enumerate(questions,89): replace(i,value)
replace(95,'Use the shared pages for the remaining PDF operations. Walk through the account tests in this guide. Retain the Git checkpoint and database/evidence backups before production changes. Add external integrations only after the service and authorization are agreed.')
table(96, [['Milestone', 'Deliverable', 'Exit criteria'], ['M1', 'Shared records and policy', 'Record types pass field/stage/evidence checks.'], ['M2', 'Tasks, communication, files and reports', 'Ownership and activity remain traceable.'], ['M3', 'Local account acceptance', 'Users validate routine, returned and escalated work.'], ['M4', 'Production rollout', 'Backup/restore and business acceptance approved.']])

add('A. Navigation and everyday workflow',True)
add('CRM: Operations overview. Member Offices: Offices directory, Office memberships, My assigned leads, Market reports, Membership agreements and DBMS subscriptions. Office Space portal: Listings and Enquiries. Operations: Call coordination, Quarterly lead exchange, Printing & conferences, Conferences, Member audits, Decisions and instructions, Follow-up calendar and Operational reports. Existing workspace pages remain available.')
for value in lifecycle: add(value)
add('Direct Chairman instruction: create Decisions and instructions, assign the employee, enter purpose/instructions and due date. GM/SM sees progress. Coordinated instruction: Chairman assigns GM/SM; GM/SM records coordination and reassigns the employee. Original instruction and decisions stay in History.')
add('B. Existing workflows retained and extended',True)
for value in [
    'Offices directory: profile cards, normalized case-insensitive verticals, intersection filtering, zones, minimal authorized edits and manual creation. Open office workspace adds a structured profile and linked operational work, communications, agreements and authorized annual memberships.',
    'Office memberships: select office and annual year, open details, follow up and raise collection. Lead / Operations Manager submits proof; GM/SM verifies or returns; Chairman approves or returns. Only approved receipts reduce approved balance. DBMS fees are separate.',
    'My assigned leads: existing CRM grants, lead details and royalty receipt review remain unchanged. Member contact history retains outcome and next follow-up. Deal stage and payment review stay independent.',
    'Agreements: type/prepared date, annual dates, draft/supporting versions, internal GM/SM review, coordinated Legal response, Chairman escalation, sent recipient/channel/date, acknowledgement, partial signature, signed-copy verification, final document and archive. Renew agreement creates the next contiguous annual term. Linked renewal dates and type cannot later be changed to break that chain.',
    'Tasks and daily report: source events for the selected day appear in scrollable cards grouped as Member Offices, Office Space portal and Operations. Cards retain source links, actual timestamps, outcomes and captured field labels. Include assigned work in report uses the existing report builder and avoids identical included lines. DBMS payment audit events also feed daily work. Seen alerts are not completed work; older deadlines stay in the calendar.',
    'Overview: period record activity, current action ownership, module/vertical counts, urgent sources and agreement/member snapshot. Membership remains office-wide across verticals. Financial source workspace is retained separately. Operational CSV/Excel/print-to-PDF does not replace financial ledgers.'
]: add(value)
add('C. Module-by-module instructions and required gates',True)
schema=json.loads(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(require('./iots-app/core-portal/backend/src/operations/definitions')))"],cwd=ROOT))
notes={
 'dbms-subscriptions':'Start with the member office cards. Open an office and record introduction, contact and interest. Interested offices proceed to the DBMS agreement, annual dates and signed document review. GM/SM sets the subscription fee. Employee reports payment, GM/SM verifies proof and Chairman previews and approves or returns it. Approved amounts, pending receipts and outstanding balances remain in a separate DBMS ledger. Activation requires the settled approved fee and access reference, then schedules annual renewal. Billed dates cannot change; create the next annual term.',
 'market-reports':'CIRIL requests or receives a report from a specific member office. Choose Month, Quarter, Half-year, Year or Other and the period. A monthly period uses YYYY-MM. Record Requested with request date or Received with received date. Record received report updates a request. Creation timestamp and event snapshots are server-owned. No inter-office request, distribution, production workflow or Additional record details panel is needed. Earlier project records remain readable for history.',
 'printing-conferences':'Keep vendor directory and print orders distinct. Link vendor/conference deliverable; retain specifications, quantity, quotations, proof, artwork, quality/damage, delivery and invoice reference. Operational approval cannot move money.',
 'call-coordination':'Choose vertical call, client call or client profile. Log actual contact outcome and requirements, then the agreed callback. Profiles become active work only when a follow-up is scheduled. Calls can link lead, office, listing or enquiry.',
 'listings':'Manually log a listing you posted or updated on officespace.ciril.in. Include the actual posted date and URL, property name/type, member office, location/address, offered area, furnishing, rent/maintenance, amenities and work performed. The URL must be the actual HTTPS portal domain. IOTS records the work; it does not publish the listing.',
 'enquiries':'Manually record communication with an external client or member office. Capture contact details, actual date/channel, requirement, location/budget/area, optional related listing, outcome and next follow-up. Member enquiries require the linked member office. No portal enquiry ID or legacy routing workflow is required. Future contact dates are rejected.',
 'lead-exchange':'One office/quarter/vertical summary for Retail, Land or Logistic And Warehouse. Link authorized CRM IDs, verify reporting eligibility and completeness. Generate quarterly report creates a retained CSV source version. GM/SM reviews before actual sharing/acknowledgement/archive.',
 'conferences':'Annual/zonal projects cover business statistics, raw presentation, designer revisions, reviews, final approval and confirmed Drive archive. Link printing and child deliverables for presentations, IDs, nameplates or pictures. Assigned designers can act on a child without parent/finance access.',
 'member-audits':'Choose stationery, website or LinkedIn. Record observations, evidence and corrective owner/action/date. Recheck with evidence; unresolved Not checked or Needs correction items block verification. GM/SM confirms closure; prior findings stay in history.',
 'instructions':'Management issues instructions directly or through GM/SM. Employee records progress and evidence, then submits completion for review. Reassignment retains the original decision.'
}
for key,module in schema['definitions'].items():
    add(module['title']+' | '+module['route'],True)
    add(notes[key])
    for kind,definition in module['types'].items():
        if definition.get('legacy'): continue
        add(definition['label']+': '+' → '.join(definition['stages'])+'.')
        add('Create with title, owner and due date'+('; member office' if definition.get('officeRequired') else '')+('; CRM vertical' if definition.get('verticalRequired') else '')+'. Fields: '+', '.join(f['label']+(' (required)' if f.get('required') else '') for f in definition['fields'])+'.')
        names={f['key']:f['label'] for f in definition['fields']}
        for stage,requirements in definition.get('gates',{}).items():
            add('Before completing '+stage+': '+', '.join('document '+r[1:] if r.startswith('@') else names.get(r,r) for r in requirements)+'.')
        if definition.get('reviews'): add('GM/SM review gates: '+', '.join(definition['reviews'])+'. GM/SM can approve and send to Chairman, return with reason, or request a Chairman decision. Final approval is recorded by Chairman.')
        if definition.get('checklist'): add('Checklist: '+', '.join(definition['checklist'])+'.')
        if definition.get('exceptions'): add('Exceptions: '+', '.join(definition['exceptions'])+'. Record reason; resume only after resolving it.')

add('D. Three-account acceptance tests',True)
tests=[
 ('T01 Routine review','Employee creates conference deliverable linked to a project, selects type, uploads evidence and progresses to Review. Send to GM/SM. Manager approves and sends to Chairman. Chairman approves finally; GM gets pane notification and LM gets pane plus popup. Employee progresses to Approved, records delivery date, then Delivered/Archived. Expect one source, retained files and final archived version.'),
 ('T02 Returned work','GM/SM returns a review with correction and due date. Employee acknowledges, corrects/uploads and resubmits. Expect same source, both versions, return note and current manager owner.'),
 ('T03 Chairman escalation','GM/SM sends review to Chairman. Chairman approves finally or returns to GM/SM. Final approval ends that review; no duplicate manager approval is needed. GM gets notification and LM gets notification plus popup. Returned work remains with GM/SM for coordination. Actual delivery is still recorded separately.'),
 ('T04 Both instruction directions','Chairman assigns employee directly; verify employee task/alert and manager visibility. Repeat assigning GM/SM first, then manager reassigns employee. Expect original instruction and all assignment events.'),
 ('T05 Callback','Log call with actual contact/outcome/notes and next action. Complete an intermediate stage. Expect callback retained. Complete follow-up with outcome note. Expect history retained. Future contact date must be rejected.'),
 ('T06 Market reports','Create a monthly CIRIL request for one office and YYYY-MM period. Verify immutable creation time. Use Record received report with actual received date. Create a directly received report for another office. Confirm no distribution/member receipt confirmation controls or Additional record details panel. Duplicate office/period request is rejected.'),
 ('T07 Listing and enquiry','Record a posted listing with its real Office Space URL and property/work details. Log an external client enquiry and a member office conversation with outcomes and callbacks. Verify neither requires a portal enquiry ID nor offers legacy rerouting. No deal or royalty is automatically inferred.'),
 ('T08 Annual agreement','Draft, internal review, send, acknowledgement, partial signature if needed, signed-copy review and final verification. Renew: expect previous end+1 day and 12-month term. Attempt changing linked renewal dates/type: rejected.'),
 ('T09 Membership money','On annual office detail, assigned employee submits collection proof. GM/SM verifies, Chairman approves/returns. Correct and resubmit returned work. Expect only approved amounts reducing ledger balance and correct waiting owner.'),
 ('T10 Access and assignment','Unassigned employee opens another source/file: unavailable. Assign child deliverable to designer: child appears in tasks, parent remains restricted, retained link usable. New unauthorized parent/CRM link rejected.'),
 ('T11 Conflicts and retries','Save same source from two tabs: stale write conflicts. Replay same event: one event/file. Duplicate office/project request or quarterly office/vertical/cycle: conflict.'),
 ('T12 Approval content','After approval/progress, replace critical file. Expect return to review and current approval revoked. Downstream delivery evidence does not invent a content approval.'),
 ('T13 Audit recheck','Record failed checklist/evidence/member correction. Verification blocked while unresolved. Record recheck evidence and pass/not-applicable results; GM/SM confirms closure with prior finding retained.'),
 ('T14 Reports and daily work','Change month/FY/office/vertical including empty filters. Reset works. Seven master verticals remain available; membership office-wide. Older deadlines persist. Compare exports/source history and own Daily Report activity; acknowledgement does not complete task.')
]
for title,value in tests:
    add(title,True);add(value)
add('E. PDF coverage and integration boundaries',True)
for value in [
 'Pages 1–13: existing directory, annual membership, assigned leads/royalty, communication and agreements retained; structured office workspace and agreement metadata, acknowledgement/final version/renewal extended.',
 'Pages 14–20: DBMS coordination, report projects/member submissions, printing vendor/order pages added with persistent evidence and review.',
 'Pages 21–33: vertical/client calls, client profiles, listing/enquiry coordination and quarterly exchange source reports added. GM/SM still verifies actual source scope.',
 'Pages 34–42: annual/zonal projects, designer/printing deliverables and stationery/website/LinkedIn audit/rechecks added.',
 'Pages 43–55: operational reports/exports/calendar, source relationships, role tasks, communication/history and daily activity integrated. This is workflow coverage, not a claim of pixel-identical PDF screens.',
 'External email/WhatsApp, portal publication, DBMS account administration and Drive upload are logged confirmations. Existing financial reports retain their source workflows. Real three-account business acceptance, retention and deployment approval remain necessary.'
]: add(value)
add('F. Local operation, backup and rollback',True)
for value in [
 'Use http://localhost:5174 and existing role accounts. Start_CIRIL_IOTS.bat starts/reuses CRM/API/database and IOTS/API/database/frontend. Stop_CIRIL_IOTS.bat provides controlled shutdown. No database directory deletion is needed.',
 'New code is under backend/src/operations and frontend/features/operations. Additive schema is operations_records plus nullable unique membership_agreements.previous_agreement_id. Existing attendance, grants and payment approval logic remain in force.',
 'Evidence lives in ignored local storage, including .local/operations-evidence. Back up database and files together. Git restores code, not records or uploaded evidence.',
 'Rollback: preserve current database/evidence backup, git revert the delivery commit, then restart API/frontend. Leave additive tables/columns unless a separately reviewed migration is required. Do not reset the database to undo operational work.',
 'Automated tests use in-memory SQL fixtures and temporary files. They do not approve real payments, contact members, publish listings or alter CRM source facts. Production account acceptance is separate.'
]: add(value)
# Remove only empty template headings; retain section, header/footer, table and image relationships.
metadata_rows=nodes[22].getElementsByTagName('w:tr')
for row in list(metadata_rows)[:-1]:
    for p in row.getElementsByTagName('w:p'):
        properties=p.getElementsByTagName('w:pPr')
        pr=properties[0] if properties else dom.createElementNS(W,'w:pPr')
        if not properties:p.insertBefore(pr,p.firstChild)
        keep=dom.createElementNS(W,'w:keepNext')
        pr.insertBefore(keep,pr.firstChild.nextSibling if pr.firstChild and pr.firstChild.nodeName=='w:pStyle' else pr.firstChild)
for tag in ['w:bookmarkStart','w:bookmarkEnd']:
    for mark in list(dom.getElementsByTagName(tag)):
        mark.parentNode.removeChild(mark)
for node in list(body.childNodes):
    if node.nodeName=='w:p' and not node.getElementsByTagName('w:t') and node.getElementsByTagName('w:pStyle'):
        body.removeChild(node)
from PIL import Image,ImageDraw,ImageFont
imagepath=Path(doc.unpacked_path)/'word/media/image1.png'
if imagepath.exists():
    image=Image.new('RGB',(1600,640),'#f8f7f4');draw=ImageDraw.Draw(image)
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',30)
    small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',23)
    for x,title,sub in [(40,'Lead / Operations Manager','Work, evidence and communication'),(580,'GM/SM','Review / return / coordinate'),(1120,'Chairman','Decisions and instructions')]:
        draw.rounded_rectangle((x,80,x+430,245),radius=14,fill='white',outline='#c09860',width=3)
        draw.text((x+20,115),title,font=font,fill='#202830');draw.text((x+20,180),sub,font=small,fill='#62655f')
    for x in [480,1020]:
        draw.line((x,155,x+90,155),fill='#805c32',width=4)
        draw.polygon([(x+90,155),(x+73,145),(x+73,165)],fill='#805c32')
    draw.rounded_rectangle((250,330,1350,490),radius=14,fill='white',outline='#e5e3dc',width=3)
    draw.text((290,365),'One source: owner + deadline + communication + versions + history',font=font,fill='#202830')
    draw.text((290,425),'Shared tasks / acknowledgements / daily activity / reports',font=font,fill='#396650')
    draw.text((250,555),'CRM and finance retain their existing source and approval boundaries.',font=font,fill='#62655f')
    image.save(imagepath)
for part in Path(doc.unpacked_path).glob('word/*.xml'):
    if part.name.startswith(('header','footer','footnotes')):
        xml=doc['word/'+part.name]
        paragraphs=list(xml.dom.getElementsByTagName('w:p'))
        for p in paragraphs:
            value=''.join(t.firstChild.data if t.firstChild else '' for t in p.getElementsByTagName('w:t'))
            if '[Organization Name]' in value:
                fill(p,'CIRIL IOTS | Lead Manager Dashboard')
            elif 'Use footnotes for' in value:
                fill(p,'Reference: LeadManager-Dashboard.pdf; CRM and existing finance remain authoritative.')
doc.save(str(LOCAL/'filled'))
output=HOME/'Desktop/Lead Manager Dashboard.docx'
with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as archive:
    for path in (LOCAL/'filled').rglob('*'):
        if path.is_file():archive.write(path,path.relative_to(LOCAL/'filled').as_posix())
assert hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()==digest
guide=''.join(markdown)
(ROOT/'docs/lead-manager-dashboard-guide.md').write_text(guide,encoding='utf8')
(HOME/'Desktop/Lead Manager Dashboard.md').write_text(guide,encoding='utf8')
print('Created',output)
print('Reference unchanged:',digest)
