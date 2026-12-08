"""Create an editable review deck by cloning and updating the supplied presentation."""
from pathlib import Path
import hashlib
import json
import re
import zipfile
from defusedxml import minidom

ROOT = Path(__file__).resolve().parents[1]
HOME = Path.home()
REFERENCE = HOME / 'Downloads/presentation.pptx'
OUTPUT = HOME / 'Desktop/CIRIL IOTS Progress Review - 08 Dec 2026.pptx'
WORK = ROOT / '.local/progress-review'
WORK.mkdir(parents=True, exist_ok=True)
ORIGINAL_HASH = hashlib.sha256(REFERENCE.read_bytes()).hexdigest()
with zipfile.ZipFile(REFERENCE) as archive:
    parts = {name: archive.read(name) for name in archive.namelist()}

NS = {'a': 'http://schemas.openxmlformats.org/drawingml/2006/main', 'p': 'http://schemas.openxmlformats.org/presentationml/2006/main', 'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'}
ORDER = [1, 4, 5, 7, 6, 2, 3, 8, 9, 10, 11]
INK, MUTED, GOLD, WHITE, LINE = '26333A', '5F6F76', '8A6A3A', 'FFFFFF', 'E3E7E2'

# Reorder registered slide IDs before changing any slide content.
presentation = minidom.parseString(parts['ppt/presentation.xml'])
slide_list = presentation.getElementsByTagName('p:sldIdLst')[0]
slide_ids = list(slide_list.getElementsByTagName('p:sldId'))
for node in slide_ids:
    slide_list.removeChild(node)
for number in ORDER:
    slide_list.appendChild(slide_ids[number - 1])
parts['ppt/presentation.xml'] = presentation.toxml(encoding='utf-8')

def node(doc, tag, attributes=None):
    result = doc.createElementNS(NS[tag.split(':')[0]], tag)
    for key, value in (attributes or {}).items():
        result.setAttribute(key, str(value))
    return result

def shape(doc, name):
    for item in doc.getElementsByTagName('p:sp'):
        if item.getElementsByTagName('p:cNvPr')[0].getAttribute('name') == name:
            return item
    raise ValueError(f'Shape not found: {name}')

def text(doc, name, values, size=None, font=None, bold=None):
    target = shape(doc, name)
    body = target.getElementsByTagName('p:txBody')[0]
    paragraphs = list(body.getElementsByTagName('a:p'))
    sample = paragraphs[0].cloneNode(True)
    for paragraph in paragraphs:
        body.removeChild(paragraph)
    for value in values if isinstance(values, list) else [values]:
        paragraph = sample.cloneNode(True)
        props = paragraph.getElementsByTagName('a:rPr')
        run_props = props[0].cloneNode(True) if props else node(doc, 'a:rPr')
        for child in list(paragraph.childNodes):
            if child.nodeName != 'a:pPr':
                paragraph.removeChild(child)
        if size is not None:
            run_props.setAttribute('sz', str(round(size * 100)))
        if bold is not None:
            run_props.setAttribute('b', '1' if bold else '0')
        run_props.setAttribute('dirty', '0')
        if font:
            for child in list(run_props.getElementsByTagName('a:latin')):
                run_props.removeChild(child)
            run_props.appendChild(node(doc, 'a:latin', {'typeface': font}))
        run = node(doc, 'a:r'); run.appendChild(run_props)
        content = node(doc, 'a:t'); content.appendChild(doc.createTextNode(value))
        if value != value.strip():
            content.setAttribute('xml:space', 'preserve')
        run.appendChild(content); paragraph.appendChild(run); body.appendChild(paragraph)
    return target

def bounds(target, **values):
    transform = target.getElementsByTagName('a:xfrm')[0]
    for part, keys in [('a:off', ['x', 'y']), ('a:ext', ['cx', 'cy'])]:
        item = transform.getElementsByTagName(part)[0]
        for key in keys:
            if key in values:
                item.setAttribute(key, str(round(values[key] * 914400)))

