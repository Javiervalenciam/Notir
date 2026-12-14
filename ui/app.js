import './style.css'
import {invoke, isTauri} from '@tauri-apps/api/core'
import {getCurrentWindow} from '@tauri-apps/api/window'
import {getCurrentWebview} from '@tauri-apps/api/webview'
import {EditorView} from '@codemirror/view'
import {undo,redo,selectAll,deleteCharForward,isolateHistory} from '@codemirror/commands'
import {openSearchPanel,gotoLine,searchPanelOpen,closeSearchPanel} from '@codemirror/search'
import {configure,createState,format,render,marks,blocks} from './editor'
import {landscape} from './landscape'
import {$,icon,button,initControls,prefs,pairs,defaults,appearance,headings,encodings,endings,
  showMenu,hideMenu,notify,ask} from './controls'

const win=isTauri()?getCurrentWindow():null
const tabs=[], reader=$('#reader'), menu=$('#menu')
let tab, recent=JSON.parse(localStorage.getItem('recent')||'[]'), countTimer, imagesReady
const view=new EditorView({parent:$('#editor')})
const same=(a,b)=>a?.toLowerCase()===b?.toLowerCase()
const nameOf=path=>path.split(/[\\/]/).pop()
const modified=t=>t.encoding!==t.savedEncoding || t.eol!==t.savedEol || !t.saved.eq(t.state.doc)
const empty=t=>!t.path && !t.state.doc.length && !modified(t)
const inFocus=()=>document.body.classList.contains('focus')
const focus=()=>tab.read?reader.focus():view.focus()

function remember(path){
  recent=path?[path,...recent.filter(p=>!same(p,path))].slice(0,10):[]
  localStorage.setItem('recent',JSON.stringify(recent))
}

function drawTabs(){
  const bar=$('#tabs')
  bar.replaceChildren()
  for(const [index,t] of tabs.entries()){
    const item=document.createElement('div')
    item.className='tab'+(t===tab?' selected':'')
    const choose=button('','switch:'+index,t.path||t.name)
    choose.setAttribute('role','tab')
    choose.setAttribute('aria-selected',t===tab)
    const name=document.createElement('span')
    name.textContent=t.name
    choose.append(icon(t.md?'FileCode2':'FileText'),name)
    const close=button('','close:'+index,'Cerrar '+t.name)
    close.setAttribute('aria-label',close.title)
    close.append(icon('X'))
    close.classList.toggle('dirty',modified(t))
    item.append(choose,close)
    bar.append(item)
  }
  bar.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})
  const title=(modified(tab)?'• ':'')+tab.name+' — Notir'
  document.title=title
  win?.setTitle(title)
}

