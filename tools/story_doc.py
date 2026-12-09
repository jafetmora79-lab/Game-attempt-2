"""Builds the story bible (.docx) from docs/story/story.json:  node tools/story_extract.js && python tools/story_doc.py"""
import json
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_BREAK
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

d = json.load(open('docs/story/story.json', encoding='utf-8'))
doc = Document()
sec = doc.sections[0]
sec.left_margin = sec.right_margin = Inches(1)
sec.top_margin = sec.bottom_margin = Inches(0.9)
st = doc.styles['Normal']
st.font.name = 'Calibri'
st.font.size = Pt(11)
for n, sz in (('Heading 1', 20), ('Heading 2', 15), ('Heading 3', 12)):
    h = doc.styles[n]
    h.font.name = 'Calibri'
    h.font.size = Pt(sz)
    h.font.color.rgb = RGBColor(0x7a, 0x2e, 0x10)

COL = {'MARA': RGBColor(0xb0, 0x7a, 0x10), 'DR. VOSS': RGBColor(0xb0, 0x3a, 0x20), 'LAB SYSTEM': RGBColor(0x1f, 0x7a, 0x55), 'NARRATION': RGBColor(0x55, 0x55, 0x88), 'RESEARCHER (narration)': RGBColor(0x55, 0x55, 0x88)}
GREY = RGBColor(0x6a, 0x6a, 0x6a)


def shade(cell, hexcol):
    tcPr = cell._tc.get_or_add_tcPr()
    sh = OxmlElement('w:shd')
    sh.set(qn('w:val'), 'clear')
    sh.set(qn('w:color'), 'auto')
    sh.set(qn('w:fill'), hexcol)
    tcPr.append(sh)


def para(text='', bold=False, italic=False, color=None, size=None, after=4, indent=None):
    p = doc.add_paragraph()
    r = p.add_run(text)
    r.bold = bold
    r.italic = italic
    if color:
        r.font.color.rgb = color
    if size:
        r.font.size = Pt(size)
    p.paragraph_format.space_after = Pt(after)
    if indent:
        p.paragraph_format.left_indent = Inches(indent)
    return p


def line(who, text, note=None):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.left_indent = Inches(0.25)
    p.paragraph_format.first_line_indent = Inches(-0.25)
    r = p.add_run(who + ':  ')
    r.bold = True
    r.font.color.rgb = COL.get(who, GREY)
    p.add_run(text)
    if note:
        n = p.add_run('   [' + note + ']')
        n.italic = True
        n.font.color.rgb = GREY
        n.font.size = Pt(9)


def label(txt):
    para(txt, bold=True, color=GREY, size=9, after=2)


def card_box(lines_, fill='F3EDE0'):
    t = doc.add_table(rows=1, cols=1)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    c = t.rows[0].cells[0]
    shade(c, fill)
    c.paragraphs[0].text = ''
    for i, s in enumerate(lines_):
        p = c.paragraphs[0] if i == 0 else c.add_paragraph()
        r = p.add_run(s)
        r.italic = True
        p.paragraph_format.space_after = Pt(2)
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def pagebreak():
    doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)


def bullets(items, indent=0.25):
    for s in items:
        para('-  ' + s, after=3, indent=indent)


# ------------------------------------------------------------------------ title
t = doc.add_paragraph()
r = t.add_run('BRED TO KILL')
r.bold = True
r.font.size = Pt(34)
r.font.color.rgb = RGBColor(0x7a, 0x2e, 0x10)
para('Story bible: the definitive revised narrative, as implemented in the game', size=14, color=GREY, after=10)
para('Compiled straight from the game files (data/cine_intro.js, data/messages.js, data/endings.js, data/lab.js, data/expedition.js, src/tutorial.js). This edition reflects the DEFINITIVE NARRATIVE REVISION. Every line below is the text the game now contains, verbatim. The pre-revision text is archived in the first edition of this document (branch docs/story-bible, commit 5c8f286).', after=8)
para('Contents', bold=True, size=13, after=2)
for s in ('1. Character canon', '2. How the player meets the story (order of experience)', '3. The opening cinematic', '4. The emails (all 20, in unlock order)', '5. The Pit: the eight opponents', '6. Underground: the three expedition levels', '7. The endings (Devourer, Nightmare, Juggernaut, and the True ending), grades and first-evolution report', '8. Continuity: resolved issues and open items', '9. Appendix: the legacy ending (deprecated)'):
    para(s, after=1, indent=0.2)
