"""사이드바 탭 그림(docs/sidebar-*.svg)을 다시 만든다 · Regenerate the sidebar tab images.

    python docs/tools/sidebar-shots/make.py

1. custom-sidebar 를 임시 폴더에 복사하고 shots.test.tsx 를 넣어 `claude plugin test` 로 탭마다 실제 화면을 그림
2. 테스트가 찍은 화면 데이터(ui.drawn())를 render.py 가 글자 칸 그대로 SVG 로 바꿔 docs/ 에 저장
"""
import json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
DOCS = os.path.join(REPO, 'docs')

work = tempfile.mkdtemp(prefix='sidebar-shots-')
try:
    plug = os.path.join(work, 'custom-sidebar')
    shutil.copytree(os.path.join(REPO, 'custom-sidebar'), plug)
    for f in os.listdir(os.path.join(plug, 'hooks')):
        if f.endswith('.test.tsx'):
            os.remove(os.path.join(plug, 'hooks', f))
    shutil.copy(os.path.join(HERE, 'shots.test.tsx'), os.path.join(plug, 'hooks'))
    out = subprocess.run(['claude', 'plugin', 'test', plug], capture_output=True, text=True, encoding='utf-8', errors='replace')
    log = out.stdout + out.stderr
    shots = {f'{m.group(1)}/{m.group(2)}': json.loads(m.group(3))
             for m in re.finditer(r'@@SHOT (\w+) ([\w-]+)@@(.*?)@@END@@', log, re.S)}
    if not shots:
        sys.exit('no shots in test output:\n' + log[-2000:])
    json.dump(shots, open(os.path.join(work, 'shots.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    tabs = os.path.join(work, 'tabs')
    subprocess.run([sys.executable, os.path.join(HERE, 'render.py'), work, tabs], check=True)
    # 변경 탭은 파일을 눌러 diff 가 보이는 화면을 씀
    names = {'usage': 'usage', 'rooms': 'rooms', 'git-diff': 'changes', 'activity': 'activity', 'files': 'files', 'settings': 'settings'}
    for src, dst in names.items():
        for suf in ('', '.en'):
            shutil.copy(os.path.join(tabs, f'sidebar-{src}{suf}.svg'), os.path.join(DOCS, f'sidebar-{dst}{suf}.svg'))
            print('docs/' + f'sidebar-{dst}{suf}.svg')
finally:
    shutil.rmtree(work, ignore_errors=True)
