const $ = id => document.getElementById(id);
const op = $('op');
const tiles = document.createElement('div');
tiles.className = 'tiles';
for (const o of op.options) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: o.text });
  b.onclick = () => { op.value = o.value; op.dispatchEvent(new Event('input')); sync(); };
  b.dataset.v = o.value; tiles.append(b);
}
op.parentElement.hidden = true; op.parentElement.before(tiles);
function sync() {
  tiles.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === op.value));
  for (const id of ['start', 'end']) $(id).parentElement.hidden = op.value !== 'trim';
  $('crf').parentElement.hidden = op.value === 'mp3';
}
addEventListener('hashchange', sync); sync();
const list = $('files');
new MutationObserver(() => document.body.classList.toggle('has-files', !!list.children.length)).observe(list, { childList: true });
$('more').onclick = () => document.querySelector('nav').classList.toggle('open');
addEventListener('hashchange', () => document.querySelector('nav').classList.remove('open'));
