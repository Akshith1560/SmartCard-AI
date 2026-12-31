import {toast} from './components.js'
const byId=id=>document.getElementById(id)
const lens=byId('prism'),bend=byId('bend'),chroma=byId('chroma'),shine=byId('shine'),frost=byId('frost')
function render(){
  byId('amount').value=bend.value
  byId('fringe').value=chroma.value
  lens.configure({refraction:bend.value,chroma:chroma.value,specular:shine.checked ? 0.8 : 0,blur:Number(frost.value)})
}
for(const control of [bend,chroma,shine,frost]){
  control.addEventListener('input',render)
  control.addEventListener('change',render)
}
function preset(key){
  bend.value=key==='ice'?20:38
  chroma.value=key==='original' ? 0.18 : 0
  shine.checked=true
  frost.value=key==='ice'?'6':'0'
  render()
  lens.goHome()
  toast(key==='original'?'Original lens restored':'Preset applied')
}
byId('reset').addEventListener('click',()=>preset('original'))
document.querySelector('lg-menu').addEventListener('select',e=>preset(e.detail.value))
lens.addEventListener('keydown',e=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!dir)return
  e.preventDefault()
  lens.moveTo(Math.max(0,Math.min(lens.clientWidth,lens.pos.x+dir[0]*18)),Math.max(0,Math.min(lens.clientHeight,lens.pos.y+dir[1]*18)))
})
const toggle=byId('toggle'),orb=byId('orb'),status=byId('status')
let instance
function stop(){
  instance?.destroy()
  instance=undefined
  orb.removeAttribute('style')
  toggle.textContent='Start'
  status.textContent='Start the lens, then drag the dome across the type.'
}
toggle.onclick=async()=>{
  if(instance)return stop()
  toggle.disabled=true
  try {
    const {LiquidGlass}=await import('./webgl.js')
    orb.dataset.config=JSON.stringify({bevelMode:1,cornerRadius:30,zRadius:30,floating:true,blurAmount:0,refraction:1.2,edgeHighlight:.15,shadowOpacity:.2})
    instance=await LiquidGlass.init({root:byId('sample'),glassElements:[orb]})
    toggle.textContent='Stop'
    status.textContent='Drag the glass dome to magnify a word.'
  }catch{
    stop()
    status.textContent='WebGL is unavailable. Use the lens above instead.'
  }finally{toggle.disabled=false}
}
window.addEventListener('pagehide',stop)
document.addEventListener('visibilitychange',()=>{if(document.hidden&&instance)stop()})
