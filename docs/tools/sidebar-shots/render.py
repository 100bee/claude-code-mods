"""ui.drawn() 화면 데이터를 터미널처럼 글자 칸에 배치해 SVG로 그린다 (make.py가 부름) · Lay out ui.drawn() trees on a character grid as SVG."""
import json, sys, os, unicodedata
from html import escape

S = sys.argv[1]
OUT = sys.argv[2]
shots = json.load(open(os.path.join(S, 'shots.json'), encoding='utf-8'))

FG, DIM, BG = '#d4d4d4', '#6e737b', '#16171a'
CELL, LH, FS = 8.4, 20, 14
WIDTH = 46


def cw(ch):
    return 2 if unicodedata.east_asian_width(ch) in ('W', 'F') else 1


def cells(s):
    return sum(cw(c) for c in s)


def merge(st, props):
    st = dict(st)
    if props.get('color'):
        st['color'] = props['color']
    if props.get('dimColor'):
        st['dim'] = True
    if props.get('weight') in ('bold', 'semibold'):
        st['bold'] = True
    if props.get('underline'):
        st['underline'] = True
    return st


def line_cells(line):
    return sum(cells(t) for t, _ in line)


def cut_end(line, w):
    out, used = [], 0
    for t, st in line:
        buf = ''
        for c in t:
            if used + cw(c) > w:
                if buf:
                    out.append((buf, st))
                return out
            buf += c
            used += cw(c)
        if buf:
            out.append((buf, st))
    return out


def cut_start(line, w):
    rev = [(t[::-1], st) for t, st in reversed(line)]
    return [(t[::-1], st) for t, st in reversed(cut_end(rev, w))]


def wrap(line, w):
    """단어 단위로 줄 바꿈 (단어가 한 줄보다 길면 글자 단위)"""
    import re as _re
    words = []  # (조각, 스타일) 단어 단위 묶음
    for t, st in line:
        for tok in _re.findall(r'\s+|\S+', t):
            words.append((tok, st))
    lines, cur, used = [], [], 0
    for tok, st in words:
        n = cells(tok)
        if tok.isspace():
            if used + n <= w:
                cur.append((tok, st))
                used += n
            continue
        if used + n > w and used > 0:
            while cur and cur[-1][0].isspace():
                cur.pop()
            lines.append(cur)
            cur, used = [], 0
        while n > w:
            head = cut_end([(tok, st)], w)[0][0]
            lines.append([(head, st)])
            tok = tok[len(head):]
            n = cells(tok)
        cur.append((tok, st))
        used += n
    lines.append(cur)
    # 같은 모양 조각은 다시 이어 붙임 (따로 그리면 칸 맞춤 때문에 띄어쓰기가 넓어 보임)
    joined = []
    for l in lines:
        out = []
        for tok, st in l:
            if out and out[-1][1] == st:
                out[-1] = (out[-1][0] + tok, st)
            else:
                out.append((tok, st))
        joined.append(out)
    return joined


def inline(n, st):
    """Text 안쪽: 여러 줄이 될 수 있는 조각 목록"""
    lines = [[]]
    for c in n.get('children') or []:
        if isinstance(c, str):
            parts = c.split('\n')
            lines[-1].append((parts[0], st))
            for p in parts[1:]:
                lines.append([(p, st)])
        else:
            sub = inline(c, merge(st, c.get('props') or {})) if c['type'] in ('Text', 'Button') and c.get('children') else render(c, 999, st)
            lines[-1] += sub[0]
            lines += sub[1:]
    return lines


