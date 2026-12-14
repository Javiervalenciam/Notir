import {createElement, Plus, Minus, X, Square, Settings2, Sun, Moon, ChevronDown, Bold, Italic,
  Strikethrough, Code, List, Quote, Link2, Table2, Ellipsis, PenLine, BookOpen, Scan, Minimize,
  FolderOpen, History, FileText, Check, FilePlus, Save, Printer, Search, Undo2, Redo2,
  Clipboard, Copy, Scissors, ListOrdered, ListChecks, Clock, FileCode2, Trash2} from 'lucide'

export const $=s=>document.querySelector(s)
const icons={Plus,Minus,X,Square,Settings2,Sun,Moon,ChevronDown,Bold,Italic,Strikethrough,Code,
  List,Quote,Link2,Table2,Ellipsis,PenLine,BookOpen,Scan,Minimize,FolderOpen,History,FileText,
  Check,FilePlus,Save,Printer,Search,Undo2,Redo2,Clipboard,Copy,Scissors,ListOrdered,ListChecks,
  Clock,FileCode2,Trash2}
export const icon=name=>createElement(icons[name],{'aria-hidden':true})
export function button(label,action,title=''){
  const el=document.createElement('button')
  el.textContent=label
  el.dataset.act=action
  if(title) el.title=title
  return el
}
export function initControls(){
  for(const node of document.querySelectorAll('[data-icon]')) node.prepend(icon(node.dataset.icon))
  for(const node of document.querySelectorAll('button[title]')) node.setAttribute('aria-label',node.title.split('  ·')[0])
  for(const font of ['titleFont','subtitleFont','bodyFont']){
    for(const name of ['Michelangelus','Newsreader','Google Sans','Google Sans Flex','OpenMono Nerd']){
      $('#'+font).add(new Option(name,name))
    }
  }
  for(const [id,name,glyph] of [['light','Claro','Sun'],['dark','Oscuro','Moon']]){
    const btn=button(name,'theme:'+id)
    btn.prepend(icon(glyph))
    $('#themes').append(btn)
  }
}

export const pairs={
  book:['Michelangelus','Google Sans','Newsreader'],
  modern:['Google Sans','Google Sans Flex','Google Sans Flex'],
  mono:['Google Sans Flex','Google Sans','OpenMono Nerd']
}
export const defaults={theme:'dark',pair:'book',titleFont:pairs.book[0],subtitleFont:pairs.book[1],
  bodyFont:pairs.book[2],size:19,spacing:'1.3',tracking:'0',width:'100%',wrap:true,numbers:false,status:true,reduce:false,zoom:100}
