from pathlib import Path
from shutil import copyfile
from sys import argv

site = Path(argv[1])
site_url = 'https://toracle.github.io/books'

for prefix, language, label in (
    ('', 'en', 'Continue to the new address'),
    ('ko', 'ko', '새 주소로 이동'),
):
    book = site / prefix / 'thoughtful-programmer'
    legacy = site / prefix / 'thinking-developer'
    (legacy / 'patterns').mkdir(parents=True, exist_ok=True)
    pages = [book / 'index.html', *sorted((book / 'patterns').glob('*.html'))]
    for page in pages:
        if not page.is_file():
            raise FileNotFoundError(page)
        relative = page.relative_to(book)
        suffix = "" if relative == Path("index.html") else relative.as_posix()
        target = f'{site_url}/{book.relative_to(site).as_posix()}/{suffix}'
        (legacy / relative).write_text(f'''<!DOCTYPE html>
<html lang="{language}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{label}</title>
  <link rel="canonical" href="{target}">
  <script>
    location.replace(document.querySelector('link[rel="canonical"]').href + location.search + location.hash);
  </script>
  <noscript><meta http-equiv="refresh" content="0; url={target}"></noscript>
</head>
<body>
  <p><a href="{target}">{label}</a></p>
</body>
</html>
''', encoding='utf-8')

book = site / 'thoughtful-programmer'
legacy = site / 'thinking-developer'
(legacy / 'book.css').write_text('@import url("../thoughtful-programmer/book.css");\n', encoding='utf-8')
(legacy / 'pattern-map.js').write_text('void import("../thoughtful-programmer/pattern-map.js");\n', encoding='utf-8')
copyfile(book / 'map-contours.svg', legacy / 'map-contours.svg')