def render(n, w, st):
    if isinstance(n, str):
        return [[(n, st)]]
    t, p = n['type'], n.get('props') or {}
    if t == 'Text':
        lines = inline(n, merge(st, p))
        mode = p.get('wrap')
        if mode == 'truncate-end':
            return [cut_end(l, w) for l in lines]
        if mode == 'truncate-start':
            return [cut_start(l, w) for l in lines]
        return [x for l in lines for x in wrap(l, w)]
    if t == 'Button':
        s2 = merge(st, p)
        if n.get('children'):
            lines = inline(n, s2)
        else:
            label = p.get('label', '')
            lines = [[(label if p.get('plain') else f'[ {label} ]', s2)]]
        return [cut_end(l, w) for l in lines]
    if t == 'Input':
        line = [(p.get('label', '') + ' ', dict(st, bold=True)), ('› ', dict(st, dim=True))]
        line.append((p.get('value') or p.get('placeholder', ''), dict(st, dim=not p.get('value'))))
        return [cut_end(line, w)]
    if t == 'Select':
        cur = next((o['label'] for o in p.get('options', []) if o['value'] == p.get('value')), p.get('value', ''))
        return [cut_end([(p.get('label', '') + ' ', dict(st, dim=True)), (cur + ' ▾', st)], w)]
    if t == 'Code':
        out = []
        for l in p.get('source', '').rstrip('\n').split('\n'):
            c = '#7fb069' if l.startswith('+') else '#e5534b' if l.startswith('-') else '#5ec8f2' if l.startswith('@@') else None
            s2 = dict(st, color=c) if c else dict(st, dim=l.startswith('diff '))
            out += [cut_end([(l, s2)], w)]
        return out
    if t == 'Box':
        bw = min(w, p['width']) if isinstance(p.get('width'), int) else w
        if p.get('flexDirection') == 'row':
            gap = p.get('columnGap', 0)
            blocks, used = [], 0
            kids = n.get('children') or []
            # flexWrap: 한 줄에 안 들어가는 자식은 다음 줄로 (버튼 줄 등)
            if p.get('flexWrap') == 'wrap':
                rows, cur, used = [], [], 0
                for c in kids:
                    b = render(c, bw, st)
                    cwid = max((line_cells(l) for l in b), default=0)
                    if cur and used + gap + cwid > bw:
                        rows.append(cur)
                        cur, used = [], 0
                    cur.append(c)
                    used += (gap if used else 0) + cwid
                if cur:
                    rows.append(cur)
                if len(rows) > 1:
                    out = []
                    for r in rows:
                        out += render({'type': 'Box', 'props': {'flexDirection': 'row', 'columnGap': gap}, 'children': r}, bw, st)
                    return out
                used = 0
            for i, c in enumerate(kids):
                cpw = (c.get('props') or {}).get('width') if isinstance(c, dict) else None
                avail = max(1, bw - used)
                b = render(c, avail, st)
                bwid = cpw if isinstance(cpw, int) else max((line_cells(l) for l in b), default=0)
                blocks.append((b, bwid))
                used += bwid + gap
            h = max((len(b) for b, _ in blocks), default=0)
            lines = []
            for r in range(h):
                line = []
                for i, (b, bwid) in enumerate(blocks):
                    seg = b[r] if r < len(b) else []
                    line += seg
                    pad = bwid - line_cells(seg) + (gap if i < len(blocks) - 1 else 0)
                    if pad > 0:
                        line.append((' ' * pad, st))
                lines.append(cut_end(line, bw))
            return lines
        gap = p.get('rowGap', 0)
        lines = []
        for i, c in enumerate(n.get('children') or []):
            if i and gap:
                lines += [[] for _ in range(gap)]
            lines += render(c, bw, st)
        return lines
    return [[(f'<{t}>', st)]]


def svg(lines, title):
    pad_x, top = 18, 30
    w = (WIDTH + 2) * CELL + pad_x * 2
    h = top + len(lines) * LH + 18
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{round(w)}" height="{round(h)}" viewBox="0 0 {w:.1f} {h:.1f}" '
         f'font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, \'D2Coding\', \'Noto Sans Mono CJK KR\', monospace" font-size="{FS}">',
         f'  <rect x="0.5" y="0.5" width="{w - 1:.1f}" height="{h - 1:.1f}" rx="10" fill="{BG}" stroke="#2c2e33"/>',
         f'  <rect x="8.5" y="12.5" width="{w - 17:.1f}" height="{h - 21:.1f}" rx="6" fill="none" stroke="#3a3d43" stroke-width="1.4"/>',
         f'  <rect x="{pad_x}" y="4" width="{(cells(title) + 2) * CELL:.1f}" height="16" fill="{BG}"/>',
         f'  <text x="{pad_x}" y="16.4" fill="{FG}" xml:space="preserve"> {escape(title)} </text>']
    for r, line in enumerate(lines):
        y = top + r * LH + 14.4
        x = 0
        for t, st in line:
            fill = st.get('color') or (DIM if st.get('dim') else FG)
            if st.get('dim') and st.get('color'):
                fill = DIM
            # 막대(█ ░)는 글꼴마다 모양이 달라서 칠한 사각형으로
            runs, buf = [], ''
            for c in t:
                kind = c if c in '█░' else 'x'
                if runs and runs[-1][0] == kind:
                    runs[-1][1] += c
                else:
                    runs.append([kind, c])
            for kind, s in runs:
                x0 = pad_x + 4 + x * CELL
                if kind == '█':
                    o.append(f'  <rect x="{x0:.1f}" y="{y - 10.5:.1f}" width="{len(s) * CELL:.1f}" height="11" fill="{fill}"/>')
                elif kind == '░':
                    o.append(f'  <rect x="{x0:.1f}" y="{y - 10.5:.1f}" width="{len(s) * CELL:.1f}" height="11" fill="{fill}" opacity="0.28"/>')
                elif s.strip():
                    attrs = f'x="{x0:.1f}" y="{y:.1f}" fill="{fill}"'
                    if st.get('bold'):
                        attrs += ' font-weight="700"'
                    if st.get('underline'):
                        attrs += ' text-decoration="underline"'
                    o.append(f'  <text {attrs} xml:space="preserve">{escape(s)}</text>')
                x += cells(s)
    o.append('</svg>')
    return '\n'.join(o) + '\n'


os.makedirs(OUT, exist_ok=True)
TITLES = {'ko': '사이드바', 'en': 'Sidebar'}
for key, tree in shots.items():
    lang, tab = key.split('/')
    lines = render(tree, WIDTH, {})
    while lines and not lines[-1]:
        lines.pop()
    name = f'sidebar-{tab}' + ('.en' if lang == 'en' else '') + '.svg'
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(svg(lines, TITLES[lang]))
    print(name, len(lines), 'rows')