export const prefs={...defaults,...JSON.parse(localStorage.getItem('prefs')||'{}')}
if(!prefs.layoutVersion){
  if(prefs.width==='780px') prefs.width=defaults.width
  if(prefs.spacing==='1.7') prefs.spacing=defaults.spacing
  prefs.layoutVersion=1
}
export function appearance(){
  const root=document.documentElement
  root.dataset.theme=prefs.theme
  root.classList.toggle('reduce',prefs.reduce)
  for(const key of ['titleFont','subtitleFont','bodyFont']) root.style.setProperty('--'+key,'"'+prefs[key]+'"')
  root.style.setProperty('--size',prefs.size*prefs.zoom/100+'px')
  root.style.setProperty('--spacing',prefs.spacing)
  root.style.setProperty('--tracking',prefs.tracking*prefs.zoom/100+'px')
  root.style.setProperty('--width',prefs.width)
  for(const el of document.querySelectorAll('#prefs input,#prefs select')){
    if(el.type==='checkbox') el.checked=prefs[el.id]
    else el.value=prefs[el.id]
  }
  $('#sizeLabel').value=prefs.size+' px'
  $('#spacingLabel').value=Number(prefs.spacing).toFixed(2).replace('.',',')+'×'
  $('#trackingLabel').value=Number(prefs.tracking).toFixed(1).replace('.',',')+' px'
  $('footer').hidden=!prefs.status
  $('#zoom').textContent=prefs.zoom+' %'
  $('[data-act=theme]').replaceChildren(icon(prefs.theme==='dark'?'Sun':'Moon'))
  for(const el of $('#themes').children) el.classList.toggle('active',el.dataset.act==='theme:'+prefs.theme)
  localStorage.setItem('prefs',JSON.stringify(prefs))
}
export const encodings={Utf8:'UTF-8',Bom:'UTF-8 con BOM',Le:'UTF-16 LE',Be:'UTF-16 BE',Ansi:'Windows-1252'}
export const endings={CRLF:'Windows (CRLF)',LF:'Unix (LF)',CR:'Mac (CR)'}
export const headings=['Párrafo','Título 1','Título 2','Título 3','Título 4','Título 5','Título 6']
const menu=$('#menu')
export function hideMenu(){
  menu.hidden=true
  $('[data-menu].active')?.classList.remove('active')
}
export function showMenu(trigger,tab,recent,name=trigger.dataset.menu){

  if(trigger.classList.contains('active')) return hideMenu()
  hideMenu()
  const toggle=(action,label,active,key)=>[action,label,key,active?'Check':'']
  const options=(kind,values)=>Object.entries(values).map(([id,label])=>toggle(kind+':'+id,label,tab[kind]===id))
  const formats=[['quote','Cita','','Quote'],['code','Código en línea','','Code'],['fence','Bloque de código'],['rule','Separador'],['table','Tabla','','Table2'],['link','Enlace','Ctrl+K','Link2']]
  const menus={
    file:[['new','Nueva pestaña','Ctrl+N','FilePlus'],['open','Abrir archivo…','Ctrl+O','FolderOpen'],['recent','Recientes','','History'],null,
      ['save','Guardar','Ctrl+S','Save'],['saveAs','Guardar como…','Ctrl+Mayús+S'],['all','Guardar todo','Ctrl+Alt+S'],null,
      ['print','Imprimir…','Ctrl+P','Printer'],null,['close','Cerrar pestaña','Ctrl+W'],['exit','Salir','Alt+F4']],
    recent:recent.length?[...recent.map((path,i)=>['recent:'+i,path,'','FileText']),null,['clearRecent','Borrar lista','','Trash2']]:[['','Sin archivos recientes']],
    edit:[['undo','Deshacer','Ctrl+Z','Undo2'],['redo','Rehacer','Ctrl+Y','Redo2'],null,['cut','Cortar','Ctrl+X','Scissors'],
      ['copy','Copiar','Ctrl+C','Copy'],['paste','Pegar','Ctrl+V','Clipboard'],['delete','Eliminar','Supr'],['select','Seleccionar todo','Ctrl+A'],null,
      ['search','Buscar…','Ctrl+F','Search'],['replace','Reemplazar…','Ctrl+H'],['goto','Ir a la línea…','Ctrl+G'],['time','Hora y fecha','F5','Clock']],
    view:[toggle('toggle','Vista de lectura',tab.read,'Ctrl+E'),...(tab.md?[toggle('source','Mostrar sintaxis',tab.source,'Ctrl+Mayús+M')]:[]),toggle('focus','Modo de escritura',document.body.classList.contains('focus'),'F11'),null,
      ['in','Acercar','Ctrl++'],['out','Alejar','Ctrl+−'],['normal','Zoom original','Ctrl+0'],null,
      toggle('wrap','Ajustar líneas',prefs.wrap),toggle('numbers','Numerar líneas',prefs.numbers),toggle('status','Barra de estado',prefs.status),
      null,['settings','Preferencias…','Ctrl+,','Settings2'],['about','Acerca de Notir','F1']],
    list:[['bullet','Viñetas','','List'],['ordered','Numeración','','ListOrdered'],['task','Tareas','','ListChecks']],
    heading:headings.map((text,n)=>[n?'h'+n:'paragraph',text,n?'Ctrl+'+n:'']),
    more:formats, type:[toggle('md','Markdown',tab.md),toggle('txt','Texto sin formato',!tab.md)],
    zoom:[['in','Acercar','Ctrl++'],['out','Alejar','Ctrl+−'],['normal','100 %','Ctrl+0']],
    encoding:options('encoding',encodings),eol:options('eol',endings)
  }
  menu.replaceChildren()
  trigger.classList.add('active')
  for(const entry of menus[name]){
    if(!entry){ menu.append(document.createElement('hr'));continue }
    const [action,label,key,glyph]=entry
    const item=button('',action)
    item.setAttribute('role','menuitem')
    item.disabled=!action
    const text=document.createElement('span')
    text.textContent=label
    if(name==='recent'){item.title=label;text.className='path'}
    item.append(glyph?icon(glyph):document.createElement('b'),text)
    if(key){const k=document.createElement('kbd');k.textContent=key;item.append(k)}
    menu.append(item)
  }
  menu.dataset.kind=name
  menu.hidden=false
  const rect=trigger.getBoundingClientRect()
  const above=rect.bottom+menu.offsetHeight>innerHeight && rect.top>innerHeight/2
  menu.style.left=Math.max(5,Math.min(rect.left,innerWidth-menu.offsetWidth-6))+'px'
  menu.style.top=Math.max(5,Math.min(innerHeight-menu.offsetHeight-5,above?rect.top-menu.offsetHeight-5:rect.bottom+4))+'px'
  menu.style.transformOrigin=above?'bottom':'top'
  menu.querySelector('button:enabled')?.focus({preventScroll:true})
}

let toastTimer
export function notify(text){
  const node=$('#toast')
  node.textContent=text
  node.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>node.hidden=true,3600)
}
export function ask(title,message,choices){
  const el=$('#prompt')
  el.querySelector('h2').textContent=title
  el.querySelector('p').textContent=message
  const buttons=choices.map(label=>{
    const b=button(label,'')
    b.onclick=()=>el.close(label)
    return b
  })
  el.querySelector('.actions').replaceChildren(...buttons)
  el.returnValue=''
  el.showModal()
  buttons.at(-1).focus()
  return new Promise(resolve=>el.onclose=()=>resolve(el.returnValue))
}
