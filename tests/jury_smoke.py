"""Exercise synthetic data only. Run against a local preview server."""
from playwright.sync_api import sync_playwright
import json, os, sys
from pathlib import Path
from zipfile import ZipFile
from tempfile import TemporaryDirectory
with sync_playwright() as p, TemporaryDirectory() as folder:
    b = p.chromium.launch(executable_path=os.getenv('BROWSER_BIN') or None, args=['--disable-dev-shm-usage', '--disable-gpu'], headless=True)
    page = b.new_page(color_scheme='light', viewport={'width': 1366, 'height': 768})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: print(msg.text[:220]) if msg.type == 'error' else None)
    page.set_default_timeout(40000)
    # Offline fixtures keep this test deterministic. No network call uses a case value.
    calls = []
    def serve_list(route):
        url = route.request.url.split('/api/warnings',1)[1]
        calls.append(url)
        if url == '?part=0':
            route.fulfill(json=[['listed.example',71,1797597000000],['summit.test',72,1797597000000]],headers={'X-List-Version':'a'*64})
        elif url == '':
            route.fulfill(json={'source':'CERT Polska','count':2,'version':'a'*64,'parts':1,'fetchedAt':1797597000000})
        else:
            route.abort()
    page.route('**/api/warnings*',serve_list)
    page.goto(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:4173/', wait_until='networkidle')

    def click(name):
        (page.locator('dialog') if page.locator('dialog').count() else page).get_by_role('button', name=name, exact=True).first.click()

    def contains(value, timeout=5000):
        page.get_by_text(value, exact=False).first.wait_for(timeout=timeout)

    def close():
        page.keyboard.press('Escape')

    def download(name):
        with page.expect_download(timeout=15000) as evt:
            click(name)
        path = Path(folder) / evt.value.suggested_filename
        evt.value.save_as(path)
        assert path.stat().st_size > 70
        return path
    contains('northstar-yield.test')
    assert page.locator('.ring strong').inner_text() == '90'
    assert not page.get_by_text('Draft notice').count()
    contains('No listed domain or parent found')
    click('Database check')
    click('Show a listed example')
    contains('record #71')
    page.get_by_label('Domain or URL').fill('hxxps://pay[.]listed[.]example/pay')
    contains('is a subdomain of listed[.]example')
    assert calls == ['', '?part=0']
    close()
    assert page.locator('.ring strong').inner_text() == '90'
    # Social signals remain independent of the officer's notice decision.
    click('Social media')
    assert page.url.endswith('#social-media')
    contains('Possible impersonation')
    contains('predates account creation')
    assert page.locator('.sm-link').count() == 3
    page.get_by_label('Handle', exact=True).fill('@northstardesk')
    page.get_by_label('Website', exact=True).fill('northstar.test')
    page.get_by_label('UPI ID', exact=True).fill('northstar@demo')
    contains('No mismatch found')
    page.get_by_label('Website', exact=True).fill('listed.example')
    contains('record #71')
    assert json.loads(download('Export JSON').read_text())['publicWarningList']['matches'][0]['recordId']==71
    click('Reset')
    click('Screenshot analysis')
    page.locator('.sm-image img').wait_for()
    sample=download('PNG')
    click('Analyze screenshot')
    contains('QR matches visible UPI', 40000)
    findings=json.loads(download('Export JSON').read_text())
    assert findings['publicWarningList']['status']=='No match'
    assert 'northstar-yield.test' in findings['publicWarningList']['domains']
    assert findings['fields']['handles']==['@northstar_desk']
    assert findings['fields']['upi']==['orbit47@demo']
    assert findings['fields']['qrId']=='orbit47@demo'
    assert len(findings['matches'])==3
    assert 'Guaranteed returns' in findings['fields']['flags']
    click('Compare extracted profile')
    contains('Possible impersonation')
    assert page.get_by_label('Handle', exact=True).input_value()=='@northstar_desk'
    profile=json.loads(download('Export JSON').read_text())
    assert profile['imageHash']==findings['image']['hash']
    page.locator('.sm-case select').select_option('NCRP-26008')
    contains('No mismatch found')
    click('Screenshot analysis')
    assert page.get_by_role('button',name='Export JSON',exact=True).is_disabled()
    uploader=page.locator('.sm-work input[type=file]')
    uploader.set_input_files({'name':'invalid.png','mimeType':'image/png','buffer':b'invalid'})
    contains('Image could not be decoded')
    uploader.set_input_files(sample)
    contains('Local screenshot')
    click('Analyze screenshot')
    contains('QR matches visible UPI',40000)
    uploaded=json.loads(download('Export JSON').read_text())
    assert uploaded['image']['hash']==findings['image']['hash']
    assert uploaded['source']=='Local image'
    assert uploaded['complaint']=='NCRP-26008'
    click('Compare extracted profile')
    contains('Account history is unavailable')
    click('Screenshot analysis')
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':1366,'height':768})
    page.locator('.sm-link').filter(has_text='NCRP-26041').first.click()
    click('Complaint')
    assert not page.get_by_text('Draft notice').count()
    click('Ask SPECTRA')
    click('Which complaints overlap?')
    assert 'NCRP-26038' in page.locator('dialog .hint').inner_text()
    close()
    click('Run analysis')
    contains('Cross-check', 40000)
    click('View activity')
    click('Complaint')
    page.locator('.node.payment').click()
    contains('NCRP-26038')
    click('Open evidence')
    click('Verify integrity')
    contains('Current PNG matches')
    print('Verified digest', flush=True)
    click('Read image')
    contains('OCR confidence', 40000)
    contains('QR payment ID')
    assert 'orbit47%40demo' in page.locator('pre').last.inner_text()
    assert 'Northstar' in page.locator('pre').first.inner_text()
    close()
    click('Review case')
    page.get_by_label('Remarks').fill('Payment ID is reused, recipient needs verification.')
    assert page.get_by_role('button', name='Save decision').is_disabled()
    page.get_by_label('Reused payment ID').check()
    click('Save decision')
    click('Draft notice')
    assert page.get_by_role('button',name='DOCX',exact=True).is_disabled()
    click('Fill demo officer and recipient')
    page.get_by_label('Officer name').fill('K. Test')
    assert 'K. Test' in page.locator('.signature').inner_text()
    close()
    click('Notices')
    page.locator('.listrow').first.get_by_role('button',name='Draft notice').click()
    assert page.get_by_label('Officer name').input_value()=='K. Test'
    click('Next · Recipient')
    click('Next · Notice')
    for i in (2,3):
        click('Add link')
        page.get_by_label('URL '+str(i),exact=True).fill('https://demo.test/item/'+str(i))
    click('Preview notice')
    emblem = 'Tamil Nadu Police Cyber Crime Wing emblem'
    def check_emblem(container):
        logo = page.locator(container).get_by_alt_text(emblem, exact=True)
        assert logo.count() == 1
        assert logo.evaluate('img => img.complete && img.naturalWidth === 225 && img.naturalHeight === 225 && getComputedStyle(img).filter === "none"')
        assert not page.locator(container + ' img[src="/mark.svg"]').count()
    check_emblem('.paperscroll')
    click('Next page')
    assert 'item/3' in page.locator('[data-sheet="2"]').inner_text()
    def check_letter(text):
        assert 'K. Test' in text
        for tag in ('Reviewed by','SHA-256','Capture ','capture time','digest of the image','Demo officer'):
            assert tag not in text, tag
    check_letter(page.locator('.paperscroll').inner_text())
    with ZipFile(download('DOCX')) as doc:
        check_letter(doc.read('word/document.xml').decode('utf8'))
        xml = doc.read('word/document.xml')
        assert emblem.encode() in xml and b'SPECTRA AI' not in xml
        assert b'<a:blip r:embed=' in xml
        images = [name for name in doc.namelist() if name.startswith('word/media/') and name.endswith('.png')]
        assert len(images) == 1
        assert doc.read(images[0]) == (Path(__file__).resolve().parents[1] / 'src/assets/notice-emblem.png').read_bytes()
        assert b'K. Test' in doc.read('word/document.xml')
        assert b'item/3' in doc.read('word/document.xml')
        assert b'NCRP-26041' in doc.read('word/document.xml')
    page.evaluate('window.print=()=>{}')
    click('Print / Save PDF')
    assert 'NCRP-26041' in page.locator('#printable').text_content()
    check_letter(page.locator('#printable').text_content())
    check_emblem('#printable')
    assert len(page.pdf()) > 2000
    close()
    click('Monitoring')
    click('Replay check')
    contains('orbit52@demo')
    click('Investigation')
    assert not page.get_by_text('Draft notice').count()
    click('Complaint inbox')
    click('Export')
    report = download('CSV')
    assert 'NCRP-26038' in report.read_text(encoding='utf8')
    with ZipFile(download('XLSX')) as x:
        assert 'xl/workbook.xml' in x.namelist()
    close()
    click('Import complaints')
    demo = download('Download sample CSV')
    page.locator('dialog input[type=file]').set_input_files(demo)
    contains('NCRP-26055')
    contains('record #72')
    click('Run analysis')
    contains('Prioritize review of the public warning')
    assert 'record #72' in page.locator('dialog').inner_text()
    click('View activity')
    click('Complaint inbox')
    click('Export')
    assert '#72' in download('CSV').read_text(encoding='utf8')
    close()
    click('Investigation')
    click('Reset demo')
    click('Restore sample cases')
    for w, h in [(390, 844), (1280, 720), (1366, 768), (1440, 900)]:
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_timeout(120)
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        assert len(page.screenshot(full_page=True)) > 10000
    for code in ['ta', 'hi', 'te', 'ml', 'en']:
        page.locator('header select').select_option(code)
        page.locator('html[lang=' + code + ']').wait_for()
    click('Theme')
    page.locator('html[data-mode=dark]').wait_for()
    page.locator('header button').last.click()
    page.get_by_label('Reading magnifier').check()
    close()
    assert page.locator('.lens').is_visible()
    with page.expect_popup() as popup:
        page.locator('a[href="/ledger/"]').click()
    page=popup.value
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_default_timeout(12000)
    contains('11,96,800')
    page.get_by_label('Flow direction').select_option('INBOUND')
    contains('3,20,000')
    page.get_by_label('Flow direction').select_option('BOTH')
    click('Network graph')
    page.locator('canvas').first.wait_for()
    click('Complaints')
    page.get_by_text('CMP-2026-MUM-1042', exact=True).click()
    click('Trace this account')
    page.get_by_label('Target Account').select_option('ACC-3106')
    contains('4,45,500')
    assert 'RING-1' in download('Export trail').read_text(encoding='utf8')
    demo=download('Sample CSV')
    page.locator('input[type=file]').set_input_files(demo)
    contains('Session import')
    click('Reset')
    raw = {
        'accounts': [{'id':'S1','name':'Test sender'}, {'id':'R1','name':'Test recipient'}],
        'transactions': [{'id':'T01','sender':'S1','receiver':'R1','amount_paise':12345,
                         'channel':'UPI','timestamp':'2026-01-01T05:31:00+05:30','is_suspicious':True}],
        'complaints': [{'id':'C01','account':'R1','transfer':'T01','amount_lost_inr':120},
                       {'id':'C02','account':'S1','transfer':None}]
    }
    fixture=Path(folder)/'test.json'
    fixture.write_text(json.dumps(raw),encoding='utf8')
    page.locator('input[type=file]').set_input_files(fixture)
    contains('₹123.45')
    contains('Status unspecified for 1')
    click('T01')
    click('C01')
    contains('Reported loss · ₹120')
    close()
    click('Complaints')
    page.get_by_label('Filter complaints').select_option('account')
    click('C02')
    contains('No transfer reference supplied')
    click('Trace this account')
    assert page.locator('#target').input_value()=='S1'
    assert 'UNSPECIFIED' in download('Export trail').read_text(encoding='utf8')
    page.locator('input[type=file]').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{}'})
    contains('Current dataset unchanged')
    click('All transfers')
    contains('T01')
    page.set_viewport_size({'width':390,'height':844})
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    page.goto(page.url.split('/ledger/')[0]+'/reports/')
    click('Load synthetic example')
    page.locator('#clear-case:enabled').wait_for()
    page.locator('#import-file').set_input_files(fixture)
    page.locator('#count-transfers:text-is("1")').wait_for()
    contains('T01')
    assert not errors, errors
    print('Jury workflow passed.')
