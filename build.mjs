import {build} from 'esbuild'
import {mkdir,copyFile,readFile,writeFile,readdir} from 'node:fs/promises'

await mkdir('dist',{recursive:true})
await copyFile('ui/index.html','dist/index.html')
for(const file of ['javier.png','web.svg','linkedin.svg','github.svg']) await copyFile('assets/'+file,'dist/'+file)
const {metafile}=await build({entryPoints:['ui/app.js'],outdir:'dist',bundle:true,minify:true,metafile:true,
  target:'chrome110',loader:{'.woff2':'file'},legalComments:'eof'})

const packages=new Set(Object.keys(metafile.inputs).map(file=>file.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean))
const notices=[await readFile('NOTICE.txt','utf8')]
for(const dir of [...packages].sort()){
  const files=(await readdir(dir)).filter(name=>/^licen[cs]e/i.test(name))
  for(const name of files) notices.push(dir.slice(13)+'\n'+await readFile(dir+'/'+name,'utf8'))
}
await writeFile('dist/NOTICE.txt',notices.join('\n\n'))
