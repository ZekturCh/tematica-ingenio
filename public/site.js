const search = document.querySelector('input[type=search]');
const cards = Array.from(document.querySelectorAll('.card'));
const count = document.querySelector('.count');
function normalize(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
const terms = cards.map(card => normalize(card.textContent + ' ' + (card.dataset.terms || '')));
function filter() {
  const query = normalize(search.value.trim());
  let visible = 0;
  cards.forEach((card, i) => {
    card.hidden = !terms[i].includes(query);
    if (!card.hidden) visible++;
  });
  count.textContent = visible ? visible + ' ' + count.dataset.unit : 'Sin resultados. Prueba con otro nombre.';
}
search.addEventListener('input', filter);
filter();
const dialog = document.querySelector('dialog');
if (dialog) {
  const photo = dialog.querySelector('img');
  document.querySelector('.gallery').addEventListener('click', event => {
    const link = event.target.closest('a.card');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    dialog.showModal();
  });
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
}
