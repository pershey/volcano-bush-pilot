// Small helpers the HUD panels share: make an element, set text only when it changed (the HUD refreshes
// every frame, so untouched nodes must stay untouched), set a class by state, and fill a progress bar.

/** Create an element with a class and optional text, appended to a parent when one is given. */
export function el(tag, className, text, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  if (parent) parent.append(node);
  return node;
}

/** Set a node's text only if it differs from what is already shown. */
export function setText(node, text) {
  const value = String(text);
  if (node.__shown !== value) {
    node.__shown = value;
    node.textContent = value;
  }
}

/** Set a node's whole class string only if it differs. */
export function setClass(node, className) {
  if (node.__class !== className) {
    node.__class = className;
    node.className = className;
  }
}

/** A titled panel: returns the board and its title node. */
export function panel(parent, className, title) {
  const board = el('div', `panel ${className}`, null, parent);
  const head = el('div', 'panel-title', title, board);
  return { board, head };
}

/** A thin progress bar; returns a function that sets its fill from 0 to 1 and its verdict colour. */
export function bar(parent) {
  const track = el('div', 'bar', null, parent);
  const fill = el('i', '', null, track);
  let shown = -1;
  return (fraction, verdict = '') => {
    const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
    if (pct !== shown) {
      shown = pct;
      fill.style.width = `${pct}%`;
    }
    setClass(track, verdict ? `bar ${verdict}` : 'bar');
  };
}

/** Keep a list of child rows in step with a count, creating and hiding rows as needed. */
export function rows(parent, make) {
  const list = [];
  return (count) => {
    while (list.length < count) list.push(make(parent, list.length));
    list.forEach((row, index) => {
      const show = index < count;
      if (row.root.__visible !== show) {
        row.root.__visible = show;
        row.root.style.display = show ? '' : 'none';
      }
    });
    return list;
  };
}

/** The verdict class for a grade word used by the disciplines and the fuel plan. */
export function verdictClass(grade) {
  return grade === 'good' ? 'good' : grade === 'bad' ? 'bad' : grade === 'warn' ? 'warn' : '';
}
