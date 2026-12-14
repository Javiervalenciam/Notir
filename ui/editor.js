import {EditorState, Compartment} from '@codemirror/state'
import {EditorView, keymap, lineNumbers, drawSelection, Decoration, ViewPlugin, WidgetType} from '@codemirror/view'
import {defaultKeymap, history, historyKeymap, indentWithTab} from '@codemirror/commands'
import {markdown, markdownLanguage} from '@codemirror/lang-markdown'
import {syntaxHighlighting, HighlightStyle, syntaxTree} from '@codemirror/language'
import {tags} from '@lezer/highlight'
import {search, searchKeymap} from '@codemirror/search'
import MarkdownIt from 'markdown-it'
import {invoke} from '@tauri-apps/api/core'

const appearance = new Compartment()
const style = HighlightStyle.define([
  ...[1,2,3,4,5,6].map(n=>({tag:tags['heading'+n], class:'h'+n})),
  {tag:tags.strong,class:'strong'}, {tag:tags.emphasis,class:'em'},
  {tag:tags.strikethrough,class:'strike'}, {tag:tags.quote,class:'quote'},
  {tag:[tags.link,tags.url],class:'link'}, {tag:tags.monospace,class:'code'},
  {tag:[tags.processingInstruction,tags.contentSeparator],class:'syntax'}
])
const md = markdown({base:markdownLanguage,completeHTMLTags:false})
const phrases = EditorState.phrases.of({
  'Find':'Buscar', 'Replace':'Reemplazar', 'next':'Siguiente', 'previous':'Anterior',
  'all':'Todos', 'match case':'Mayúsculas', 'by word':'Palabra completa', 'regexp':'Expresión regular',
  'replace':'Reemplazar', 'replace all':'Reemplazar todo', 'close':'Cerrar', 'Go to line':'Ir a la línea', 'go':'Ir'
})

class EntityText extends WidgetType {
  constructor(text){super();this.text=text}
  eq(other){return other.text===this.text}
  toDOM(){
    const span=document.createElement('span')
    span.textContent=this.text
    return span
  }
}

// Keep source positions and undo history intact. Only decorate the visible text.
function formattedRanges(view){
  const {state}=view, {doc}=state
  const ranges=[]
  const hide=(from,to)=>ranges.push(Decoration.replace({}).range(from,to))
  const tree=syntaxTree(state)
  for(const {from,to} of view.visibleRanges){
    for(let n=doc.lineAt(from).number,last=doc.lineAt(to).number;n<=last;n++){
      const line=doc.line(n)
      if(!line.length && tree.resolve(line.from).name==='Document')
        ranges.push(Decoration.line({class:'md-gap'}).range(line.from))
    }
    tree.iterate({from,to,enter(node){
      const {name,from:a,to:b}=node
      if(name==='HeaderMark'){
        hide(a,b+Number(/[ \t]/.test(state.sliceDoc(b,b+1))))
      }else if(['EmphasisMark','StrikethroughMark'].includes(name)) hide(a,b)
      else if(name==='Escape'||name==='HardBreak') hide(a,a+1)
      else if(name==='Entity'){
        const raw=state.sliceDoc(a,b), text=parser.utils.unescapeAll(raw)
        if(text!==raw) ranges.push(Decoration.replace({widget:new EntityText(text)}).range(a,b))
      }else if(name==='ATXHeading5'||name==='ATXHeading6'){
        const line=doc.lineAt(a)
        if(!line.text.includes('\t')) return
        ranges.push(Decoration.line({class:name==='ATXHeading5'?'tab-title':'tab-row'}).range(line.from))
        for(const match of line.text.matchAll(/\t{2,}/g)){
          const start=line.from+match.index
          hide(start+1,start+match[0].length)
        }
      }
    }})
  }
  return Decoration.set(ranges,true)
}
const formatted=ViewPlugin.fromClass(class {
  constructor(view){this.decorations=formattedRanges(view)}
  update(u){
    if(u.docChanged||u.viewportChanged||syntaxTree(u.startState)!==syntaxTree(u.state))
      this.decorations=formattedRanges(u.view)
  }
},{
  decorations:p=>p.decorations,
  provide:plugin=>EditorView.atomicRanges.of(view=>view.plugin(plugin)?.decorations||Decoration.none)
})

export function configure(view, isMd, prefs, source=false) {
  const extensions = [EditorView.darkTheme.of(prefs.theme==='dark')]
  if(isMd) extensions.push(md,syntaxHighlighting(style))
  if(isMd&&!source) extensions.push(formatted)
  if(prefs.numbers) extensions.push(lineNumbers())
  if(prefs.wrap) extensions.push(EditorView.lineWrapping)
  view.dispatch({effects:appearance.reconfigure(extensions)})
  view.requestMeasure()
}

