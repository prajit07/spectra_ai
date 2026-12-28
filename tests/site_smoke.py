"""Local synthetic regression for site scope, review storage and change history."""
import csv, os, sys
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
with sync_playwright() as p, TemporaryDirectory() as folder:
    browser = p.chromium.launch(executable_path=os.getenv('BROWSER_BIN') or None, args=['--disable-gpu'])
    errors = []
    def start(storage=None):
        page = browser.new_page(storage_state=storage)
        page.set_default_timeout(6500)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/api/warnings*', lambda route: route.abort())
        page.goto(sys.argv[1])
        return page
    page = start()
    def click(text):
        page.get_by_role('button', name=text, exact=True).first.click()
    def observation(n):
        click('Site history')
        page.get_by_label('Remember training workspace').check()
        page.get_by_label('Source reference').fill(f'Training capture {n}')
        page.get_by_text('Payment, capture and domain details').click()
        page.get_by_label('Printed payment ID').fill(f'pay{n}@demo')
        page.get_by_label('Decoded QR payment ID').fill('other@demo')
        click('Save observations')
    click('Import complaints')
    page.locator('dialog input[type=file]').set_input_files(dict(name='daily.csv', mimeType='text/csv',
        buffer=b'Complaint ID,Crime Additional Information\nDAILY-1,Visit alpha.test or beta.test and send a gift card.\n'))
    assert page.get_by_label('Website assessment').input_value()=='DAILY-1 / alpha.test'
    observation(1)
    click('Review case')
    page.get_by_label('Remarks').fill('Check conflicting instructions')
    page.get_by_label('Conflicting payment instructions').check()
    click('Save decision')
    page.wait_for_function("JSON.parse(localStorage.getItem('spectra.synthetic.workspace.v2')).history.some(r=>r.kind==='Decision')")
    state = page.context.storage_state()
    page.context.close()
    page = start(state)
    click('Review case')
    assert page.get_by_label('Remarks').input_value()=='Check conflicting instructions'
    page.keyboard.press('Escape')
    observation(2)
    click('Review case')
    assert page.get_by_label('Remarks').input_value()==''
    page.keyboard.press('Escape')
    click('Site history')
    page.get_by_text('pay1@demo → pay2@demo',exact=False).first.wait_for()
    page.get_by_text('Decision · ',exact=False).first.wait_for()
    page.keyboard.press('Escape')
    click('Complaint inbox')
    click('Export')
    with page.expect_download() as event:
        click('CSV')
    with open(event.value.path(), encoding='utf-8-sig') as f:
        rows=[r for r in csv.DictReader(f) if r['Complaint ID']=='DAILY-1']
    assert len(rows)==2 and 'pay2@demo' in rows[0]['Payment IDs'] and not rows[1]['Payment IDs']
    assert all(r['Verification']=='Pending' for r in rows)
    assert not errors,errors
    browser.close()
    print('Site history passed.')
