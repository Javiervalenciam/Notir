// A small ink landscape. Reuse the same silhouettes at three depths.
export function landscape() {
  let seed=125
  const rand=()=> (seed = seed * 16807 % 2147483647)/2147483647
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
  const stars=repeat(48,()=>`<circle cx="${78+rand()*304}" cy="${9+rand()*70}" r="${rand()*.96+.24}" opacity="${rand()*.65+.3}"/>`)
  const ridge=(points,opacity,trees)=>{
    let d='',forest=''
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1], [end,h]=points[i]
      for(let a=x;a<end;a+=2){
        const b=y+(h-y)*(a-x)/(end-x)+rand()*3
        d+=(d?'L':'M')+a+' '+b.toFixed(1)
        if(trees && rand()<.52) forest+=`<use href="#pine" transform="translate(${a} ${b+3}) scale(${(.08+rand()*trees).toFixed(2)})"/>`
      }
    }
    return `<g opacity="${opacity}"><path d="${d}V134H0Z"/>${forest}</g>`
  }
  const layers=ridge([[0,114],[84,75],[112,82],[152,52],[162,60],[175,55],[216,89],[238,78],[251,81],[301,41],[327,67],[340,63],[409,103],[460,97]],.28,0)
    +ridge([[0,99],[71,87],[95,94],[132,76],[192,111],[227,106],[270,88],[295,96],[351,75],[420,96],[460,81]],.46,.14)
    +ridge([[0,95],[81,106],[121,116],[180,124],[221,133],[271,122],[328,108],[390,102],[460,91]],.9,.38)
  const ripples=repeat(65,i=>{
    const y=rand()*32,w=(34-y)*5
    return `<path stroke="currentColor" opacity="${.15+rand()*.56}" d="M${222+(rand()-.5)*w*2} ${136+y}h${rand()*22+2}"/>`
  })
  return `<svg viewBox="0 0 460 175" fill="currentColor" aria-hidden="true">
    <defs>
      <path id="pine" d="M0 0h-2v-10h-15l9-12-7 1 10-14-6 1 8-14h-4l7-21 6 21H3l8 14-6-1 10 14-7-1 10 12H2V0Z"/>
      <linearGradient id="fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".23" stop-color="white"/><stop offset=".77" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
      <mask id="edge"><rect width="460" height="175" fill="url(#fade)"/></mask>
    </defs>
    <g mask="url(#edge)">${stars}
    <path d="M233 19a20 20 0 1 0 19 29 18 18 0 0 1-19-29Z"/>
    <path d="m188 20 1.4 5.6L195 27l-5.6 1.4L188 34l-1.4-5.6L181 27l5.6-1.4ZM267 49l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    ${layers}${ripples}
    <g fill="var(--silhouette)">
      <path d="M0 105q83 4 163 29L0 141Zm460-5q-96 15-167 34l167 7Z"/>
      <use href="#pine" transform="translate(85 129) scale(.76)"/><use href="#pine" transform="translate(111 132) scale(1.04)"/>
      <use href="#pine" transform="translate(133 135) scale(.55)"/><use href="#pine" transform="translate(345 133) scale(.7)"/>
      <use href="#pine" transform="translate(364 132) scale(1.16)"/><use href="#pine" transform="translate(387 131) scale(.85)"/>
    </g></g></svg>`
}
