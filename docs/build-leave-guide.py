"""Fill a retained System Design template without changing its reference."""
from pathlib import Path
import hashlib
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home()
SKILL = HOME / '.codex/skills/docx-official'
TEMPLATE = HOME / '.codex/plugins/cache/openai-curated-remote/openai-templates/0.1.1/skills/artifact-template-system-design/assets/reference.docx'
LOCAL = ROOT / '.local/leave-guide'
LOCAL.mkdir(parents=True, exist_ok=True)
tempfile.tempdir = str(LOCAL)
sys.path.insert(0, str(SKILL))
from scripts.document import Document

digest = hashlib.sha256(TEMPLATE.read_bytes()).hexdigest()
with zipfile.ZipFile(TEMPLATE) as archive:
    archive.extractall(LOCAL / 'template')
doc = Document(str(LOCAL / 'template'), author='CIRIL IOTS', initials='CI')
dom = doc['word/document.xml'].dom
body = dom.getElementsByTagName('w:body')[0]
nodes = [node for node in body.childNodes if node.nodeType == node.ELEMENT_NODE]
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

def fill(node, value):
    if node.nodeName == 'w:tc':
        node = node.getElementsByTagName('w:p')[0]
    texts = node.getElementsByTagName('w:t')
    if not texts:
        run = dom.createElementNS(W, 'w:r')
        text = dom.createElementNS(W, 'w:t')
        run.appendChild(text)
        node.appendChild(run)
        texts = [text]
    for text in texts:
        while text.firstChild:
            text.removeChild(text.firstChild)
    texts[0].appendChild(dom.createTextNode(value))

def table(index, values):
    original = list(nodes[index].getElementsByTagName('w:tr'))
    for row in original:
        nodes[index].removeChild(row)
    for position, cells in enumerate(values):
        row = original[0 if position == 0 else 1].cloneNode(True)
        for tag in ['w:bookmarkStart', 'w:bookmarkEnd']:
            for bookmark in list(row.getElementsByTagName(tag)):
                bookmark.parentNode.removeChild(bookmark)
        for cell, value in zip(row.getElementsByTagName('w:tc'), cells):
            for paragraph in cell.getElementsByTagName('w:p'):
                fill(paragraph, '')
            fill(cell, value)
        if index in [22, 86] and position < len(values) - 1:
            for paragraph in row.getElementsByTagName('w:p'):
                properties = paragraph.getElementsByTagName('w:pPr')
                properties = properties[0] if properties else dom.createElementNS(W, 'w:pPr')
                if not properties.parentNode:
                    paragraph.insertBefore(properties, paragraph.firstChild)
                if not properties.getElementsByTagName('w:keepNext'):
                    following = next((child for child in properties.childNodes if child.nodeType == child.ELEMENT_NODE and child.nodeName != 'w:pStyle'), None)
                    properties.insertBefore(dom.createElementNS(W, 'w:keepNext'), following)
        nodes[index].appendChild(row)