pagebreak()

# ------------------------------------------------------------------------ 1 canon
doc.add_heading('1. Character canon', 1)
canon = [
    ('THE RESEARCHER (the player)', 'Unnamed, gifted but stubborn scientist who spent years researching directed biological adaptation. His goal was never a perfect organism but one capable of overcoming its own biological limitations. Specimen 007 is his original creation. Funded by Voss Biotech under Dr. Voss until the funding is withdrawn; he continues independently. Resourceful, obsessive and increasingly willing to take risks; his weakness is that he cannot abandon a scientific question because answering it might be dangerous. Silent during gameplay and in the ending cinematics; his opening narration, the True ending narration (internal reflection, not spoken dialogue) and his automatic written replies are permitted.'),
    ('DR. AUGUSTIN VOSS', 'Research Director of Voss Biotech, thirty years of scientific experience. Accomplished but conservative, bitter and dismissive; convinced that predictable biological engineering beats uncontrolled adaptation. He genuinely believes the project has failed and lets the researcher keep Specimen 007 because he considers it commercially worthless. NOT a secret villain: he does not own the Pit, employ Mara, breed its champions or manipulate the researcher. After the opening he returns only in the Devourer ending, where he admits he was wrong, apologizes and restores funding.'),
    ('MARA', 'Manager and promoter of the Pit. Practical, observant, financially minded and naturally sarcastic. Approaches the researcher as a business opportunity, becomes fascinated by the research, then financial partner, then trusted laboratory collaborator (procurement, contracts, logistics). Not a geneticist; never works for Voss. Her concern for the researcher and 007 gradually outweighs her financial interest (her "We split the winnings" sign-off disappears after the first emails). Always calls the researcher "Doc".'),
    ('SPECIMEN 007', 'The researcher\'s original experimental organism. The sample recovered from the abandoned excavation gives it the adaptive capability the researcher had failed to achieve. It responds to its environment, nutrition and genetic modification; its three lineages are distinct evolutionary responses to the challenges imposed on it. A living creature, not merely a weapon. ("Program 007" is the research project.)'),
    ('THE PIT', 'An independent underground biological fighting organization. Competitors come from private breeders, independent researchers, collectors and commercial laboratories. The Pit Registry handles registration, rankings, contracts and prize distribution; Mara manages the arena and promotes its fighters. Voss has no operational relationship with the Pit.'),
    ('UNDERGROUND FACILITIES', 'The abandoned excavation connects to a network of discontinued subterranean research facilities. Cold Storage, the Incubation Wing and Voss\'s Vault are remnants of earlier attempts to study and exploit unusual organisms. Voss formerly supervised research in the deepest facility, which is no longer operational under his authority. The dangerous organisms are surviving experiments and uncontrolled biological growth.'),
    ('OTHER VOICES', 'PIT REGISTRY (entries@thepit.reg): automated notices only. LAB SYSTEM (system@backroom.lab): the researcher\'s own equipment, capitals. SALVAGE DRONE (drone@backroom.lab): recovered documents from below ground.'),
]
for n, tx in canon:
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(6)
    r = p.add_run(n + '.  ')
    r.bold = True
    p.add_run(tx)