def remove(doc, names=(), pictures=False):
    for item in list(doc.getElementsByTagName('p:sp')):
        if item.getElementsByTagName('p:cNvPr')[0].getAttribute('name') in names:
            item.parentNode.removeChild(item)
    if pictures:
        for item in list(doc.getElementsByTagName('p:pic')):
            item.parentNode.removeChild(item)

def add_shape(doc, name, x, y, width, height, fill=None, geometry='rect'):
    tree = doc.getElementsByTagName('p:spTree')[0]
    next_id = max(int(item.getAttribute('id')) for item in doc.getElementsByTagName('p:cNvPr')) + 1
    item = node(doc, 'p:sp'); nv = node(doc, 'p:nvSpPr')
    nv.appendChild(node(doc, 'p:cNvPr', {'id': next_id, 'name': name})); nv.appendChild(node(doc, 'p:cNvSpPr')); nv.appendChild(node(doc, 'p:nvPr')); item.appendChild(nv)
    properties = node(doc, 'p:spPr'); transform = node(doc, 'a:xfrm')
    transform.appendChild(node(doc, 'a:off', {'x': round(x * 914400), 'y': round(y * 914400)}))
    transform.appendChild(node(doc, 'a:ext', {'cx': round(width * 914400), 'cy': round(height * 914400)})); properties.appendChild(transform)
    geom = node(doc, 'a:prstGeom', {'prst': geometry}); geom.appendChild(node(doc, 'a:avLst')); properties.appendChild(geom)
    if fill:
        color = node(doc, 'a:solidFill'); color.appendChild(node(doc, 'a:srgbClr', {'val': fill})); properties.appendChild(color)
    else:
        properties.appendChild(node(doc, 'a:noFill'))
    line = node(doc, 'a:ln'); line.appendChild(node(doc, 'a:noFill')); properties.appendChild(line); item.appendChild(properties)
    tree.appendChild(item)
    return item

def add_text(doc, name, x, y, width, height, value, size=16, color=INK, bold=False, font='Arial'):
    item = add_shape(doc, name, x, y, width, height)
    body = node(doc, 'p:txBody'); props = node(doc, 'a:bodyPr', {'wrap': 'square', 'lIns': 0, 'rIns': 0, 'tIns': 0, 'bIns': 0}); props.appendChild(node(doc, 'a:noAutofit')); body.appendChild(props); body.appendChild(node(doc, 'a:lstStyle'))
    paragraph = node(doc, 'a:p'); paragraph.appendChild(node(doc, 'a:pPr', {'algn': 'l'}))
    run = node(doc, 'a:r'); style = node(doc, 'a:rPr', {'sz': round(size * 100), 'b': int(bold), 'dirty': 0}); fill = node(doc, 'a:solidFill'); fill.appendChild(node(doc, 'a:srgbClr', {'val': color})); style.appendChild(fill); style.appendChild(node(doc, 'a:latin', {'typeface': font})); run.appendChild(style)
    content = node(doc, 'a:t'); content.appendChild(doc.createTextNode(value)); run.appendChild(content); paragraph.appendChild(run); body.appendChild(paragraph); item.appendChild(body)
    return item

