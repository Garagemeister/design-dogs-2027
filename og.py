"""Превью ссылок assets/og/*.jpg из готовых карточек assets/dl/. Запуск: python3 og.py [папка]. Нужен Pillow."""
import re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

P = Path(__file__).parent.resolve()
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else P / 'assets/og'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
HEAD = f'''<!DOCTYPE html><meta charset=utf-8><link rel=stylesheet href="file://{P}/assets/fonts/fonts.css">
<style>*{{box-sizing:border-box}}body{{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;color:#fbf3e6}}img{{position:absolute}}'''


def src(dog):
    return f'file://{P}/assets/dl/{dog}_corner_ny_ru.webp'


def group(h, sub, dogs):
    im = ''.join(f'<img src="{src(d)}" style="left:{x}px;top:{y}px;transform:rotate({r}deg)">'
                 for d, x, y, r in zip(dogs, (610, 890, 750), (130, 130, 105), (-9, 9, 0)))
    return HEAD + f'''body{{background:radial-gradient(700px 300px at 10% -5%,#4b3a7a,transparent 70%),radial-gradient(600px 300px at 95% 10%,#6b3460,transparent 70%),radial-gradient(800px 340px at 50% 110%,#2f4a72,transparent 70%),#231c38}}
img{{width:250px;border-radius:14px;box-shadow:0 20px 44px #0009}}div{{position:absolute;left:64px;top:0;height:630px;width:520px;display:flex;flex-direction:column;justify-content:center}}
b{{font:800 22px Unbounded;color:#ff8fa3}}h1{{font:800 56px/1.08 Unbounded;margin:18px 0}}p{{font:500 27px/1.4 "M PLUS Rounded 1c";margin:0;color:#c4b8da}}</style>
<div><b>Design Dogs ’27</b><h1>{h}</h1><p>{sub}</p></div>{im}'''


def totem(dog):
    t = (P / f'src/totems/{dog}.html').read_text()
    name, role = (re.search(f'id="{i}">(.*?)<', t).group(1) for i in 'nr')
    return HEAD + f'''body{{background:radial-gradient(60vw 40vw at 10% -5%,#4b3a7a 0,transparent 70%),radial-gradient(50vw 40vw at 95% 10%,#6b3460 0,transparent 70%),radial-gradient(70vw 50vw at 50% 110%,#2f4a72 0,transparent 70%),#231c38}}
img{{left:70px;top:35px;width:400px;transform:rotate(-4deg);border-radius:18px;box-shadow:0 22px 50px #0009}}div{{position:absolute;left:527px;top:0;height:630px;width:605px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}}
b{{font:700 26.5px/40px "M PLUS Rounded 1c";color:#ff8fa3}}h1{{font:800 64px/1.05 Unbounded;letter-spacing:-.015em;margin:12px 0}}p{{font:700 28px/43px "M PLUS Rounded 1c";margin:0;color:#c4b8da}}
i{{font:800 26px/69px Unbounded;margin-top:45px;padding:0 32px;border-radius:99px;background:#ff8fa3;color:#2a1630}}</style>
<img src="{src(dog)}"><div><b>Мой тотем на 2027 год</b><h1>{name}</h1><p>{role}</p><i>А какая собака ты? →</i></div>'''


PAGES = {'quiz': group('Какая ты собака-<br>дизайнер?', 'Восемь вопросов, около минуты', ('collie', 'pug', 'afghan')),
         'cards': group('Найди своего тотема', 'Десять собак-дизайнеров на 2027 год', ('basset', 'shepherd', 'poodle'))}
PAGES |= {p.stem: totem(p.stem) for p in (P / 'src/totems').glob('*.html')}


def shot(k):
    page, png = TMP / f'{k}.html', TMP / f'{k}.png'
    page.write_text(PAGES[k])
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', f'--user-data-dir={TMP}/ch_{k}', '--allow-file-access-from-files',
                    '--hide-scrollbars', '--window-size=1200,630', '--virtual-time-budget=4000', f'--screenshot={png}', page.as_uri()],
                   capture_output=True, timeout=50, check=True)
    im = Image.open(png).convert('RGB')
    assert im.size == (1200, 630), (k, im.size)
    im.save(OUT / f'{k}.jpg', quality=88, optimize=True, progressive=True)


with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
    TMP = Path(d)
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(shot, PAGES))
print('Превью:', len(PAGES))
