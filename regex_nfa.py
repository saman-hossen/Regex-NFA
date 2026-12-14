EPS = 'ε'
PREC = {'|': 1, '.': 2, '*': 3, '+': 3, '?': 3}

def tokenize(re):
    toks, i = [], 0
    while i < len(re):
        if re[i] == '\\':
            i += 1
            if i == len(re): raise ValueError('Dangling \\')
            toks.append(('c', re[i]))
        elif re[i] == EPS:
            toks.append(('e', EPS))
        elif re[i] in '|*+?()':
            toks.append(('o', re[i]))
        else:
            toks.append(('c', re[i]))
        i += 1

    out = []
    for j, cur in enumerate(toks):
        out.append(cur)
        if j + 1 < len(toks):
            nxt = toks[j + 1]
            if (cur[0] != 'o' or cur[1] in ')*+?') and (nxt[0] != 'o' or nxt[1] == '('):
                out.append(('o', '.'))
    return out

def to_postfix(toks):
    out, st = [], []
    for k, v in toks:
        if k != 'o':
            out.append((k, v))
        elif v == '(':
            st.append(v)
        elif v == ')':
            while st and st[-1] != '(': out.append(('o', st.pop()))
            if not st: raise ValueError('Extra )')
            st.pop()
        else:
            while st and st[-1] != '(' and PREC[st[-1]] >= PREC[v]:
                out.append(('o', st.pop()))
            st.append(v)
    while st:
        if st[-1] == '(': raise ValueError('Missing )')
        out.append(('o', st.pop()))
    return out

def build_nfa(postfix):
    n, edges, st = 0, [], []
    new_s = lambda: (n := n + 1) - 1
    edge = lambda a, b, s=EPS: edges.append((a, b, s))

    for k, v in postfix:
        if k in ('c', 'e'):
            s, f = new_s(), new_s()
            edge(s, f, v if k == 'c' else EPS)
            st.append((s, f))
        elif v == '.':
            b, a = st.pop(), st.pop()
            edge(a[1], b[0])
            st.append((a[0], b[1]))
        elif v == '|':
            b, a = st.pop(), st.pop()
            s, f = new_s(), new_s()
            edge(s, a[0]); edge(s, b[0]); edge(a[1], f); edge(b[1], f)
            st.append((s, f))
        else:  # * + ?
            a = st.pop()
            s, f = new_s(), new_s()
            edge(s, a[0]); edge(a[1], f)
            if v != '?': edge(a[1], a[0])
            if v != '+': edge(s, f)
            st.append((s, f))

    start, accept = st.pop()
    return n, edges, start, accept

def eps_close(edges, states):
    seen, st = set(states), list(states)
    while st:
        cur = st.pop()
        for f, t, sym in edges:
            if f == cur and sym == EPS and t not in seen:
                seen.add(t); st.append(t)
    return seen

def accepts(nfa, text):
    _, edges, start, accept = nfa
    cur = eps_close(edges, {start})
    for ch in text:
        nxt = {t for f, t, sym in edges if f in cur and sym == ch}
        cur = eps_close(edges, nxt)
    return accept in cur

def main():
    re = input('Regex: ').strip()
    pf = to_postfix(tokenize(re))
    nfa = build_nfa(pf)
    print('Postfix:', ' '.join(v for _, v in pf))
    while (s := input('> ')) != '':
        print('accepted' if accepts(nfa, s) else 'rejected')

if __name__ == '__main__':
    main()
