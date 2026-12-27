"""Recreate the known source assets and the three portable packages once."""
import base64
import concurrent.futures
import html
import json
import pathlib
import re
import subprocess
import tempfile
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
ART = ROOT / 'web' / 'art'
UA = 'HistoriaAtlas/1.0 (education project; github.com/proftug4/Historia)'
COMMONS = 'https://commons.wikimedia.org/wiki/File:'
FONT = 'https://raw.githubusercontent.com/google/fonts/main/ofl/instrumentserif/'
LAND = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson'
IMAGES = {
    'cantino.webp': (COMMONS + 'Cantino_planisphere_1502.jpg', 1250),
    'saltcellar.webp': ('https://collectionapi.metmuseum.org/api/collection/v1/iiif/309900/670094/main-image', 950),
    'cottonopolis.webp': (COMMONS + 'CottonopolisCropped.jpg', 1100),
    'wylde.webp': (COMMONS + 'Manchester_from_Kersal_Moor_William_Wylde_(1857).jpg', 1050),
    'earthrise.webp': (COMMONS + 'AS08-14-2383.jpg', 1280),
    'aldrin.webp': (COMMONS + 'Aldrin_Apollo_11_original.jpg', 1000),
}


def retrieve(url):
    return subprocess.check_output(['curl', '-fLsS', '--retry', '3', '--max-time', '45', '-A', UA, url])


def image(pair, work):
    name, (url, width) = pair
    if url.startswith(COMMONS):
        page = retrieve(url).decode()
        match = re.search(r'class="fullImageLink"[^>]*>\s*<a href="([^"]+)', page)
        if not match:
            raise ValueError(f'No original image in {url}')
        url = urllib.parse.urljoin(url, html.unescape(match.group(1)))
        if urllib.parse.urlsplit(url).hostname != 'upload.wikimedia.org':
            raise ValueError(f'Unexpected Wikimedia media host: {url}')
    raw = work / (name + '.jpg')
    raw.write_bytes(retrieve(url))
    subprocess.run(['convert', str(raw), '-auto-orient', '-resize', f'{width}x>', '-strip', '-quality', '84', str(work / name)], check=True)
    print(name, (work / name).stat().st_size, flush=True)


def cartography(data):
    rings = []
    for feature in data['features']:
        geom = feature['geometry']
        polygons = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
        for polygon in polygons:
            rings.append([[round(x, 2), round(y, 2)] for x, y in polygon[0]])
    return json.dumps(rings, separators=(',', ':')) + '\n'


def main():
    with tempfile.TemporaryDirectory(prefix='historia-recuperacao-') as temp:
        work = pathlib.Path(temp)
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
            images = [pool.submit(image, pair, work) for pair in IMAGES.items()]
            font = pool.submit(retrieve, FONT + 'InstrumentSerif-Regular.ttf')
            license_text = pool.submit(retrieve, FONT + 'OFL.txt')
            land = pool.submit(retrieve, LAND)
            for result in images:
                result.result()
            (work / 'serif.ttf').write_bytes(font.result())
            (work / 'OFL-Instrument-Serif.txt').write_bytes(license_text.result())
            (work / 'land.json').write_text(cartography(json.loads(land.result())), encoding='utf-8')

        subprocess.run(['convert', str(work / 'cantino.webp.jpg'), '-resize', '1536x>', '-strip', '-quality', '77', str(work / 'hero.webp')], check=True)
        subprocess.run(['convert', str(work / 'cantino.webp.jpg'), '-resize', '1200x630^', '-gravity', 'center', '-extent', '1200x630',
                        '-fill', 'rgba(21,22,17,0.64)', '-colorize', '100%', '-gravity', 'northwest', '-font', str(work / 'serif.ttf'),
                        '-fill', '#f2ebdd', '-pointsize', '146', '-annotate', '+75+145', 'Historia',
                        '-fill', '#dec189', '-pointsize', '66', '-annotate', '+80+325', 'Explore the past',
                        '-pointsize', '28', '-annotate', '+83+475', 'EXPLORATORIUM', '-strip', '-quality', '86', str(work / 'social.jpg')], check=True)

        for source in sorted((ROOT / 'recovery' / 'data').glob('*.json')):
            story = json.loads(source.read_text(encoding='utf-8'))
            names = dict.fromkeys(item['file'] for item in story['resources'] if 'file' in item)
            files = [{'name': name, 'base64': base64.b64encode((work / name).read_bytes()).decode('ascii')} for name in names]
            target = ROOT / 'content' / story['id']
            target.mkdir(parents=True, exist_ok=True)
            (target / 'package.json').write_text(json.dumps({'narrative': story, 'files': files}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

        ART.mkdir(parents=True, exist_ok=True)
        for name in ['serif.ttf', 'OFL-Instrument-Serif.txt', 'land.json', 'hero.webp', 'social.jpg']:
            (ART / name).write_bytes((work / name).read_bytes())


if __name__ == '__main__':
    main()