# ------------------------------------------------------------------------ 2 order
doc.add_heading('2. How the player meets the story', 1)
for i, s in enumerate([
    'Opening cinematic (new campaign): the researcher narrates; three emails appear on a mail screen.',
    'Laboratory tutorial: Specimen inspection, drone run, feeding. Emails arrive as the campaign unlocks them (section 4).',
    'First evolution to Stage II: the Lab System analysis report (section 7).',
    'The Pit: eight championship fights, each with an introduction card (section 5).',
    'Underground expeditions: three levels, each with a boss and one recovered document (section 6, emails 18-20).',
    'Stage III lineage choice (Juggernaut / Devourer / Nightmare).',
    'Beat the Sovereign (fight 8): the ending for the chosen lineage plays; once all three are cleared, the True ending opens.'], 1):
    para('%d.  %s' % (i, s), after=3, indent=0.2)
pagebreak()

# ------------------------------------------------------------------------ 3 opening
doc.add_heading('3. The opening cinematic', 1)
para('Seven scenes; the place card is the small caption in the corner. Captions are the researcher\'s narration. The player\'s name replaces "Specimen 007"/"007" on screen when the creature has been named (a game feature).', italic=True, color=GREY)
for i, sc in enumerate(d['intro']):
    head = 'Scene %d' % (i + 1)
    if sc['place']:
        head += '  -  ' + sc['place']
    elif i == 5:
        head += '  -  SPECIMEN 007 (no place card)'
    elif i == 6:
        head += '  -  TITLE CARD'
    doc.add_heading(head, 3)
    for tx in sc['lines']:
        line('RESEARCHER (narration)', tx)
    if i == 6:
        para('Then the BRED TO KILL logo.', italic=True, color=GREY, indent=0.25)
doc.add_heading('Emails shown on the in-cinematic mail screen (scene 2)', 3)
para('Excerpts of emails 1, 2 and 4. The inbox versions are in section 4.', italic=True, color=GREY)
for m in d['messages']:
    if m.get('cine'):
        s = d['senders'][m['from']]
        label('%s  <%s>   subject: %s' % (s['name'], s['email'], m['title']))
        for c in m['cine']:
            para(c, italic=True, indent=0.25)
doc.add_heading('Other text drawn into the opening (not narrative changes)', 3)
para('Mail screen: ' + ';  '.join('"%s"' % a for a in d['introArt']) + '.', after=6, size=10)
pagebreak()

# ------------------------------------------------------------------------ 4 emails
UNLOCK = {
    'termination': 'Day one (shown in the opening).', 'maraTip': 'Day one (shown in the opening).', 'diag007': 'Day one.', 'maraHello': 'Day one (shown in the opening).',
    'firstHunt': 'After the first successful drone extraction.', 'lab2': 'When money and materials cover the next laboratory upgrade (and one extraction is done).',
    'evo2': 'On reaching Stage II.', 'evo4combat': 'On reaching Stage IV.', 'adapt2combat': 'When any genetic adaptation reaches level 2.', 'geneInvest': 'After the first successful drone extraction.',
    'geneStable': 'At Stage II, after beating the Leech.', 'invitePit': 'When the first Pit fight becomes available.', 'winDebut': 'After beating the Leech.', 'spitterWin': 'After beating the Spitter.',
    'vossData': 'After the lineage is chosen (Stage III or later).', 'butcherWin': 'After beating the Butcher, while the lab is below level 3.', 'vesperWin': 'After beating Vesper.',
    'logCold': 'After the Frostback (Cold Storage boss) is defeated.', 'logHatch': 'After the Brood Mother (Incubation Wing boss) is defeated.', 'logVault': 'After the Warden (Voss\'s Vault boss) is defeated.',
}
doc.add_heading('4. The emails (in unlock order)', 1)
para('Sender, address, type, unlock condition, body and signature, exactly as the game shows them. Ids and unlock conditions are unchanged from the original game.', italic=True, color=GREY)
for i, m in enumerate(d['messages'], 1):
    s = d['senders'][m['from']]
    doc.add_heading('%d. %s' % (i, m['title']), 3)
    label('FROM: %s <%s>   |   TYPE: %s   |   UNLOCKS: %s' % (s['name'], s['email'], m['kind'], UNLOCK.get(m['id'], '')))
    for ln in m['text'].split('\n'):
        if ln.strip():
            para(ln, indent=0.25, after=3)
    if m.get('alt'):
        para('Variant when this email arrives AFTER email 15 (the final three paragraphs are replaced):', bold=True, size=9, color=GREY, indent=0.25, after=2)
        for ln in m['alt']['text'].split('\n')[-3:]:
            para(ln, italic=True, indent=0.45, after=2)
    para('Signature: ' + '  /  '.join(m['sig'] or s['sig']), size=9, color=GREY, indent=0.25, after=8)
