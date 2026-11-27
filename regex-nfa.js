// Regex -> NFA engine (Thompson's construction)
// Pipeline: tokenize -> add explicit concat -> infix to postfix -> build NFA

function tokenize(re) {
  const tokens = [];
  for (let i = 0; i < re.length; i++) {
    const c = re[i];
    if (c === '\\') {                         // escaped char is always a literal
      i++;
      if (i >= re.length) throw new Error('Dangling backslash at end');
      tokens.push({ type: 'char', value: re[i] });
    } else if (c === 'ε') {
      tokens.push({ type: 'eps' });
    } else if ('|*+?()'.includes(c)) {
      tokens.push({ type: 'op', value: c });
    } else {
      tokens.push({ type: 'char', value: c });
    }
  }
  return tokens;
}

function addConcat(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const cur = tokens[i];
    out.push(cur);
    const next = tokens[i + 1];
    if (!next) break;
    const left  = cur.type !== 'op' || [')', '*', '+', '?'].includes(cur.value);
    const right = next.type !== 'op' || next.value === '(';
    if (left && right) out.push({ type: 'op', value: '.' });
  }
  return out;
}

const PREC = { '|': 1, '.': 2, '*': 3, '+': 3, '?': 3 };

function toPostfix(tokens) {
  const out = [], stack = [];
  for (const t of tokens) {
    if (t.type !== 'op') { out.push(t); continue; }
    const v = t.value;
    if (v === '(') stack.push(t);
    else if (v === ')') {
      while (stack.length && stack[stack.length - 1].value !== '(') out.push(stack.pop());
      if (!stack.length) throw new Error('Mismatched parentheses: extra )');
      stack.pop();
    } else {
      while (stack.length) {
        const top = stack[stack.length - 1];
        if (top.value !== '(' && PREC[top.value] >= PREC[v]) out.push(stack.pop());
        else break;
      }
      stack.push(t);
    }
  }
  while (stack.length) {
    const t = stack.pop();
    if (t.value === '(') throw new Error('Mismatched parentheses: missing )');
    out.push(t);
  }
  return out;
}

function buildNFA(postfix) {
  let id = 0;
  const transitions = [];
  const newState = () => id++;
  const edge = (from, to, symbol = 'ε') => transitions.push({ from, to, symbol });
  const stack = [];

  for (const t of postfix) {
    if (t.type === 'char' || t.type === 'eps') {
      const s = newState(), f = newState();
      edge(s, f, t.type === 'char' ? t.value : 'ε');
      stack.push({ start: s, accept: f });
    } else if (t.value === '.') {
      const B = stack.pop(), A = stack.pop();
      if (!A || !B) throw new Error('Invalid expression');
      edge(A.accept, B.start);
      stack.push({ start: A.start, accept: B.accept });
    } else if (t.value === '|') {
      const B = stack.pop(), A = stack.pop();
      if (!A || !B) throw new Error('"|" needs an expression on both sides');
      const s = newState(), f = newState();
      edge(s, A.start); edge(s, B.start);
      edge(A.accept, f); edge(B.accept, f);
      stack.push({ start: s, accept: f });
    } else {                                  // * + ?
      const A = stack.pop();
      if (!A) throw new Error(`"${t.value}" has nothing to repeat`);
      const s = newState(), f = newState();
      edge(s, A.start);
      edge(A.accept, f);
      if (t.value !== '?') edge(A.accept, A.start); // loop back for * and +
      if (t.value !== '+') edge(s, f);              // skip for * and ?
      stack.push({ start: s, accept: f });
    }
  }
  if (stack.length !== 1) throw new Error('Invalid expression');
  return { states: [...Array(id).keys()], start: stack[0].start, accept: stack[0].accept, transitions };
}

function regexToNFA(re) {
  if (!re || !re.length) throw new Error('Enter a regular expression');
  const postfix = toPostfix(addConcat(tokenize(re)));
  const nfa = buildNFA(postfix);
  nfa.postfix = postfix.map(t => (t.type === 'eps' ? 'ε' : t.value)).join(' ');
  return nfa;
}

// ---- Simulation ----
function epsClosure(nfa, set) {
  const stack = [...set], closure = new Set(set);
  while (stack.length) {
    const s = stack.pop();
    for (const e of nfa.transitions)
      if (e.from === s && e.symbol === 'ε' && !closure.has(e.to)) {
        closure.add(e.to); stack.push(e.to);
      }
  }
  return closure;
}

function accepts(nfa, str) {
  let cur = epsClosure(nfa, new Set([nfa.start]));
  for (const ch of str) {
    const next = new Set();
    for (const s of cur)
      for (const e of nfa.transitions)
        if (e.from === s && e.symbol === ch) next.add(e.to);
    cur = epsClosure(nfa, next);
  }
  return cur.has(nfa.accept);
}

module.exports = { tokenize, addConcat, toPostfix, buildNFA, regexToNFA, accepts };
