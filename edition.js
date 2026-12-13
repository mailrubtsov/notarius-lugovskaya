const menu = document.querySelector('.menuBtn')
const nav = document.querySelector('nav')
function toggle(open) {
  nav.classList.toggle('opened', open)
  menu.setAttribute('aria-expanded',String(open))
}
menu.onclick = () => toggle(!nav.classList.contains('opened'))
document.addEventListener('click', e => { if (!menu.contains(e.target)) toggle(false) })
document.addEventListener('keydown', e => {
  if(e.key==='Escape' && nav.classList.contains('opened')) {toggle(false); menu.focus()}
})
const field = document.querySelector('input')
const items = [...document.querySelectorAll('.items a')]
const clean = str => str.toLowerCase().replaceAll('ё','е').trim()
field.oninput = () => {
  const words = clean(field.value).split(/\s+/)
  for(const item of items) {
    const terms = clean(item.textContent + ' ' + item.dataset.keys)
    item.hidden = !words.every(w => terms.includes(w))
  }
  document.querySelector('#empty').hidden = items.some(a=>!a.hidden)
}
const rail = document.querySelector('.rail')
const [prev,next] = document.querySelectorAll('.controls button')
function update() {
  prev.disabled = rail.scrollLeft <= 1
  next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1
}
for(const button of [prev,next]) {
  button.onclick = () => rail.scrollBy({left:(button===next?1:-1)*(rail.children[1].offsetLeft-rail.children[0].offsetLeft)})
}
rail.onscroll=update
new ResizeObserver(update).observe(rail)
const task=document.querySelector('select')
if(task){
  const showTask=()=>{
    const jump=document.querySelector('.jump')
    jump.href=task.value
    jump.setAttribute('aria-label','Об услуге «'+task.selectedOptions[0].text+'»')
  }
  task.addEventListener('change',showTask)
  window.addEventListener('pageshow',showTask)
}
if('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches){
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting){
      entry.target.classList.add('in')
      io.unobserve(entry.target)
    }
  })
  document.querySelectorAll('.block h2,.paper,.about img').forEach(el=>io.observe(el))
}