titles = {
1: 'IOTS progress review', 4: 'From design to a working platform', 5: 'How CRM connects to IOTS',
7: 'One clear operations approval trail', 6: 'Core operations now have working flows',
2: 'Shared services connect the team', 3: 'What I am working on now',
8: 'LURE India: website built and tested', 9: 'Ready for user testing: 15 December',
10: 'December delivery plan', 11: 'Finish December with a tested system',
}
notes = {
1: 'Review as of 8 December 2026. Presenter name follows the supplied reference deck: Deva Manikanta, IT Analyst. This review covers substantive IOTS and CRM integration work and the parallel LURE India website. Target: ready for user testing on 15 December; agreed project scope completed by 31 December. These are forward targets, not completed milestones.',
4: 'Progress evidence: the CRM schema design review mapped 56 tables and excluded 13 backup/archive tables from routine access. The expanded local integration added 33 allowlisted, paginated read-only resources. Session messages 1286–1288 record successful local checks. Current local-runtime routes/api.php and config/integration_resources.php confirm the catalogue. IOTS retained 3,502 synced leads and 62 office-directory records after the approved workflow reset. These are coverage counts, not adoption or revenue. No unaudited project completion percentage is claimed.',
5: 'Architecture: approved CRM business records pass through a Sanctum bearer-token API to the IOTS backend, then to authorised role dashboards. Local routes include GET /api/integration/v1/leads, /leads/{id}, /resources and /resources/{resource}. IOTS holds tokens server-side, supports bounded reads, and serves a database-backed lead snapshot. It records operational follow-ups, evidence and collection decisions separately. The original CRM payments table has no received-amount field, so payment status is not treated as proof of collection. Hosted CRM deployment/token-management coordination remains a release task; local verification is not production rollout.',
7: 'Standard Lead/Operations work: the employee records work/evidence, GM/SM checks or returns it and forwards required decisions, Chairman records final operational approval. Financial receipts retain proof/verification safeguards. Leave is a deliberate exception: GM/SM may approve directly or refer to Chairman. Pending leave reserves allowance but does not count as approved leave. Requests & approvals now exposes the same source ledger for employee, GM/SM and Chairman, with row detail, history and duplicate-approval protection.',
6: 'Current implementation groups: office directory with normalised multi-vertical filters and add/edit; annual memberships and collection receipts; assigned leads, member communication and royalty; annual agreements, versioned uploads, acknowledgement and signatures; DBMS interest/agreement/payment/renewal tracking; simple office market-report requests and receipts; manually recorded portal listings and enquiry calls; call coordination; quarterly lead exchange, audits, printing and conferences. Source-linked work feeds tasks and daily activity. These core screens and routes are implemented locally, but business account acceptance is not complete. IOTS records external calls, publication and sending confirmations; it does not automatically carry them out.',
2: 'Shared employee foundation includes role-based access, location/photo attendance, work plans, tasks/briefs, evidence/reviews, daily reports, chat, file sharing, notification channels, joining dates and leave. Leave uses Jan–Dec 12 casual, 12 sick and 15 paid days after six calendar months probation, with working-day calculation. Profile totals subtract approved leave; detailed availability reserves pending days. Management views retain ownership and dated decisions. These are implemented capabilities, not a claim that every originally planned HR feature is finished.',
3: 'Current priority work: attendance correction/regularisation, general support requests and KRA/performance basics; connect stale home/dashboard summaries to implemented modules; review remaining role-specific coverage; validate real employee/GM/SM/Chairman journeys and prepare test cases. Existing automated tests pass on delivered flows, but real-account acceptance is outstanding. Freeze must-have scope with business owners to protect the December dates. Email reminders and production integration/recovery tasks remain release work.',
8: 'Parallel website work comes from the supplied CIRIL-LUXENT session and new_website/README.md. The delivered site contains 27 HTML pages, 14 member profile pages and seven category pages, organised under five main sections. It includes branded film, full-screen desktop/mobile navigation, internal redirects, page transitions and reduced-motion handling. Session records Playwright viewport, navigation and temporary public-preview checks. The screenshot is the actual retained updated-home-1440.png capture. A temporary tunnel is not permanent hosting; final content approval, hosting and real-device acceptance remain to be confirmed.',
9: '15 December 2026 is the target for beginning user acceptance on agreed core scope. Readiness means essential flows are reachable in each role, dates/balances/amounts reconcile to source records, proof and permissions work, and test accounts/cases are ready. Delivered features have focused policy, API and browser tests, including corrections, repeated approval, uploads and mobile. Test counts in the session belong to different suites and are not added into an invented total. No production sign-off is claimed today.',
10: 'Proposed plan: 9–11 December prioritised shared-service/role gaps; 12–14 December integrated regression, reporting consistency and test-case setup; 15 December begin employee/manager/Chairman UAT; 16–23 December fix and retest feedback, finish agreed integrations/reminders; 24–31 December hardening, deployment/recovery checks, user guidance and handover. Completion target is 31 December. Protect time for acceptance and critical fixes rather than adding unagreed scope.',
11: 'Management support needed: confirm December must-have scope, nominate employee/GM/SM/Chairman reviewers with time for UAT, make hosting and authorised CRM deployment access available, and sign off against agreed acceptance cases. Release gates: no unresolved critical issue, correct permissions and balances, reproducible backup/recovery and documented ownership/handover. LURE production hosting/content approval is tracked separately. Source material: both named session files, current IOTS/CRM code, existing delivery notes and supplied reference presentation.',
}