export function createState(doc,onChange) {
  return EditorState.create({doc,extensions:[
    phrases, appearance.of([]), history(), drawSelection(), search({top:true}),
    keymap.of([...defaultKeymap,...historyKeymap,...searchKeymap,indentWithTab]),
    EditorView.contentAttributes.of({'aria-label':'Texto del documento',spellcheck:'false'}),
    EditorView.updateListener.of(onChange)
  ]})
}

export const marks = {bold:'**', italic:'*', strike:'~~', code:'`'}
export const blocks = {paragraph:'',h1:'# ',h2:'## ',h3:'### ',h4:'#### ',h5:'##### ',h6:'###### ',
  bullet:'- ', ordered:'1. ',task:'- [ ] ',quote:'> '}

export function format(view, action) {
  const {state}=view
  const {from,to}=state.selection.main
  const selected=state.sliceDoc(from,to)
  let insert, anchor, head
  if(action in blocks) {
    const first=state.doc.lineAt(from), last=state.doc.lineAt(Math.max(from,to-1))
    const changes=[]
    for(let n=first.number;n<=last.number;n++){
      const line=state.doc.line(n)
      const prefix=/^(?:#{1,6} |[-*+] (?:\[[ xX]\] )?|\d+\. |> )/.exec(line.text)?.[0]||''
      let next=action==='ordered'?(n-first.number+1)+'. ':blocks[action]
      if(next===prefix && !action.startsWith('h')) next=''
      changes.push({from:line.from,to:line.from+prefix.length,insert:next})
    }
    const changeSet=state.changes(changes)
    anchor=changeSet.mapPos(from,1)
    head=changeSet.mapPos(to,1)
    view.dispatch({changes:changeSet,selection:{anchor,head},scrollIntoView:true,userEvent:'input'})
    return
  }
  if(action in marks){
    const mark=marks[action], len=mark.length
    if(from>=len && state.sliceDoc(from-len,from)===mark && state.sliceDoc(to,to+len)===mark){
      view.dispatch({changes:[{from:from-len,to:from},{from:to,to:to+len}],selection:{anchor:from-len,head:to-len},userEvent:'input'})
      return
    }
    insert=mark+selected+mark
    anchor=from+len
    head=to+len
  } else if(action==='link'){
    insert='['+(selected||'texto')+'](https://)'
    anchor=from+insert.length-9
    head=anchor+8
  } else if(action==='table'){
    const gap=from===state.doc.lineAt(from).from?'':'\n\n'
    insert=gap+'| Columna 1 | Columna 2 |\n| --- | --- |\n| Dato | Dato |\n'
    anchor=from+gap.length+2
    head=anchor+9
  } else if(action==='fence'){
    insert='\n```\n'+selected+'\n```\n'
    anchor=from+5
    head=to+5
  } else if(action==='rule'){
    insert='\n\n---\n\n'
    anchor=head=from+insert.length
  }
  view.dispatch({changes:{from,to,insert},selection:{anchor,head},scrollIntoView:true,userEvent:'input'})
}

const parser = new MarkdownIt({html:false, linkify:false})
// Do not fetch remote content when opening an untrusted document.
parser.renderer.rules.image = (tokens,i) => {
  const escape=parser.utils.escapeHtml
  return '<img alt="'+escape(tokens[i].content||'Imagen')+'" data-path="'+escape(tokens[i].attrGet('src')||'')+'">'
}
async function loadImage(img,path){
  try{
    const relative=decodeURIComponent(img.dataset.path)
    if(!path||/^(?:[a-z]+:|[/\\])/i.test(relative)) return
    const bytes=await invoke('local_image',{path,relative})
    if(!img.isConnected) return
    img.src=URL.createObjectURL(new Blob([bytes]))
    try { await img.decode() } finally { URL.revokeObjectURL(img.src) }
  }catch{ /* Keep the Markdown alternative text when a file is unavailable. */ }
}
export function render(target,state,isMd,path) {
  target.classList.toggle('plain',!isMd)
  if (!isMd) { target.textContent=state.doc.toString(); return }
  target.innerHTML=parser.render(state.doc.toString())
  for(const heading of target.querySelectorAll('h5,h6')){
    if(!heading.textContent.includes('\t')) continue
    heading.className=heading.tagName==='H5'?'tab-title':'tab-row'
    const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()) walker.currentNode.data=walker.currentNode.data.replace(/\t+/g,'\t')
  }
  for(const item of target.querySelectorAll('li')){
    const node=item.firstChild
    const task=node?.nodeType===3 && /^\[([ xX])\] /.exec(node.data)
    if(task){
      node.data=node.data.slice(4)
      const box=document.createElement('input')
      box.type='checkbox'
      box.checked=task[1]!==' '
      box.disabled=true
      item.prepend(box)
      item.className='task'
    }
  }
  return Promise.all([...target.querySelectorAll('img')].map(img=>loadImage(img,path)))
}
