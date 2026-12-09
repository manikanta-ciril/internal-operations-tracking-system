import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

const TARGET_URL=process.env.IOTS_TEST_URL||'http://localhost:5174';
const output=process.env.IOTS_PICKER_RESULTS||'test-results/member-office-select';
fs.mkdirSync(output,{recursive:true});
const offices=[
  {id:'1001',name:'Alpha Property Partners',location:'Hyderabad',zone:'South'},
  {id:'1002',name:'Cedar Commercial',location:'Bengaluru',zone:'South'},
  {id:'1003',name:'Northline Realty',location:'Delhi',zone:'North'},
  {id:'1004',name:'Westfield Commercial Property Advisory and Investment Services Private Limited',location:'Mumbai',zone:'West'},
  {id:'1005',name:'Rivergate Offices',location:'Hyderabad',zone:'South'},
];
const browser=await chromium.launch({channel:'msedge',headless:false});
const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));
try{
  await page.goto(TARGET_URL);
  await page.evaluate(async offices=>{
    const React=(await import('/node_modules/.vite/deps/react.js')).default;
    const dom=await import('/node_modules/.vite/deps/react-dom_client.js');
    const {default:Picker}=await import('/src/features/crm/MemberOfficeSelect.jsx');
    const {default:Dialog}=await import('/src/features/crm/CollectionDialog.jsx');
    const {Button}=await import('/src/shared/work-ui/button.jsx');
    await import('/src/features/employee-workspace/styles/employee-work.css');
    await import('/src/features/operations/operations.css');
    document.body.innerHTML='<main class="employee-workspace"><div id="office-picker-test"></div></main>';
    const style=document.createElement('style');style.textContent='body{margin:0;background:#f8f7f4}.employee-workspace{--surface:#fff;--surface-soft:#f8f7f4;--ink:#202830;--muted:#62655f;--border:#e5e3dc;--gold-ink:#805c32;font:14px system-ui;padding:32px}.picker-preview{max-width:960px;margin:auto}.picker-preview h1{font-size:24px}.picker-preview form,.picker-preview .states{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin-bottom:32px}.picker-preview form>button{grid-column:1/-1;justify-self:start}*{box-sizing:border-box}@media(max-width:600px){.employee-workspace{padding:16px}.picker-preview form,.picker-preview .states{grid-template-columns:minmax(0,1fr)}}';document.head.append(style);
    const root=(dom.createRoot||dom.default.createRoot)(document.getElementById('office-picker-test'));
    window.openOfficePickerDialog=()=>root.render(React.createElement(Dialog,{title:'Office selection test',onClose:()=>{window.officeDialogClosed=true;root.unmount();}},React.createElement(Picker,{label:'Dialog member office',offices,required:true})));
    root.render(React.createElement('div',{className:'picker-preview'},
      React.createElement('h1',null,'Choose member offices'),
      React.createElement('p',null,'Search by office name, city or zone. Selected offices stay visible.'),
      React.createElement('form',{onSubmit:event=>{event.preventDefault();window.savedOfficeValues=[...new FormData(event.currentTarget)];}},
        React.createElement(Picker,{label:'Member office',name:'officeId',offices,required:true}),
        React.createElement(Picker,{label:'Offices providing inputs',name:'expectedOfficeIds',offices,multiple:true,required:true}),
        React.createElement(Button,{type:'submit'},'Save selection')),
      React.createElement('h2',null,'Field states'),
      React.createElement('div',{className:'states'},
        React.createElement(Picker,{label:'Office filter',name:'officeFilter',offices,placeholder:'All offices'}),
        React.createElement(Picker,{label:'Assigned office',offices,defaultValue:'1004',disabled:true}),
        React.createElement(Picker,{label:'Loading offices',offices:[],loading:true}),
        React.createElement(Picker,{label:'Office with error',offices,error:'Office list could not be refreshed. Try again.'}),
        React.createElement(Picker,{label:'Empty directory',offices:[]}),
        React.createElement(Picker,{label:'Previously assigned office',offices:[],defaultValue:'inactive',retainedName:'Inactive member office',disabled:true}))));
  },offices);
  await page.getByRole('heading',{name:'Choose member offices'}).waitFor();
  await page.getByRole('button',{name:'Save selection',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.savedOfficeValues),undefined);
  assert.equal(await page.locator('.member-office-error').filter({hasText:'to continue'}).count(),2);
  await page.getByRole('button',{name:'Member office',exact:true}).click();
  let search=page.getByRole('combobox',{name:'Search member office',exact:true});
  await search.fill('ALPHA');await search.press('Enter');
  assert.equal(await page.locator('input[name=officeId]').inputValue(),'1001');
  await page.getByRole('button',{name:'Offices providing inputs',exact:true}).click();
  search=page.getByRole('combobox',{name:'Search offices providing inputs',exact:true});
  await search.fill('hyDERabad');assert.equal(await page.getByRole('option').count(),2);
  await page.getByRole('option').filter({hasText:'Alpha Property Partners'}).click();
  await page.getByRole('option').filter({hasText:'Rivergate Offices'}).click();
  await search.fill('Mumbai');await page.getByRole('button',{name:'Select results',exact:true}).click();
  await search.fill('no-such-office');await page.getByText('No member offices match this search.',{exact:true}).waitFor();
  assert.equal(await page.locator('input[name=expectedOfficeIds]').count(),3);
  await page.getByRole('button',{name:'Clear office search',exact:true}).click();
  await page.getByRole('button',{name:'Selected (3)',exact:true}).click();assert.equal(await page.getByRole('option').count(),3);
  await page.screenshot({path:output+'/multiple-desktop.png',fullPage:true});
  await search.press('Escape');await page.getByRole('button',{name:'Offices providing inputs',exact:true}).waitFor({state:'visible'});
  await page.getByRole('button',{name:'Save selection',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>window.savedOfficeValues),[['officeId','1001'],['expectedOfficeIds','1001'],['expectedOfficeIds','1005'],['expectedOfficeIds','1004']]);
  await page.getByRole('button',{name:'Remove Alpha Property Partners',exact:true}).click();assert.equal(await page.locator('input[name=expectedOfficeIds]').count(),2);
  await page.getByRole('button',{name:'Office filter',exact:true}).click();search=page.getByRole('combobox',{name:'Search office filter',exact:true});await search.fill('north');await search.press('Enter');
  await page.getByRole('button',{name:'Office filter',exact:true}).click();await page.getByRole('button',{name:'Clear selection',exact:true}).click();await search.press('Escape');
  assert.equal(await page.locator('input[name=officeFilter]').inputValue(),'');
  assert(await page.getByRole('button',{name:'Assigned office',exact:true}).isDisabled());assert(await page.getByRole('button',{name:'Loading offices',exact:true}).isDisabled());
  await page.getByRole('button',{name:'Empty directory',exact:true}).click();await page.getByText('No member offices available.',{exact:true}).waitFor();await page.keyboard.press('Escape');
  await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Offices providing inputs',exact:true}).click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const popup=await page.locator('.member-office-popover').boundingBox();assert(popup.x>=0&&popup.x+popup.width<=390);
  await page.screenshot({path:output+'/multiple-mobile.png',fullPage:true});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>window.openOfficePickerDialog());
  await page.getByRole('button',{name:'Dialog member office',exact:true}).click();
  search=page.getByRole('combobox',{name:'Search dialog member office',exact:true});await search.fill('Cedar');
  await search.press('Escape');
  assert.equal(await page.locator('dialog[open]').count(),1,'Escape closes the picker, not its agreement/action dialog');
  assert.equal(await page.evaluate(()=>window.officeDialogClosed),undefined);
  assert.deepEqual(errors,[]);
  console.log('PASS: required validation; case-insensitive name/city/zone search; keyboard selection; retained selections; selected view; clear/remove; exact form IDs; disabled/loading/error/empty states; desktop/mobile.');
}finally{await browser.close();}