for output_number, original_number in enumerate(ORDER, 1):
    filename = f'ppt/slides/slide{original_number}.xml'
    doc = minidom.parseString(parts[filename])
    # The reference's entrance animations target shapes replaced in this review.
    for timing in list(doc.getElementsByTagName('p:timing')):
        timing.parentNode.removeChild(timing)
    # Preserve the reference's visual system, with portable body text.
    for latin in doc.getElementsByTagName('a:latin'):
        if latin.getAttribute('typeface') in ['Inter', 'Segoe UI']:
            latin.setAttribute('typeface', 'Arial')
    title = text(doc, 'Text 1', titles[original_number], size=32, font='Georgia', bold=False)
    for item in doc.getElementsByTagName('p:sp'):
        name = item.getElementsByTagName('p:cNvPr')[0].getAttribute('name')
        if name.startswith('Slide Number'):
            text(doc, name, str(output_number), font='Arial')
    if original_number == 1:
        text(doc, 'Text 1', ['IOTS', 'Progress review'], size=44, font='Georgia')
        text(doc, 'Text 3', 'Connected workflows. Clearer management visibility.', size=19, font='Arial')
        text(doc, 'Text 4', '8 December 2026 | December delivery review', size=12, font='Arial')
        text(doc, 'Text 5', 'Deva Manikanta, IT Analyst', size=12, font='Arial')
    elif original_number == 4:
        for i, (number, label) in enumerate([('56', 'CRM tables mapped'), ('33', 'Read-only resources added locally'), ('3,502', 'CRM leads connected to IOTS'), ('62', 'Member offices in the directory')]):
            text(doc, f'big-{i}', number, size=40, font='Georgia')
            text(doc, f'lab-{i}', label, size=17, font='Arial')
        add_text(doc, 'progress-position', .9, 6.58, 11.4, .35, 'Core implementation is advanced. User acceptance and production rollout remain.', 13, MUTED)
    elif original_number == 5:
        text(doc, 'subtitle', 'CRM supplies the records. IOTS tracks the work and decisions.', size=16, font='Arial')
        remove(doc, [f'{prefix}-{i}' for prefix in ['num', 'numlab'] for i in range(2)] + [f'{prefix}-{i}' for prefix in ['pill', 'pilltxt'] for i in range(3)])
        for i, (head, detail) in enumerate([('CRM records', 'Leads and linked business data'), ('Restricted API', '33 read-only resources'), ('IOTS server', 'Sync, checks and evidence'), ('Role views', 'Actions, reviews and reports')]):
            x = .9 + i * 3.1
            add_shape(doc, f'api-node-{i}', x, 2.5, 2.25, 1.75, WHITE, 'roundRect')
            add_text(doc, f'api-head-{i}', x + .18, 2.76, 1.91, .5, head, 18, INK, True)
            add_text(doc, f'api-detail-{i}', x + .18, 3.38, 1.91, .65, detail, 14, MUTED)
            if i < 3:
                add_shape(doc, f'api-flow-{i}', x + 2.55, 3.14, .3, .36, GOLD, 'chevron')
        add_text(doc, 'api-examples-title', .9, 4.9, 11.4, .4, 'Leads, contacts, requirements, brokerage and source history', 19, INK)
        add_text(doc, 'api-boundary', .9, 5.65, 11.4, .6, 'IOTS adds follow-ups, proof and approvals. CRM records stay unchanged.', 16, MUTED)
        add_text(doc, 'api-rollout', .9, 6.5, 11.4, .35, 'Local integration verified; hosted rollout remains.', 13, GOLD)
    elif original_number == 7:
        remove(doc, pictures=True)
        for i, (head, detail) in enumerate([('Lead / Operations', 'Records work and attaches evidence.'), ('GM/SM', 'Approves, returns or forwards.'), ('Chairman', 'Records final operational decisions.')]):
            text(doc, f'h-{i}', head, size=18, font='Arial', bold=True)
            text(doc, f'b-{i}', detail, size=16, font='Arial')
            bg = shape(doc, f'icon-{i}-bg').getElementsByTagName('a:xfrm')[0]
            off, ext = bg.getElementsByTagName('a:off')[0], bg.getElementsByTagName('a:ext')[0]
            x, y, w, h = [int(n.getAttribute(a)) / 914400 for n, a in [(off, 'x'), (off, 'y'), (ext, 'cx'), (ext, 'cy')]]
            number_shape = add_text(doc, f'workflow-step-{i}', x, y, w, h, str(i + 1), 20, GOLD, True, 'Georgia')
            number_shape.getElementsByTagName('a:pPr')[0].setAttribute('algn', 'ctr')
            number_shape.getElementsByTagName('a:bodyPr')[0].setAttribute('anchor', 'ctr')
        text(doc, 'foot', 'Leave: GM/SM can approve directly or refer to Chairman.', size=15, font='Arial')
        bounds(shape(doc, 'foot'), cx=11.3, cy=.5)
    elif original_number == 6:
        text(doc, 'TextBox 2', 'Core screens and review paths implemented locally. Account acceptance is next.', size=14, font='Arial')
        items = [('Member offices', 'Directory, contacts and filters'), ('Office memberships', 'Annual dues and receipt review'), ('Assigned leads', 'Communication and royalty'), ('Membership agreements', 'Drafts, versions and signatures'), ('DBMS subscriptions', 'Interest, agreements and receipts'), ('Market reports', 'Office requests and received reports'), ('Office Space portal', 'Posted listings and enquiry call logs'), ('Call coordination', 'Outcome, owner and next action'), ('Other operations', 'Exchanges, audits and conferences')]
        for i, (head, detail) in enumerate(items):
            target = text(doc, f'Rounded Rectangle {i+3}', [head, detail], size=14, font='Arial')
            paragraphs = target.getElementsByTagName('a:p')
            for prop in paragraphs[0].getElementsByTagName('a:rPr'):
                prop.setAttribute('sz', '1700'); prop.setAttribute('b', '1')
            for prop in paragraphs[1].getElementsByTagName('a:rPr'):
                prop.setAttribute('b', '0')
                for color in prop.getElementsByTagName('a:srgbClr'):
                    color.setAttribute('val', MUTED)
        text(doc, 'TextBox 12', 'Daily reports follow source activity. External actions are recorded confirmations.', size=12, font='Arial')
        add_text(doc, 'progress-page-number', 12.1, 6.95, .6, .3, str(output_number), 10, MUTED)
    elif original_number == 2:
        text(doc, 'subtitle', 'Daily work and management review now share connected records.', size=16, font='Arial')
        for i, (head, first, second) in enumerate([('Employee services', 'Tasks, plans and daily reports.', 'Attendance, leave, chat and files.'), ('Management services', 'Team work, reviews and decisions.', 'Evidence, notifications and history.')]):
            text(doc, f'h-{i}', head, size=24, font='Georgia')
            text(doc, f'l1-{i}', first, size=16, font='Arial')
            text(doc, f'l2-{i}', second, size=16, font='Arial')
    elif original_number == 3:
        text(doc, 'lead', ['Finish the shared layer.', 'Validate every role.'], size=30, font='Georgia')
        rows = [('Close shared-service gaps', 'Attendance corrections, support and KRA tracking.'), ('Connect management views', 'Consistent actions, balances and summaries.'), ('Validate account journeys', 'Employee, GM/SM and Chairman walkthroughs.'), ('Prepare the testing release', 'Clear test cases and controlled test records.')]
        for i, (head, detail) in enumerate(rows):
            text(doc, f'r{i}-head', head, size=17, font='Arial', bold=True)
            text(doc, f'r{i}-sub', detail, size=14, font='Arial')
    elif original_number == 8:
        rows = [('27 connected pages', 'Five sections with clear navigation.'), ('14 member profiles', 'Verified portraits and source content.'), ('7 category pages', 'Responsive layouts and media checks.')]
        for i, (head, detail) in enumerate(rows):
            text(doc, f'r{i}-head', head, size=18, font='Arial', bold=True)
            text(doc, f'r{i}-sub', detail, size=14, font='Arial')
        text(doc, 'caption', 'Built and browser-tested; hosting approval remains.', size=12, font='Arial')
        bounds(shape(doc, 'caption'), y=6.3)
        picture = doc.getElementsByTagName('p:pic')[0]
        bounds(picture, x=6.3, y=2.1, cx=6.4, cy=4.0)
        relations = minidom.parseString(parts['ppt/slides/_rels/slide8.xml.rels'])
        for relation in relations.getElementsByTagName('Relationship'):
            if relation.getAttribute('Id') == 'rId3':
                relation.setAttribute('Target', '../media/progress-lure-home.png')
        parts['ppt/slides/_rels/slide8.xml.rels'] = relations.toxml(encoding='utf-8')
        parts['ppt/media/progress-lure-home.png'] = (HOME / 'Desktop/CIRIL/CIRIL-LUXENT/artifacts/reviews/lure-new/updated-home-1440.png').read_bytes()
    elif original_number == 9:
        remove(doc, [f'{prefix}-{i}' for prefix in ['bub', 'bubtxt'] for i in range(3)])
        add_text(doc, 'testing-date', .9, 2.45, 5.3, 1.25, '15 Dec', 62, GOLD, False, 'Georgia')
        add_text(doc, 'testing-label', .9, 3.95, 5.3, .6, 'Testing-ready target', 24, INK)
        add_text(doc, 'testing-scope', .9, 4.85, 4.9, 1.1, 'Agreed core scope, ready for real users.', 18, MUTED)
        rows = [('Complete the core journeys', 'Each role can finish its required work.'), ('Reconcile records and access', 'Check balances, evidence and permissions.'), ('Prepare user acceptance', 'Test accounts, cases and named reviewers.')]
        for i, (head, detail) in enumerate(rows):
            text(doc, f'r{i}-head', head, size=17, font='Arial', bold=True)
            text(doc, f'r{i}-sub', detail, size=14, font='Arial')
        add_text(doc, 'testing-evidence', .9, 6.5, 11.4, .35, 'Delivered flows have policy, API and browser checks. Real-account UAT is next.', 13, MUTED)
    elif original_number == 10:
        for i, (when, action) in enumerate([('9–11 Dec', 'Close core gaps'), ('12–14 Dec', 'Integrated checks'), ('15 Dec', 'Begin user testing'), ('16–23 Dec', 'Fix and retest'), ('24–31 Dec', 'Harden and hand over')]):
            text(doc, f'steplab-{i}', [when, action], size=14, font='Arial', bold=False)
            bounds(shape(doc, f'steplab-{i}'), cy=.9)
        text(doc, 'dl', 'Release gates', size=15, font='Arial')
        for i, label in enumerate(['UAT', 'Recovery', 'Sign-off']):
            text(doc, f'chiptxt-{i}', label, size=14, font='Arial')
        text(doc, 'foot', 'Completion target: 31 December 2026, with business acceptance and handover.', size=16, font='Arial')
        bounds(shape(doc, 'foot'), cx=11.3, cy=.65)
    elif original_number == 11:
        rows = [('Confirm the final scope', 'Prioritise must-have workflows for December.'), ('Nominate UAT reviewers', 'Employee, GM/SM and Chairman participation.'), ('Complete hosting readiness', 'CRM access, recovery and deployment checks.'), ('Sign off after testing', 'Release after critical issues are closed.')]
        for i, (head, detail) in enumerate(rows):
            text(doc, f'nh-{i}', head, size=18, font='Arial', bold=True)
            text(doc, f'ns-{i}', detail, size=15, font='Arial')
        text(doc, 'thanks', 'Testing: 15 Dec | Completion: 31 Dec', size=25, font='Georgia')
        bounds(shape(doc, 'thanks'), cx=11.3)
    parts[filename] = doc.toxml(encoding='utf-8')

    # Update the note body through the retained slide-note relationship.
    relation_name = f'ppt/slides/_rels/slide{original_number}.xml.rels'
    relations = minidom.parseString(parts[relation_name])
    note_relation = next((item for item in relations.getElementsByTagName('Relationship') if item.getAttribute('Type').endswith('/notesSlide')), None)
    if note_relation:
        note_name = 'ppt/' + note_relation.getAttribute('Target').removeprefix('../')
        note_doc = minidom.parseString(parts[note_name])
        for item in note_doc.getElementsByTagName('p:sp'):
            placeholders = item.getElementsByTagName('p:ph')
            if placeholders and placeholders[0].getAttribute('type') == 'body':
                name = item.getElementsByTagName('p:cNvPr')[0].getAttribute('name')
                text(note_doc, name, notes[original_number], size=12, font='Arial')
        parts[note_name] = note_doc.toxml(encoding='utf-8')