content = {
8: 'CIRIL IOTS', 9: 'Employee Leave Management',
24: 'Annual leave requests, balances and management decisions extend the existing attendance calendar. Every employee receives 12 casual, 12 sick and 15 paid days per January–December cycle after completing six calendar months of probation.',
25: 'Confirmed by the user: Monday–Saturday count, Sundays do not; full annual allowance after probation. Pending requests reserve balance. Login and punch evidence remain independent of approved leave.',
31: 'Attendance previously recorded office evidence and work plans. It did not maintain joining-date eligibility, annual leave balances or a GM/SM and Chairman leave decision trail.',
32: 'The new leave ledger is separate from authentication, punch evidence, CRM, membership and financial approval ledgers. Those existing workflows retain their rules.',
36: 'Figure 1. Leave requests and review decisions remain linked to one persistent record.',
44: 'Employee signs in, opens Attendance, selects today or a future date and chooses Request leave before Add plan.',
45: 'Server verifies joining date, completed probation, valid working dates, available annual balance and absence of overlapping pending or approved leave.',
46: 'The transaction locks the employee row and loads current requests before calculating allowances. Unknown joining dates block leave submission until management records them.',
47: 'GM/SM opens Requests & approvals, selects a leave table row and reviews the complete detail dialog. Approve directly, reject with a reason, or request Chairman approval. Chairman uses the same page for escalated requests. Self-approval is rejected.',
48: 'The request, revision, charged working dates and dated decision history persist before committing notification entries in the same transaction.',
49: 'Employee may cancel a pending request. Rejection and pending cancellation release reservations. A stale decision fails and requires reload. Closed requests remain in history.',
50: 'Calendar marks pending and approved leave. Normal notifications inform the employee and reviewers. Leave does not trigger assignment acknowledgement popups.',
59: 'Pending reservations prevent overspending. Approved days reduce available balance. Cross-year ranges allocate dates independently to each January–December allowance.',
60: 'Each request has a server-generated UUID and revision. Decision events record actor, time, status and note; creation timestamp is immutable.',
61: 'Confirmed joining dates: Ipsheeta 11 April 2022, Manasa 10 March 2025, Harshitha 25 August 2025. These replace assumptions. Profile shows Since and annual total out of 39, subtracting approved leave only; pending reservations remain separate. Plans and leave details scroll independently beside the calendar; plans can expand.',
62: 'This is the source for leave decisions and balances. Punch evidence remains the source for actual sign-in/out activity; login does not revoke approved leave.',
63: 'Implementation contracts are stored in the repository:', 64: 'backend/src/calendar/leave-policy.js and leaves.js; additive database/migrate-leaves.js.',
68: 'Employee row locking serializes competing balance checks. Revision checks reject duplicate or stale review decisions. Overlapping submissions fail instead of creating a second active booking. Refresh after a network error to inspect saved state.',
73: 'Existing authenticated sessions protect every endpoint. Employees read their own requests. GM/SM and Chairman read team balances and review queues. No employee can approve their own request.',
74: 'Reasons and decision notes are limited to 1500 characters. The feature introduces no public links, external messaging or employee credential exports.',
75: 'No new secrets or dependencies are required. Database credentials remain in existing local environment configuration.',
76: 'The additive migration inserts joining-date profiles without overwriting later corrections. No workflow reset or test-record seeding runs against live data.',
77: 'Request history is retained with the record. Joining-date changes are audited through existing login_events. Existing backup and database access controls remain applicable.',
89: 'Unknown employee joining dates require management entry before leave requests can be accepted.',
90: 'Half-day leave, payroll deductions, medical attachments and revocation of approved leave are outside this delivery.',
91: 'A separate leave-only sign-in path was not introduced; the existing sign-in requirements remain.',
92: 'Holiday data stays informational. Only the confirmed Monday–Saturday working-day rule determines charged days in this delivery.',
95: 'Use Attendance for requests, balances and review. Validate with authorized employee, GM/SM and Chairman accounts before production sign-off. See leave-management-delivery.md for the complete walkthrough and file trail.'}
for index, text in content.items():
    fill(nodes[index], text)
for cell, value in zip([nodes[20].getElementsByTagName('w:tc')[i] for i in [0, 2, 4]], ['Implemented; account acceptance pending', 'CIRIL IOTS', '8 December 2026']):
    fill(cell.getElementsByTagName('w:p')[-1], value)
