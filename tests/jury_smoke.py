"""Exercise synthetic data only. Run against a local preview server."""
from playwright.sync_api import sync_playwright
import os, sys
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
    with ZipFile(download('DOCX')) as doc:
        assert b'NCRP-26041' in doc.read('word/document.xml')
    page.evaluate('window.print=()=>{}')
    click('Print / Save PDF')
    assert 'NCRP-26041' in page.locator('#printable').text_content()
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
    page.locator('a[href="/ledger/"]').click()
    click('Load synthetic example')
    page.locator('#clear-case:enabled').wait_for()
    assert not errors, errors
    print('Jury workflow passed.')
