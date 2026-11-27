const search = document.querySelector('input[type=search]');
let cards = Array.from(document.querySelectorAll('.card, .opening'));
const count = document.querySelector('.count');
function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
let terms = cards.map(card => normalize(card.textContent + ' ' + (card.dataset.terms || '')));
let sections = Array.from(document.querySelectorAll('.category-nav button'));
let group = sections[0]?.dataset.group;
function selectGroup(button) {
  group = button.dataset.group;
  sections.forEach(item => {
    const selected = item === button;
    item.setAttribute('aria-pressed', String(selected));
    document.getElementById(item.dataset.group).hidden = !selected;
  });
  search.value = '';
  search.placeholder = 'Buscar en ' + button.textContent.toLowerCase();
  search.setAttribute('aria-label', search.placeholder);
  filter();
}
sections.forEach(button => button.onclick = () => { selectGroup(button); history.replaceState(null, "", "#" + group); });
function filter() {
  const query = normalize(search.value.trim());
  let visible = 0;
  cards.forEach((card, i) => {
    card.hidden = (group && card.closest('.group-panel')?.id !== group) || !terms[i].includes(query);
    if (!card.hidden) visible++;
  });
  count.textContent = visible ? visible + ' ' + (visible === 1 ? count.dataset.unit.slice(0, -1) : count.dataset.unit) : 'Sin resultados. Prueba con otro nombre.';
}
search.addEventListener('input', filter);
if (sections.length) selectGroup(sections.find(item => "#" + item.dataset.group === location.hash) || sections[0]);
else filter();
function reindexCatalog() {
  const query = search.value;
  cards = Array.from(document.querySelectorAll('.card, .opening'));
  terms = cards.map(card => normalize(card.textContent + ' ' + (card.dataset.terms || '')));
  sections = Array.from(document.querySelectorAll('.category-nav button'));
  for (const button of sections) button.onclick = () => {
    selectGroup(button);
    history.replaceState(null, "", "#" + group);
  };
  if (sections.length) selectGroup(sections.find(button => button.dataset.group === group) || sections[0]);
  search.value = query;
  filter();
}
const dialog = document.querySelector('dialog');
if (dialog) {
  dialog.className = 'viewer';
  dialog.setAttribute('aria-labelledby', 'viewer-name');
  dialog.innerHTML = `
    <div class="viewer-top">
      <span class="viewer-theme"></span>
      <button type="button" class="viewer-close" aria-label="Cerrar galería" title="Cerrar galería">×</button>
    </div>
    <div class="viewer-track" role="region" aria-label="Fotos de la temática" tabindex="0"></div>
    <div class="viewer-bottom">
      <div class="viewer-info" aria-live="polite" aria-atomic="true">
        <h2 id="viewer-name"></h2><p class="viewer-notes"></p>
      </div>
      <div class="viewer-nav">
        <button type="button" class="prev" aria-label="Foto anterior">‹</button>
        <span class="viewer-count"></span>
        <button type="button" class="next" aria-label="Foto siguiente">›</button>
      </div>
    </div>`;
  dialog.querySelector('.viewer-theme').textContent = document.querySelector('main h1').textContent;
  const track = dialog.querySelector('.viewer-track');
  const heading = dialog.querySelector('h2');
  const notes = dialog.querySelector('.viewer-notes');
  const previous = dialog.querySelector('.prev');
  const next = dialog.querySelector('.next');
  const counter = dialog.querySelector('.viewer-count');
  let slides = [];
  let active = -1;
  function describe(index) {
    if (index === active || !slides[index]) return;
    active = index;
    const card = slides[index];
    dialog.classList.toggle('show-original-labels', card.classList.contains('mixed-slide'));
    heading.textContent = card.querySelector('h2').textContent;
    const details = card.querySelector('p');
    notes.replaceChildren(...Array.from(details?.childNodes || [], node => node.cloneNode(true)));
    notes.hidden = !notes.textContent.trim();
    counter.textContent = (index + 1) + ' / ' + slides.length;
    previous.disabled = index === 0;
    next.disabled = index === slides.length - 1;
  }
  function move(delta) {
    const index = Math.min(slides.length - 1, Math.max(0, active + delta));
    track.scrollTo({ left: track.clientWidth * index,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  track.addEventListener('scroll', () => {
    if (dialog.open && track.clientWidth) describe(Math.round(track.scrollLeft / track.clientWidth));
  }, {passive: true});
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  document.querySelector('main').addEventListener('click', event => {
    const link = event.target.closest('a.card');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    slides = cards.filter(card => !card.hidden && card.matches('a.card'));
    const index = slides.indexOf(link);
    active = -1;
    track.replaceChildren(...slides.map((card, i) => {
      const photo = new Image();
      photo.loading = Math.abs(index - i) < 2 ? 'eager' : 'lazy';
      photo.alt = card.querySelector('h2').textContent;
      photo.src = card.dataset.view || card.href;
      if (card.dataset.viewInset) photo.style.objectViewBox = 'inset(' + card.dataset.viewInset + ')';
      photo.draggable = false;
      return photo;
    }));
    describe(index);
    dialog.showModal();
    track.scrollTo({left: track.clientWidth * index, behavior:'instant'});
  });
  dialog.querySelector('.viewer-close').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  };
}