pagebreak()

# ------------------------------------------------------------------------ 5 champions
doc.add_heading('5. The Pit: the eight opponents', 1)
para('Introduction card text shown before each championship fight (subtitle, description, combat tip).', italic=True, color=GREY)
for c in d['champs']:
    it = c.get('intro') or {}
    doc.add_heading('%s  -  %s' % (it.get('round', ''), c['name']), 3)
    para('Tagline: ' + (c.get('text') or '') + '   |   Subtitle: ' + (it.get('sub') or '') + '   |   Prize: $%s' % c['prize'][0], size=9, color=GREY, after=2)
    para(it.get('desc') or '', indent=0.25, after=2)
    para('Tip shown: ' + (it.get('intel') or ''), italic=True, indent=0.25, after=6)

# ------------------------------------------------------------------------ 6 levels
doc.add_heading('6. Underground: the three expedition levels', 1)
para('Level descriptions are stored in data/expedition.js (field lore) but no screen has a slot for them yet, so they are not displayed in-game.', italic=True, color=GREY)
boss = {b['id']: b['name'] for b in d['bosses']}
for l in d['levels']:
    doc.add_heading('Level %d: %s' % (l['id'], l['name']), 3)
    para(l['lore'] or '', indent=0.25)
    para('Floors: ' + ', '.join('%d. %s' % (i + 1, f) for i, f in enumerate(l['floors'])) + '   |   Boss: %s   |   Organ: %s   |   Danger %d/5' % (boss.get(l['boss'], l['boss']), l['part'], l['danger']), size=9, color=GREY, indent=0.25)
doc.add_heading('Lineages (chosen at Stage III)', 3)
for l in d['lineages']:
    para('%s  (%s)  -  ability %s: %s  |  play style: %s' % (l['name'], l['kind'].title(), l['ability']['name'].title(), l['ability']['text'].capitalize(), l['style'].capitalize()), after=3, indent=0.2)
pagebreak()

# ------------------------------------------------------------------------ 7 endings
NAMES = {'devourer': 'THE DEVOURER ENDING  -  VINDICATION', 'nightmare': 'THE NIGHTMARE ENDING  -  UNLEASHED', 'juggernaut': 'THE JUGGERNAUT ENDING  -  THE UNBREAKABLE', 'true': 'THE TRUE ENDING  -  ASCENSION'}
WHEN = {'devourer': 'Plays after beating the Sovereign with a Devourer lineage. The only ending in which Voss returns and restores funding.', 'nightmare': 'Plays after beating the Sovereign with a Nightmare lineage. The creature escapes; the researcher and Mara hunt it. Voss does not appear.', 'juggernaut': 'Plays after beating the Sovereign with a Juggernaut lineage. It cannot be contained, and stays by choice. Voss does not appear.', 'true': 'Opens once all three lineage endings have been seen. A symbolic, retrospective conclusion: the three campaigns are alternative outcomes, not one literal timeline. Voss does not appear.'}
ART = {'dev_1': 'The Pit after the final bell', 'dev_2': 'The specimen, with foreign plating', 'dev_3': 'Voss enters', 'dev_4': 'Closing look at the tank',
       'nm_1': 'The empty tank', 'nm_2': 'Security footage and damaged ventilation', 'nm_3': 'The industrial district at dawn',
       'jug_0': 'Victory and invitation to the test', 'jug_2': 'The load test', 'jug_3': 'The aftermath',
       'true_1': 'The Ascension Chamber', 'true_2': 'The director\'s office, three monitors', 'true_3': 'The laboratory, shifting containment light'}