# Make theme fallback consistent with the retained visual design.
theme = minidom.parseString(parts['ppt/theme/theme1.xml'])
for minor in theme.getElementsByTagName('a:minorFont'):
    minor.getElementsByTagName('a:latin')[0].setAttribute('typeface', 'Arial')
parts['ppt/theme/theme1.xml'] = theme.toxml(encoding='utf-8')
core = minidom.parseString(parts['docProps/core.xml'])
for tag, value in [('dc:title', 'CIRIL IOTS Progress Review — 8 December 2026'), ('dc:creator', 'Deva Manikanta'), ('cp:lastModifiedBy', 'CIRIL IOTS')]:
    items = core.getElementsByTagName(tag)
    if items:
        while items[0].firstChild:
            items[0].removeChild(items[0].firstChild)
        items[0].appendChild(core.createTextNode(value))
parts['docProps/core.xml'] = core.toxml(encoding='utf-8')
if not any(b'image7.png' in data for name, data in parts.items() if name.endswith('.rels')):
    parts.pop('ppt/media/image7.png', None)
with zipfile.ZipFile(OUTPUT, 'w', zipfile.ZIP_DEFLATED) as archive:
    for name, data in parts.items():
        archive.writestr(name, data)
assert hashlib.sha256(REFERENCE.read_bytes()).hexdigest() == ORIGINAL_HASH
visible = []
for number, original in enumerate(ORDER, 1):
    doc = minidom.parseString(parts[f'ppt/slides/slide{original}.xml'])
    content = '\n'.join(item.firstChild.data if item.firstChild else '' for item in doc.getElementsByTagName('a:t'))
    visible.append(f'## Slide {number}\n\n{content}\n\n### Speaker notes\n\n{notes[original]}\n')
(WORK / 'deck-content.md').write_text('\n'.join(visible), encoding='utf8')
(WORK / 'build-manifest.json').write_text(json.dumps({'output': str(OUTPUT), 'referenceSha256': ORIGINAL_HASH, 'slides': len(ORDER), 'mapping': ORDER}, indent=2), encoding='utf8')
print('Created:', OUTPUT)
print('Slides:', len(ORDER), '| Reference unchanged:', ORIGINAL_HASH)