table(22, [['Authors','CIRIL IOTS'],['Reviewers','Employees, GM/SM and Chairman'],['Related docs','leave-management-delivery.md'],['Scope','Leave requests, balances, probation and reviews']])
table(28, [['Goals','Boundaries'],['39 annual days after probation','Full days, Jan–Dec, no carry-forward'],['Role-controlled decisions','No self-approval'],['Calendar and normal notifications','Existing punch history stays intact']])
table(40, [['Component','Responsibility','Storage','Failure behavior'],['Calendar UI','Request, balances and history','Authenticated leave API','Visible error and retry'],['Leave policy','Eligibility and working-day balances','Server validation','Reject invalid or conflicting request'],['Review service','GM/SM or Chairman decision','Leave request JSON and revision','Reject stale or unauthorized decision']])
table(55, [['Field','Type','Required','Meaning'],['employeeId','Integer','Yes','Authenticated employee'],['type / dates','Type and ISO dates','Yes','Charged working days'],['status / revision','String / integer','Yes','Current reviewer and concurrency'],['events','Event array','Yes','Actor, date, note and decision']])
table(69, [['Scenario','Expected behavior','Reasoning'],['Two overlapping requests','Second fails','One active booking per working day'],['GM/SM escalation','Chairman decides','Employee cannot self-approve'],['Login on approved day','Leave remains approved','Attendance evidence is independent']])
table(81, [['Signal','Validation','Owner','Gate'],['Policy/API tests','Probation, quotas, permissions and review','Implementation','Required'],['Browser tests','Toolbar, markers, escalation and mobile','Implementation','Required'],['Account walkthrough','Authorized real-account acceptance','CIRIL reviewers','Before production']])
table(86, [['Alternative','Benefit','Decision'],['Automatic approval on request','Fewer clicks','Rejected: reviewer decision required'],['Change punch history for leave','One status only','Rejected: preserve actual evidence'],['Popup every event','Immediate interruption','Rejected: normal notification pane']])
table(96, [['Milestone','Deliverable','Exit criteria'],['M1','Leave ledger and profiles','Additive migration complete'],['M2','Calendar and role review','Focused tests and render checks'],['M3','Account acceptance','Employee and management confirm behavior']])
# Retain the diagram relationship and replace only its image content.
from PIL import Image, ImageDraw, ImageFont
image = Image.new('RGB', (1600, 650), '#f8f7f4')
draw = ImageDraw.Draw(image)
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 30)
for box, title, note in [((40,80,490,260),'Employee','Request today or future dates'),((580,80,1030,260),'GM/SM','Approve, reject or escalate'),((1120,80,1570,260),'Chairman','Decide escalated requests')]:
    draw.rounded_rectangle(box, radius=12, fill='white', outline='#c09860', width=3)
    draw.text((box[0]+20,120),title,font=font,fill='#202830')
    draw.text((box[0]+20,190),note,font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',24),fill='#62655f')
for start, end in [((490,170),(580,170)),((1030,170),(1120,170))]:
    draw.line((start,end),fill='#805c32',width=4)
draw.text((190,370),'One leave record: annual balance, working dates, revision and decision history',font=font,fill='#202830')
draw.text((190,450),'Login and punch evidence remain separate. Notifications confirm decisions.',font=font,fill='#396650')
image.save(Path(doc.unpacked_path)/'word/media/image1.png')
for part in Path(doc.unpacked_path).glob('word/*.xml'):
    if part.name.startswith(('header','footer','footnotes')):
        for paragraph in doc['word/'+part.name].dom.getElementsByTagName('w:p'):
            value = ''.join(node.firstChild.data if node.firstChild else '' for node in paragraph.getElementsByTagName('w:t'))
            if '[Organization Name]' in value or 'Use footnotes for' in value:
                fill(paragraph, 'CIRIL IOTS | Employee Leave Management')
doc.save(str(LOCAL/'filled'))
output = HOME/'Desktop/Employee Leave Management.docx'
with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as archive:
    for path in (LOCAL/'filled').rglob('*'):
        if path.is_file():
            archive.write(path,path.relative_to(LOCAL/'filled').as_posix())
assert hashlib.sha256(TEMPLATE.read_bytes()).hexdigest() == digest
print('Created', output, '; reference unchanged:', digest)
