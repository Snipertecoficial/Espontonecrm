const printButton = document.querySelector('[data-print]');
const details = [...document.querySelectorAll('details')];
let openBeforePrint = null;

printButton.hidden = false;
printButton.addEventListener('click', () => window.print());

document.addEventListener('click', (event) => {
  const link = event.target.closest('.module-strip a, .timeline a, .planner-changes a');
  if (!link) return;

  const phase = document.getElementById(link.hash.slice(1));
  phase.open = true;
  phase.querySelector('summary').focus({ preventScroll: true });
});

window.addEventListener('beforeprint', () => {
  openBeforePrint ??= details.map((section) => section.open);
  details.forEach((section) => { section.open = true; });
});

window.addEventListener('afterprint', () => {
  if (!openBeforePrint) return;
  details.forEach((section, index) => { section.open = openBeforePrint[index]; });
  openBeforePrint = null;
});

const planner = document.querySelector('[data-planner]');
const resourceSelect = planner.elements.recurso;
const phaseSelect = planner.elements.fase;
const submitMove = planner.querySelector('[type="submit"]');
const restore = planner.querySelector('[type="reset"]');
const current = planner.querySelector('[data-current]');
const status = planner.querySelector('[data-status]');
const changes = document.querySelector('[data-changes]');
const changeList = changes.querySelector('ul');
const phases = new Map([...document.querySelectorAll('.phase')].map((phase, index) => [
  phase.id,
  {
    section: phase,
    label: `${index + 1} · ${phase.querySelector('.phase-label strong').textContent}`,
    list: phase.querySelector('.phase-content ul'),
  },
]));
const phaseItems = [...phases.values()].flatMap(({ section, list }) =>
  [...list.children].map((element) => ({ element, originalPhase: section.id })));
const resources = new Map(phaseItems.filter(({ element }) => element.dataset.resource)
  .map((item) => [item.element.dataset.resource, item]));
const storageKey = 'proposta-espontone:realocacoes-v1';
const moves = new Map();

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
  for (const [resource, phase] of Object.entries(saved)) {
    if (resources.has(resource) && phases.has(phase) && phase !== resources.get(resource).originalPhase) {
      moves.set(resource, phase);
    }
  }
} catch {
  // The planner also works when browser storage is unavailable.
}

function storeMoves() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(moves)));
  } catch {
    // The current page still keeps the suggested changes.
  }
}

function updateForm() {
  const resource = resources.get(resourceSelect.value);
  const phaseId = moves.get(resourceSelect.value) ?? resource?.originalPhase;
  current.textContent = phaseId ? `Fase atual · ${phases.get(phaseId).label}` : '';
  phaseSelect.disabled = !resource;
  for (const option of phaseSelect.options) {
    option.disabled = option.value === phaseId;
  }
  if (phaseSelect.selectedOptions[0]?.disabled) phaseSelect.value = '';
  submitMove.disabled = !resource || !phaseSelect.value;
  restore.disabled = moves.size === 0;
}

function renderMoves() {
  const updatedList = document.createDocumentFragment();
  const affectedPhases = new Set();
  for (const { element, originalPhase } of phaseItems) {
    const destination = moves.get(element.dataset.resource) ?? originalPhase;
    phases.get(destination).list.append(element);
    if (destination === originalPhase) continue;

    affectedPhases.add(originalPhase).add(destination);
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `#${destination}`;
    link.textContent = phases.get(destination).label;
    item.append(`${element.dataset.label} · da fase ${phases.get(originalPhase).label} para a fase `, link);
    updatedList.append(item);
  }
  for (const [id, { section, list }] of phases) {
    const adjusted = affectedPhases.has(id);
    section.querySelector('.acceptance h3').textContent = adjusted ? 'Critério de aceite original' : 'Critério de aceite';
    section.querySelector('.phase-outcome').hidden = adjusted;
    list.classList.toggle('without-deliverables', list.children.length === 0);
  }
  changeList.replaceChildren(updatedList);
  changes.hidden = moves.size === 0;
  updateForm();
}

resourceSelect.add(new Option('Selecione um recurso', ''));
for (const [id, { element }] of resources) {
  resourceSelect.add(new Option(element.dataset.label, id));
}
phaseSelect.add(new Option('Selecione uma fase', ''));
for (const [id, { label }] of phases) {
  phaseSelect.add(new Option(label, id));
}
planner.addEventListener('change', updateForm);

planner.addEventListener('submit', (event) => {
  event.preventDefault();
  const id = resourceSelect.value;
  const resource = resources.get(id);
  const destination = phaseSelect.value;
  const phase = phases.get(destination);
  if (!resource || !phase || destination === (moves.get(id) ?? resource.originalPhase)) return;

  if (destination === resource.originalPhase) moves.delete(id);
  else moves.set(id, destination);

  phase.section.open = true;
  storeMoves();
  renderMoves();
  status.textContent = `${resource.element.dataset.label} agora está na fase ${phase.label}.`;
});

planner.addEventListener('reset', (event) => {
  event.preventDefault();
  moves.clear();
  resourceSelect.value = '';
  phaseSelect.value = '';
  storeMoves();
  renderMoves();
  status.textContent = 'A distribuição original dos recursos foi restaurada.';
  resourceSelect.focus();
});

renderMoves();
planner.hidden = false;
document.querySelector('[data-planner-link]').hidden = false;
