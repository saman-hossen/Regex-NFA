"""
Regex -> NFA converter (Thompson's construction)

Pipeline: tokenize -> add explicit concat -> infix to postfix -> build NFA
Run:  python regex_nfa.py
"""

EPS = 'ε'
OPS = '|*+?()'
PREC = {'|': 1, '.': 2, '*': 3, '+': 3, '?': 3}


# ---------- Step 1: Tokenize ----------
def tokenize(regex):
    tokens = []
    i = 0
    while i < len(regex):
        c = regex[i]
        if c == '\\':                          # escaped char is always a literal
            i += 1
            if i >= len(regex):
                raise ValueError('Dangling backslash at end')
            tokens.append(('char', regex[i]))
        elif c == EPS:
            tokens.append(('eps', EPS))
        elif c in OPS:
            tokens.append(('op', c))
        else:
            tokens.append(('char', c))
        i += 1
    return tokens


# ---------- Step 2: Insert explicit concatenation ----------
def add_concat(tokens):
    out = []
    for i, cur in enumerate(tokens):
        out.append(cur)
        if i + 1 >= len(tokens):
            break
        nxt = tokens[i + 1]
        left_ok = cur[0] != 'op' or cur[1] in ')*+?'
        right_ok = nxt[0] != 'op' or nxt[1] == '('
        if left_ok and right_ok:
            out.append(('op', '.'))
    return out


# ---------- Step 3: Infix -> Postfix (Shunting-yard) ----------
def to_postfix(tokens):
    out, stack = [], []
    for t in tokens:
        if t[0] != 'op':
            out.append(t)
            continue
        v = t[1]
        if v == '(':
            stack.append(t)
        elif v == ')':
            while stack and stack[-1][1] != '(':
                out.append(stack.pop())
            if not stack:
                raise ValueError('Mismatched parentheses: extra )')
            stack.pop()
        else:
            while stack and stack[-1][1] != '(' and PREC[stack[-1][1]] >= PREC[v]:
                out.append(stack.pop())
            stack.append(t)
    while stack:
        t = stack.pop()
        if t[1] == '(':
            raise ValueError('Mismatched parentheses: missing )')
        out.append(t)
    return out


# ---------- Step 4: Thompson's construction ----------
class NFA:
    def __init__(self):
        self.count = 0
        self.transitions = []                  # (from, to, symbol)
        self.start = None
        self.accept = None

    def new_state(self):
        self.count += 1
        return self.count - 1

    def edge(self, f, t, symbol=EPS):
        self.transitions.append((f, t, symbol))


def build_nfa(postfix):
    nfa = NFA()
    stack = []                                 # fragments: (start, accept)

    for kind, v in postfix:
        if kind in ('char', 'eps'):
            s, f = nfa.new_state(), nfa.new_state()
            nfa.edge(s, f, v if kind == 'char' else EPS)
            stack.append((s, f))
        elif v == '.':
            if len(stack) < 2:
                raise ValueError('Invalid expression')
            b, a = stack.pop(), stack.pop()
            nfa.edge(a[1], b[0])
            stack.append((a[0], b[1]))
        elif v == '|':
            if len(stack) < 2:
                raise ValueError('"|" needs an expression on both sides')
            b, a = stack.pop(), stack.pop()
            s, f = nfa.new_state(), nfa.new_state()
            nfa.edge(s, a[0]); nfa.edge(s, b[0])
            nfa.edge(a[1], f); nfa.edge(b[1], f)
            stack.append((s, f))
        else:                                  # * + ?
            if not stack:
                raise ValueError(f'"{v}" has nothing to repeat')
            a = stack.pop()
            s, f = nfa.new_state(), nfa.new_state()
            nfa.edge(s, a[0])
            nfa.edge(a[1], f)
            if v != '?':
                nfa.edge(a[1], a[0])           # loop back for * and +
            if v != '+':
                nfa.edge(s, f)                 # skip for * and ?
            stack.append((s, f))

    if len(stack) != 1:
        raise ValueError('Invalid expression')
    nfa.start, nfa.accept = stack[0]
    return nfa


def regex_to_nfa(regex):
    if not regex:
        raise ValueError('Enter a regular expression')
    postfix = to_postfix(add_concat(tokenize(regex)))
    nfa = build_nfa(postfix)
    nfa.postfix = ' '.join(v for _, v in postfix)
    return nfa


# ---------- Simulation ----------
def eps_closure(nfa, states):
    closure = set(states)
    stack = list(states)
    while stack:
        s = stack.pop()
        for f, t, sym in nfa.transitions:
            if f == s and sym == EPS and t not in closure:
                closure.add(t)
                stack.append(t)
    return closure


def accepts(nfa, string):
    current = eps_closure(nfa, {nfa.start})
    for ch in string:
        nxt = {t for f, t, sym in nfa.transitions if f in current and sym == ch}
        current = eps_closure(nfa, nxt)
    return nfa.accept in current


# ---------- Terminal interface ----------
def main():
    print('Regex -> NFA (Thompson). Operators: | * + ? ( ) ε and escapes like \\+')
    regex = input('Regex: ').strip()
    try:
        nfa = regex_to_nfa(regex)
    except ValueError as e:
        print('Error:', e)
        return

    print('\nPostfix :', nfa.postfix)
    print('States  :', nfa.count, '(q0 to q%d)' % (nfa.count - 1))
    print('Start   : q%d' % nfa.start)
    print('Accept  : q%d' % nfa.accept)
    print('\n%-8s %-8s %-8s' % ('From', 'Symbol', 'To'))
    for f, t, sym in nfa.transitions:
        print('%-8s %-8s %-8s' % ('q%d' % f, sym, 'q%d' % t))

    print('\nTest strings (empty line to quit):')
    while True:
        s = input('> ')
        if s == '':
            break
        print('accepted' if accepts(nfa, s) else 'rejected')


if __name__ == '__main__':
    main()