function cursor(){
  const {head,from,to}=view.state.selection.main
  const line=view.state.doc.lineAt(head)
  $('#cursor').textContent='Ln '+line.number+', Col '+(head-line.from+1)
  $('#styleName').textContent=headings[/^(#{1,6}) /.exec(line.text)?.[1].length||0]
  $('#chars').textContent=from!==to?(to-from)+' seleccionados':view.state.doc.length+' caracteres'
}
function count(){
  clearTimeout(countTimer)
  const doc=view.state.doc
  const update=()=>{
    let words=0
    for(const chunk of doc.iter()){
      if(chunk!=='\n') words+=chunk.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length||0
    }
    $('#words').textContent=words+(words===1?' palabra':' palabras')
  }
  if(doc.length<3000) update()
  else countTimer=setTimeout(update,400)
}

function startScreen(){
  $('#start').hidden=tab.read || !empty(tab) || inFocus() || searchPanelOpen(tab.state)
  $('#editor').classList.toggle('waiting',!$('#start').hidden)
}
function changed(update){
  const wasDirty=modified(tab)
  tab.state=update.state
  if(update.docChanged){
    if(modified(tab)!==wasDirty) drawTabs()
    count()
  }
  if(update.docChanged || update.selectionSet) cursor()
  if(update.docChanged || update.transactions.length) startScreen()
}

function refresh(){
  configure(view,tab.md,prefs,tab.source)
  $('#format').hidden=tab.read||!tab.md
  $('#type').textContent=tab.md?'Markdown':'Texto sin formato'
  $('#encoding').textContent=encodings[tab.encoding]
  $('#eol').textContent=endings[tab.eol]
  $('#editor').hidden=tab.read
  reader.hidden=!tab.read
  $('[data-act=write]').classList.toggle('active',!tab.read)
  $('[data-act=preview]').classList.toggle('active',tab.read)
  if(tab.read){
    imagesReady=render(reader,tab.state,tab.md,tab.path)
    reader.scrollTop=tab.readTop||0
  }else reader.replaceChildren()
  drawTabs()
  cursor()
  count()
  startScreen()
}
function activate(t){
  if(tab){
    tab.scroll=view.scrollSnapshot()
    if(tab.read) tab.readTop=reader.scrollTop
  }
  tab=t
  view.setState(tab.state)
  refresh()
  if(tab.scroll) view.dispatch({effects:tab.scroll})
  focus()
}
function add(path=null,data={text:'',encoding:'Utf8',eol:'CRLF'}){
  if(path && tab && empty(tab)) tabs.splice(tabs.indexOf(tab),1)
  const state=createState(data.text,changed)
  const {version,encoding,eol}=data
  const t={state,path,name:path?nameOf(path):'Sin título',md:!path||!path.toLowerCase().endsWith('.txt'),
    version,encoding,eol,saved:state.doc,savedEncoding:encoding,savedEol:eol,read:false}
  tabs.push(t)
  activate(t)
}

async function openPaths(paths){
  for(const path of paths){
    const found=tabs.find(t=>same(path,t.path))
    if(found) activate(found)
    else {
      try {add(path,await invoke('read_file',{path}))}
      catch(err){await ask('No se pudo abrir '+nameOf(path),String(err),['Aceptar']);continue}
    }
    remember(path)
  }
}
async function save(t,as=false){
  if(t===tab) view.dispatch({annotations:isolateHistory.of('full')})
  const {state,encoding,eol}=t
  let path=t.path
  if(as||!path){
    const name=t.name.replace(/\.(md|markdown|txt)$/i,'')+(t.md?'.md':'.txt')
    path=await invoke('destination',{name,markdown:t.md,directory:path?path.slice(0,-t.name.length):null})
    if(!path) return false
    if(tabs.some(other=>other!==t && same(other.path,path))) throw Error('Este archivo ya está abierto en otra pestaña.')
  }
  const version=same(path,t.path)?t.version:null
  const next=await invoke('write_file',{file:{path,version,text:state.doc.toString(),encoding,eol}})
  Object.assign(t,{version:next,path,name:nameOf(path),saved:state.doc,savedEol:eol,savedEncoding:encoding})
  if(as||!version) t.md=!path.toLowerCase().endsWith('.txt')
  remember(path)
  if(t===tab) refresh()
  else drawTabs()
  notify('Guardado · '+t.name)
  return !modified(t)
}
async function confirmClose(t){
  if(!modified(t)) return true
  if(t!==tab) activate(t)
  const choice=await ask('¿Guardar cambios?',t.name+' tiene cambios sin guardar.',['Cancelar','Descartar','Guardar'])
  return choice==='Descartar' || (choice==='Guardar' && await save(t))
}
async function closeTab(t){
  if(!await confirmClose(t)) return
  const index=tabs.indexOf(t)
  tabs.splice(index,1)
  if(!tabs.length) add()
  else if(t===tab) activate(tabs[Math.min(index,tabs.length-1)])
  else drawTabs()
}
async function exit(){
  for(const t of tabs) if(!await confirmClose(t)) return
  await win?.destroy()
}

function reading(value){
  if(value===tab.read) return
  if(tab.read) tab.readTop=reader.scrollTop
  tab.read=value
  refresh()
  focus()
}
function writing(){
  document.body.classList.toggle('focus')
  $('#leave').hidden=!inFocus()
  if(inFocus()) reading(false)
  startScreen()
  view.requestMeasure()
  focus()
}
function updatePrefs(){
  appearance()
  configure(view,tab.md,prefs,tab.source)
  startScreen()
}
$('#prefs').oninput=({target})=>{
  const key=target.id
  prefs[key]=target.type==='checkbox'?target.checked:target.value
  if(target.type==='range'){
    appearance()
    view.requestMeasure()
    return
  }
  if(key==='pair' && pairs[prefs.pair]){
    [prefs.titleFont,prefs.subtitleFont,prefs.bodyFont]=pairs[prefs.pair]
  }
  if(key.endsWith('Font')) prefs.pair='custom'
  updatePrefs()
}
$('#prefs').onclose=focus
$('#about').onclose=focus
reader.onclick=$('#about').onclick=event=>{
  const a=event.target.closest('a')
  if(!a) return
  event.preventDefault()
  const url=a.getAttribute('href')
  if(/^https?:\/\//i.test(url)) invoke('browse',{url}).catch(notify)
  else notify('Solo se pueden abrir enlaces web.')
}
function insert(text){
  view.dispatch({...view.state.replaceSelection(text),scrollIntoView:true,userEvent:'input'})
}
async function clipboard(action){
  if(action==='paste'){
    const text=await invoke('paste_text')
    if(text) insert(text)
  } else {
    const {from,to}=view.state.selection.main
    const text=tab.read?window.getSelection().toString():view.state.sliceDoc(from,to)
    if(!text) return
    await invoke('copy_text',{text})
    if(action==='cut') insert('')
  }
}

async function execute(command){
  const [action,arg]=command.split(':')
  switch(action){
    case 'min':return win?.minimize()
    case 'max':return win?.toggleMaximize()
    case 'exit':return exit()
    case 'new':return add()
    case 'switch':return activate(tabs[arg])
    case 'close':return closeTab(arg===undefined?tab:tabs[arg])
    case 'open':return openPaths(await invoke('pick'))
    case 'recent':
      if(arg!==undefined) return openPaths([recent[arg]])
      return showMenu($('[data-menu=file]'),tab,recent,'recent')
    case 'clearRecent':return remember(null)
    case 'save':return save(tab)
    case 'saveAs':return save(tab,true)
    case 'all':
      for(const t of tabs) if(modified(t) && !await save(t)) break
      return
    case 'print':
      if(!tab.read) imagesReady=render(reader,tab.state,tab.md,tab.path)
      await imagesReady
      window.print()
      return
    case 'write':return reading(false)
    case 'preview':return reading(true)
    case 'toggle':return reading(!tab.read)
    case 'source':
      if(tab.md){
        tab.source=!tab.source
        tab.read=false
        refresh()
        focus()
      }
      return
    case 'focus':return writing()
    case 'settings':return $('#prefs').showModal()
    case 'about':return $('#about').showModal()
    case 'credits':
      $('#credits pre').textContent=await fetch('NOTICE.txt').then(res=>res.text())
      return $('#credits').showModal()
    case 'reset':Object.assign(prefs,defaults);return updatePrefs()
    case 'theme':
      prefs.theme=arg||(prefs.theme==='dark'?'light':'dark')
      return updatePrefs()
    case 'numbers':case 'wrap':case 'status': prefs[action]=!prefs[action];return updatePrefs()
    case 'in':case 'out':case 'normal':
      prefs.zoom=action==='normal'?100:Math.max(50,Math.min(300,prefs.zoom+(action==='in'?10:-10)))
      return updatePrefs()
    case 'eol':case 'encoding':tab[action]=arg;return refresh()
    case 'md':case 'txt':
      tab.md=action==='md'
      if(tab.path) notify('Vista actualizada. Usa Guardar como para cambiar la extensión.')
      return refresh()
    case 'copy':return clipboard(action)
  }
  reading(false)
  view.focus()
  switch(action){
    case 'cut':case 'paste':return clipboard(action)
    case 'undo':return undo(view)
    case 'redo':return redo(view)
    case 'select':return selectAll(view)
    case 'delete':return deleteCharForward(view)
    case 'goto':return gotoLine(view)
    case 'search':case 'replace':
      openSearchPanel(view)
      if(action==='replace') $('input[name=replace]')?.focus()
      return
    case 'time':return insert(new Date().toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short'}))
    default:
      if(tab.md && (action in marks || action in blocks || ['link','table','fence','rule'].includes(action))) format(view,action)
  }
}

let pending=Promise.resolve()
function run(command,files){
  if(!menu.hidden){hideMenu();focus()}
  pending=pending.then(async()=>{
    try{
      if(files) await openPaths(files)
      else await execute(command)
    } catch(err){await ask('No se pudo completar la acción',String(err),['Aceptar'])}
  })
}
document.addEventListener('mousedown',e=>{
  if(!e.target.closest('#menu,[data-menu]')) hideMenu()
  if(e.target.closest('button') && !e.target.closest('dialog,.cm-panels')) e.preventDefault()
})
document.addEventListener('click',e=>{
  const el=e.target.closest('button')
  if(el?.dataset.act==='dismiss') return el.closest('dialog').close()
  if(el?.dataset.menu) return showMenu(el,tab,recent)
  if(el?.dataset.act) run(el.dataset.act)
  else if(e.target.closest('#start')) view.focus()
})
document.addEventListener('keydown',e=>{
  if(e.isComposing||$('dialog[open]')) return
  const key=e.key.toLowerCase()
  if(!menu.hidden){
    if(key==='escape'){hideMenu();focus();e.preventDefault();return}
    if(['arrowdown','arrowup'].includes(key)){
      const options=[...menu.querySelectorAll('button:enabled')]
      const next=options.indexOf(document.activeElement)+(key==='arrowdown'?1:-1)
      options[(next+options.length)%options.length]?.focus()
      e.preventDefault()
      return
    }
  }
  if(e.target.matches('input,select,textarea') && !e.ctrlKey && !['f11','f5'].includes(key)) return
  let command
  if(e.ctrlKey && !e.altKey){
    const keys={n:'new',t:'new',o:'open',s:e.shiftKey?'saveAs':'save',w:'close',p:'print',f:'search',
      h:'replace',g:'goto',e:'toggle',',':'settings','+':'in','=':'in','-':'out','0':'normal',
      b:'bold',i:'italic',k:'link',tab:'switch:'+((tabs.indexOf(tab)+(e.shiftKey?-1:1)+tabs.length)%tabs.length)}
    command=keys[key]
    if(/^[1-6]$/.test(key)) command='h'+key
    if(e.shiftKey&&key==='x') command='strike'
    if(e.shiftKey&&key==='m') command='source'
  }else if(e.ctrlKey&&e.altKey&&key==='s') command='all'
  else if(key==='f1') command='about'
  else if(key==='f5') command='time'
  else if(key==='f11') command='focus'
  else if(key==='escape'){
    if(closeSearchPanel(view)) return
    if(inFocus()) command='focus'
    else if(tab.read) command='write'
  }
  if(command){
    e.preventDefault()
    e.stopPropagation()
    run(command)
  }
},true)
window.addEventListener('wheel',e=>{
  if(e.ctrlKey){e.preventDefault();run(e.deltaY<0?'in':'out')}
},{passive:false})
window.addEventListener('resize',hideMenu)
window.onafterprint=()=>{if(!tab.read) reader.replaceChildren()}
$('#tabs').onwheel=e=>{if(!e.ctrlKey) $('#tabs').scrollLeft+=e.deltaY}
initControls()
appearance()
$('#landscape').innerHTML=landscape()
add()
if(win){
  win.onCloseRequested(e=>{e.preventDefault();if(!$('dialog[open]')) run('exit')})
  win.listen('open-files',e=>run('',e.payload))
  getCurrentWebview().onDragDropEvent(({payload})=>{
    document.body.classList.toggle('drag',payload.type==='enter'||payload.type==='over')
    if(payload.type==='drop') run('',payload.paths)
  })
  invoke('initial_paths').then(paths=>run('',paths)).catch(notify)
}
