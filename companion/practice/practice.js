'use strict';

// The extension can use this page exactly like another HTTPS editor. Keep the
// practice note in the textarea. Only the fixed, public brief can be copied here.
const brief = document.getElementById('brief');
const select = document.getElementById('select');
const copy = document.getElementById('copy');
const statusLine = document.getElementById('selection');
const note = document.getElementById('note');
const placed = document.getElementById('placed');
const clear = document.getElementById('clear');

const copyTip = statusLine.textContent;
let highlighted = false;
function selectBrief() {
  brief.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(brief);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  highlighted = selection.toString() === brief.textContent;
  statusLine.textContent = highlighted
    ? 'Brief selected. Click Billy in the toolbar or copy the selection.'
    : 'Select the brief above to use it with Billy.';
}

document.addEventListener('selectionchange', () => {
  if (highlighted && window.getSelection().toString() !== brief.textContent) {
    highlighted = false;
    statusLine.textContent = copyTip;
  }
});
select.addEventListener('click', selectBrief);
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(brief.textContent);
    highlighted = false;
    statusLine.textContent = 'Brief copied. Open Billy, paste it into the question box and ask.';
  } catch {
    selectBrief();
  }
});

function updateNote() {
  clear.disabled = !note.value;
  const filled = !!note.value.trim();
  placed.toggleAttribute('data-ready', filled);
  placed.textContent = filled ? 'Note in this tab only' : 'Waiting for a note';
}

function reset() {
  note.value = '';
  updateNote();
}

note.addEventListener('input', updateNote);
clear.addEventListener('click', () => { reset(); note.focus(); });
window.addEventListener('pagehide', reset);
window.addEventListener('pageshow', updateNote);
select.hidden = copy.hidden = clear.hidden = false;
updateNote();
