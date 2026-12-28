#!/usr/bin/env python3
"""Сборка сайта Design Dogs 2027 в папку site/.

Запуск: python3 build.py https://адрес-сайта
Адрес нужен для картинок в превью ссылок (Телеграм, ВКонтакте требуют полный путь).
Исходники: src/ (страницы), assets/ (картинки и шрифты).
"""
import html, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC, ASSETS, OUT = ROOT / 'src', ROOT / 'assets', ROOT / 'site'
CLAUDE = 'https://claude.ai/artifact/'
QUIZ = CLAUDE + 'H1P8CmpiYkYJXGkW8nAQhM'


def swap(text, old, new, count=1):
    """Замена, которая падает, если исходник изменился."""
    assert text.count(old) == count, f'ожидал {count}, нашёл {text.count(old)}: {old[:80]}'
    return text.replace(old, new)


def common(text, base, path, up, title, desc, image):
    text = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', text)
    text, n = re.subn(r'<link href="https://fonts\.googleapis[^>]*>',
                      f'<link rel="stylesheet" href="{up}fonts/fonts.css">', text)
    assert n == 1
    text = re.sub(r'<link rel="artifact-thumbnail"[^>]*>\s*', '', text)
    e = html.escape
    meta = f'''<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{base}{path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Design Dogs 2027">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{base}{path}">
<meta property="og:image" content="{base}{image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="{up}icon.png">'''
    text, n = re.subn(r'<meta name="claude:search"[^>]*>', lambda _: meta, text)
    assert n == 1
    return text


SAVE = '''DL={save({filename,data}){const a=document.createElement('a'),h=URL.createObjectURL(data);a.href=h;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(h),60000)}}'''
CLAUDE_DL = "if(window.claude&&claude.use)claude.use('downloads').then(d=>{if(d){DL=d;render()}}).catch(()=>{});\n"


def main(base):
    base = base.rstrip('/')
    assert re.fullmatch(r'https?://[^\s"<>]+', base), 'нужен полный адрес: https://…'
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ASSETS, OUT)

    q = (SRC / 'quiz.html').read_text()
    q = common(q, base, '/', '', 'Какая ты собака-дизайнер?',
               'Восемь вопросов о правках, дедлайнах и кофе. Узнай своего тотема на 2027 год и забери его карточку.',
               '/og/quiz.jpg')
    q = swap(q, f"const URL_PAGE='{QUIZ}';", "const URL_PAGE=new URL('./',location.href.split('#')[0]).href;")
    q = swap(q, "SH[w]?'https://claude.ai/artifact/'+SH[w]+(S.lang=='en'?'#en':''):URL_PAGE",
             "URL_PAGE+w+(S.lang=='en'?'#en':'')")
    q, n = re.subn(r"/\* страницы-открытки[^\n]*\nconst SH=[^\n]*\n", '', q)
    assert n == 1
    q = swap(q, 'DL=null;', SAVE + ';')
    q = swap(q, CLAUDE_DL, '')
    q = swap(q, ' window.claude?.hot?.snapshot?.(()=>S);\n', '')
    q = swap(q, 'window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});',
             "addEventListener('hashchange',()=>{if(hashLang())render()});\nboot({});")
    # язык из адреса (#ru / #en): колода и открытки передают его в викторину
    q = swap(q, 'function boot(d){',
             "const hashLang=()=>{const h=location.hash.slice(1);if(h=='ru'||h=='en'){S.lang=h;return true}};\nfunction boot(d){")
    q = swap(q, " if(!['ru','en'].includes(S.lang))S.lang='ru';", " hashLang();\n if(!['ru','en'].includes(S.lang))S.lang='ru';")
    (OUT / 'index.html').write_text(q)

    d = (SRC / 'cards.html').read_text()
    d = common(d, base, '/cards/', '../', 'Design Dogs 2027: вся колода',
               'Десять собак-дизайнеров на 2027 год: от промпт-колли до токен-овчарки. Карточки можно скачать.',
               '/og/cards.jpg')
    d = swap(d, f"q.href='{QUIZ}#'+S.lang", "q.href='../#'+S.lang")
    d = swap(d, f'href="{QUIZ}" target="_blank" rel="noopener"', 'href="../"')
    d = swap(d, 'src="img/', 'src="../img/')
    d = swap(d, 'img.src=`dl/', 'img.src=`../dl/')
    d = swap(d, 'let DL=null;', 'const ' + SAVE + ';')
    d = swap(d, CLAUDE_DL, '')
    (OUT / 'cards').mkdir()
    (OUT / 'cards/index.html').write_text(d)

    dogs = sorted(p.stem for p in (SRC / 'totems').glob('*.html'))
    assert len(dogs) == 10
    # /<собака>/ — короткий адрес; /t/<собака>/ — прежний, по нему уже разосланы ссылки
    for dog, folder, up in [(d, f, u) for d in dogs for f, u in ((d, '../'), (f't/{d}', '../../'))]:
        assert folder.startswith('t/') or not (ASSETS / folder).exists() and folder not in ('t', 'cards'), folder
        t = (SRC / f'totems/{dog}.html').read_text()
        title = re.search('<title>(.*?)</title>', t).group(1)
        verdict = re.search('<p id="v">(.*?)</p>', t).group(1)
        t = common(t, base, f'/{dog}/', up, html.unescape(title), html.unescape(verdict), f'/og/{dog}.jpg')
        t = swap(t, f'.href="{QUIZ}"+(L==\'en\'?\'#en\':\'\')', f".href='{up}#'+L")
        t = swap(t, f'href="{QUIZ}"', f'href="{up}"')
        # картинки открыток совпадают с карточками колоды по содержанию
        t = swap(t, 'src="card_ru.webp"', f'src="{up}dl/{dog}_corner_ny_ru.webp"')
        t = swap(t, "c.src='card_'+L+'.webp'", f"c.src='{up}dl/{dog}_corner_ny_'+L+'.webp'")
        (OUT / folder).mkdir(parents=True)
        (OUT / folder / 'index.html').write_text(t)

    for p in OUT.rglob('*.html'):
        low = p.read_text().lower()
        for bad in ('claude', 'googleapis', 'gstatic'):
            assert bad not in low, f'{p}: осталось «{bad}»'
    print('Готово:', len(list(OUT.rglob('*.html'))), 'страниц, адрес', base)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