doc.add_heading('7. The endings', 1)
para('Scene by scene. Dialogue is verbatim; "[pause]" marks a short beat before the next line. Each ending also shows a campaign summary (statistics and fighting-style grade).', italic=True, color=GREY)
for k in ('devourer', 'nightmare', 'juggernaut', 'true'):
    doc.add_heading(NAMES[k], 2)
    para(WHEN[k], italic=True, color=GREY)
    seen_art = {}
    for sc in d['endings'][k]['scenes']:
        if 'open' in sc:
            card_box(['TITLE CARD:  ' + sc['open'][0], sc['open'][1]])
        elif 'card' in sc:
            doc.add_heading('Epilogue card', 3)
            card_box(sc['card'])
        elif 'summary' in sc:
            para('[Campaign summary screen: lineage, final stage, record, style grade' + (' - all three lineages' if sc['summary'] == 'all' else '') + ']', italic=True, color=GREY)
        elif 'closing' in sc:
            doc.add_heading('Closing lines', 3)
            card_box(sc['closing'] + ['BRED TO KILL'])
        else:
            seen_art[sc['art']] = seen_art.get(sc['art'], 0) + 1
            doc.add_heading('Scene: ' + ART.get(sc.get('art'), sc.get('art') or '') + (' (continued, same picture)' if seen_art[sc['art']] > 1 else ''), 3)
            for ln in sc['lines']:
                line(ln[0][0], ln[1], note=('pause' if len(ln) > 2 and ln[2] else None))
    if k != 'true':
        pagebreak()

doc.add_heading('Fighting-style grade: wording', 3)
rows = d['rows']
for k in ('devourer', 'nightmare', 'juggernaut'):
    para('%s  (graded on %s)' % (k.upper(), ', '.join(rows[k])), bold=True, after=2)
    for band, name in zip(d['flavor'][k], ('A (90+)', 'B (80+)', 'C (70+)', 'D (60+)', 'F (below 60)')):
        para('%s:  %s' % (name, band), indent=0.25, after=2)
doc.add_heading('First-evolution report (typed on screen in the tutorial, and email 7)', 3)
for tx in d['tutorialReport']:
    para(tx, indent=0.25, after=2)
pagebreak()

# ------------------------------------------------------------------------ 8 continuity
doc.add_heading('8. Continuity: resolved issues and open items', 1)
doc.add_heading('A. Resolved by the revision (archive of the first edition\'s flags)', 2)
resolved = [
    ('Where did Specimen 007 come from?', 'It is the researcher\'s own creation; the excavation sample gave it the missing adaptability. The recovered documents no longer claim 007 was a Voss project.'),
    ('Did Voss plan this?', 'No. He withdrew funding believing the project failed, kept no interest in 007, and is only surprised in the Devourer ending. All "keep the researcher, collect what it becomes" lines are gone.'),
    ('Voss\'s years of experience', 'Thirty years everywhere.'),
    ('Whose side is Mara on?', 'The researcher\'s: promoter, then partner, then laboratory collaborator. Nobody calls Voss "Boss"; she never works for him.'),
    ('How do the Pit and Voss Biotech relate?', 'They do not. Vesper and the Sovereign are independent Pit competitors from other breeders.'),
    ('Where are the expedition levels?', 'Discontinued underground facilities connected to the excavation; Voss formerly supervised the deepest. The Juggernaut stress test is the researcher\'s own chamber.'),
    ('Who is in the lab in the Nightmare ending?', 'Nobody: Voss no longer appears; Mara reviews the security recording.'),
    ('Size of the audience', 'No exact audience figures remain.'),
    ('Names for the project', '"Program 007" for the project, "Specimen 007" for the organism.'),
    ('Funding in three different ways', 'Only the Devourer ending restores funding; the others do not mention it; the True ending is explicitly a symbolic retrospective of three alternative outcomes.'),
    ('The Sovereign\'s plating', 'The Sovereign is an independent champion; its armor is simply taken from the arena floor by the Devourer.'),
    ('The Butcher', 'Now has a complete introduction (subtitle, description, tip). (The first edition of this document wrongly reported it had none; it had an older description in a different card layout, now replaced.)'),
]
for h, b in resolved:
    para(h + ':  ' + b, after=4, indent=0.2)
