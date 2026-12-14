import {chromium} from 'playwright'
import {spawn,execFileSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {mkdtempSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const metadata=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-Command',
  '(Get-Item target/release/notir.exe).VersionInfo | Select-Object CompanyName,LegalCopyright | ConvertTo-Json'
],{windowsHide:true,encoding:'utf8'}))
assert.equal(metadata.CompanyName,'Javier Valencia')
assert.match(metadata.LegalCopyright,/2026 Javier Valencia/)

const folder=mkdtempSync(resolve('target','prueba-'))
const file=folder+'/Bitácora.md'
const text='# La luz de la mañana\r\n\r\n## Notas de viaje\r\n\r\nAl amanecer, el **bosque** se llena de luz. Desde el mirador se ve la *laguna* entre las nubes.\r\n\r\n> Una página al día.\r\n\r\n- [x] Preparar el cuaderno\r\n- [ ] Revisar el mapa\r\n\r\n| Tramo | Distancia |\r\n| --- | --- |\r\n| Laguna | 4 km |'
writeFileSync(file,text)
const child=spawn(resolve('target/release/notir.exe'),[file],{env:{...process.env,
  WEBVIEW2_USER_DATA_FOLDER:folder+'/webview',
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port=0'},windowsHide:true})
let browser
try{
  const portFile=folder+'/webview/EBWebView/DevToolsActivePort'
  for(let i=0;i<120 && !existsSync(portFile) && child.exitCode===null;i++)await delay(100)
  const port=parseInt(readFileSync(portFile,'utf8'))
  browser=await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:8000})
  const context=browser.contexts()[0]
  const page=context.pages()[0]||await context.waitForEvent('page',{timeout:5000})
  page.setDefaultTimeout(4000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const press=k=>page.keyboard.press(k)
  const click=s=>page.locator(s).first().click()
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready)
    await delay(220)
    await page.screenshot({path:'target/'+name+'.png'})
  }
  await page.waitForURL('http://tauri.localhost/**')
  console.log('Ventana',child.pid,page.url())
  await page.getByText('Bitácora.md',{exact:true}).first().waitFor()
  await shot('editor')
  const metric=await context.newCDPSession(page)
  console.log('Memoria JS en uso (MB)',(await metric.send('Runtime.getHeapUsage')).usedSize/1e6)
  console.log(execFileSync('powershell.exe',['-NoProfile','-Command',`
    $tree=@(${child.pid})
    $web=Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'"
    1..3 | ForEach-Object { $tree+=@($web | Where-Object { $_.ParentProcessId -in $tree -and $_.ProcessId -notin $tree } | ForEach-Object ProcessId) }
    $ram=Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | Where-Object { $_.IDProcess -in $tree }
    $ram | Select-Object Name,IDProcess,WorkingSetPrivate
    ($ram | Measure-Object WorkingSetPrivate -Sum).Sum / 1MB
  `],{windowsHide:true,encoding:'utf8'}))
  await press('Control+e')
  await page.locator('#reader table').waitFor()
  await shot('lectura')
  await click('[data-act=theme]')
  assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(245, 241, 230)')
  await shot('hueso')
  await press('F1')
  await page.locator('#about[open]').waitFor()
  assert.equal(await page.locator('#about .signature h3').innerText(),'Javier Valencia')
  assert.equal(await page.locator('#about a').count(),3)
  assert.equal(await page.locator('#about .signature img').evaluate(el=>el.naturalWidth),96)
  await shot('ayuda')
  await click('[data-act=credits]')
  await page.locator('#credits[open]').waitFor()
  const credits=await page.locator('#credits pre').innerText()
  assert.match(credits,/Creador original de Notir: Javier Valencia/)
  assert.match(credits,/26cc8cfb0307e190eeb525c337e9eea55540a753/)
  assert.match(credits,/Newsreader/)
  await press('Escape')
  await press('Escape')
  await click('[data-act=theme]')
  await press('Control+e')
  await page.locator('#editor').waitFor()
  await press('Control+End')
  await page.keyboard.insertText(' 🌲')
  await press('Control+s')
  for(let i=0;i<50&&!readFileSync(file,'utf8').endsWith('🌲');i++)await delay(50)
  assert.equal(readFileSync(file,'utf8'),text+' 🌲')
  console.log('Guardado correcto en disco')
  writeFileSync(folder+'/imagen.png',readFileSync('assets/javier.png'))
  await page.keyboard.insertText('\n\n![ejemplo](imagen.png)\n\n![remota](https://example.org/test.png)')
  await press('Control+e')
  await page.waitForFunction(()=>document.querySelector('#reader img')?.naturalWidth===96)
  assert.equal(await page.locator('img[alt=remota]').getAttribute('src'),null)
  await press('Control+e')
  await press('Control+z')
  await page.locator('.dirty').waitFor({state:'detached'})
  await press('Control+n')
  await page.locator('#start').waitFor()
  await shot('inicio')
  await page.keyboard.insertText('Luna')
  await press('Control+a')
  await press('Control+b')
  assert.equal(await page.locator('.cm-content').innerText(),'**Luna**')
  await press('Control+z')
  assert.equal(await page.locator('.cm-content').innerText(),'Luna')
  await press('Control+h')
  await page.locator('input[name=search]').fill('Luna')
  await page.locator('input[name=replace]').fill('Sol')
  await page.locator('input[name=replace]').press('End')
  await click('[name=replaceAll]')
  assert.equal(await page.locator('.cm-content').innerText(),'Sol')
  await press('Escape')
  await press('F11')
  await page.locator('#leave').waitFor()
  await press('Escape')
  await page.locator('#leave').waitFor({state:'hidden'})
  await press('Control+w')
  await click('#prompt button:first-child')
  await press('Control+w')
  await click('#prompt button:nth-child(2)')
  await page.locator('[role=tab]').nth(1).waitFor({state:'detached'})
  await click('[data-act=theme]')
  await press('Control+,')
  await shot('preferencias')
  await press('Escape')
  await click('[data-menu=file]')
  await shot('menu')
  await press('Escape')
  const txt=folder+'/literal.txt'
  writeFileSync(txt,'# Literal\n\n**texto**')
  const second=spawn(resolve('target/release/notir.exe'),[txt],{windowsHide:true})
  await page.getByText('literal.txt',{exact:true}).first().waitFor()
  assert.equal(await page.locator('#type').innerText(),'Texto sin formato')
  await press('Control+e')
  assert.equal(await page.locator('#reader').textContent(),'# Literal\n\n**texto**')
  await press('Control+w')
  if(second.exitCode===null) second.kill()
  await press('Control+w')
  await page.locator('#start').waitFor()
  assert.equal(await page.locator('#type').innerText(),'Markdown')
  await click('[data-act=theme]')
  await page.locator('#toast').waitFor({state:'hidden'})
  await shot('portada')
  await page.keyboard.insertText('# Prueba')
  await page.locator('.cm-line .h1:not(.syntax)').waitFor()
  await press('Control+z')
  await page.setViewportSize({width:630,height:430})
  await shot('compacto')
  assert.deepEqual(errors,[])
  await Promise.all([page.waitForEvent('close',{timeout:3000}),click('header [data-act=exit]')])
  console.log('Pruebas de escritorio completadas')
}finally{
  await browser?.close()
  await delay(500)
  if(child.exitCode===null) child.kill()
}