doc.add_heading('B. Open items to confirm', 2)
open_items = [
    'EMAIL ORDER: email 15 (lineage chosen, Stage III+) can arrive before email 14 (Spitter beaten). When 14 arrives after 15, the game shows the approved late wording for its last three paragraphs. If both arrive in the same moment, the normal wording is shown. No other order issue was found.',
    'ARTWORK: nm_2 (Nightmare scene 2) and true_2 (True scene 2) each show a seated male silhouette at a console/desk that previously represented Voss. With Voss removed it reads as the researcher. No Voss-specific detail is visible; confirm this is acceptable. dev_3 and dev_4 show Voss and Mara as intended.',
    'TEXT DRAWN INTO THE OPENING MAIL SCREEN (code, not artwork): the status row "SPECIMEN 007 / DISPOSAL PENDING" still appears beside Voss\'s email, which now says the researcher may keep the specimen. Not changed: exact replacement text is needed.',
    'TEXT DRAWN INTO THE TRUE ENDING SUMMARY: "THREE LINES, THREE GRADES" and "Same specimen. Three hands on the controls." were not part of the supplied text and are unchanged.',
    'TYPOGRAPHY: the pixel font has no em dash, so em dashes in the supplied text appear as hyphens (for example "SPECIMEN 007 - CHAMPION", "PROGRAM 007: FUNDING TERMINATED", "winnings-"). The opening title card shows "CHAMPIONS AREN\'T BORN." and "THEY\'RE BRED." on two lines under the logo.',
    'OPENING SCENE 6 has no place card in the existing structure; the supplied heading "SPECIMEN 007" was treated as a scene label.',
    'BUTCHER CARD: its old "FIGHTING STYLE: Heavy / Aggressive" line is dropped when the new text leaves no room. The tagline "HEAVY, AGGRESSIVE" still appears on the fight list.',
    'EXPEDITION DESCRIPTIONS exist as data (data/expedition.js, field lore) but no screen shows them yet.',
    'PACING: the endings are longer (about two minutes each) because the approved scripts are longer. All remain skippable.',
]
bullets(open_items)
pagebreak()

# ------------------------------------------------------------------------ 9 appendix
doc.add_heading('9. Appendix: the legacy ending (deprecated)', 1)
para('data/cinematics.js still contains the original single ending. It is UNREACHABLE: data/endings.js redefines the "ending" id to play the current lineage\'s ending. It is kept only as a record, marked deprecated, and its Voss lines contradict the approved story. For reference, its text:', italic=True, color=GREY)
card_box(['CHAMPIONSHIP COMPLETE', 'SPECIMEN 007 - CHAMPION'])
line('VOSS', '"Your specimen has exceeded every projected biological limit."')
line('VOSS', '"I was wrong."')
line('MARA', '"Not bad for a failed experiment, Doc."')
para('Then a summary and: "They engineered their champions."  "You raised yours."  BRED TO KILL.', after=8)

out = 'docs/story/BRED_TO_KILL_story_bible.docx'
doc.save(out)
print('saved', out)
