"""Check static output with or without a server. Run after building."""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from bs4 import BeautifulSoup

root = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'04'
release = (root/'robots.txt').exists()
urls = [node.text for node in ET.parse(root/'sitemap.xml').iterfind('.//{*}loc')]
base = urls[0]
assert len(urls)==len(set(urls))>=60 and base.endswith('/')
paths = {'/'+str(file.parent.relative_to(root)).strip('.')+('/' if file.parent!=root else ''): file
         for file in root.rglob('index.html')}
assert {base.rstrip('/')+p for p in paths} == set(urls)
titles, descriptions, ids, links, refs = set(), set(), {}, [], set()
case_ids, case_links = set(), set()
for path,file in paths.items():
    dom=BeautifulSoup(file.read_text(),'html.parser')
    assert len(dom.select('h1'))==len(dom.select('title'))==len(dom.select('link[rel=canonical]'))==1,path
    if dom.select_one('#message form'):
        assert dom.select_one('#hint a[href$="privacy-policy/"][target="_blank"]'),path
    if dom.select_one('#map'):
        assert dom.select_one('.open-map[href^="https://yandex.ru/maps/"]')
        assert bool(dom.select_one('#map-frame')) == (not release)
    # Booking stays on the site, even from a nested guide or the FAQ.
    calendar='https://n1299875.yclients.com/'
    local_booking=path in ('/','/o-notariuse/') or path.startswith('/kontakty/')
    target='#online' if local_booking else '/kontakty/#online'
    for selector in ('.masthead .button.primary','#nav a[data-area="booking"]','.footer-actions .primary'):
        entry=dom.select_one(selector)
        assert entry and not entry.has_attr('target') and urljoin(path,entry['href'])==urljoin(path,target),(path,selector)
    if dom.select_one('.guide-visit'):
        assert urljoin(path,dom.select_one('.guide-visit .primary')['href'])==target,path
    widgets=dom.select('iframe#ms_booking_iframe')
    assert len(widgets)==int(local_booking),path
    if local_booking:
        frame=widgets[0]
        assert frame.find_parent(id='online') and frame['src']==calendar and frame['title'] and frame['loading']=='lazy',path
        assert dom.select_one('#online a[target="_blank"]')['href']==calendar,path
        assert dom.select_one('#online a[href="tel:+74951500044"]'),path
    assert not dom.select('a[href*="yclients."]:not(.booking-tools a)'),path
    canonical=base.rstrip('/')+path
    assert dom.select_one('link[rel=canonical]')['href']==canonical,path
    assert dom.select_one('meta[name=robots]')['content']==('index,follow' if release else 'noindex,follow')
    graph=json.loads(dom.select_one('script[type="application/ld+json"]').string)['@graph']
    assert graph[1]['url']==canonical and (path=='/' or graph[2]['itemListElement'][-1]['item']==canonical)
    for seen,value in [(titles,dom.title.text),(descriptions,dom.select_one('meta[name=description]')['content'])]:
        assert value.strip() and value not in seen,(value,path)
        seen.add(value)
    items=[t['id'] for t in dom.select('[id]')]
    ids[path]=set(items)
    assert len(items)==len(ids[path]),path
    if path=='/notarialnoe-deystvie/tarify/':
        assert len(dom.select('.rate-group'))==14
        assert len(dom.select('.rate-group tbody tr'))==124
        for row in dom.select('.rate-group tbody tr'):
            assert [v['data-edition'] for v in row.select('[data-edition]')]==['2026','2027']
        assert all('rate-'+k in ids[path] for k in [*(str(i) for i in range(1,88)),*('d'+str(i) for i in range(1,24))])
    assert not dom.select('a[href^="https://77-notarius.ru/"]'),path
    for t in dom.select('[aria-controls], [aria-labelledby], label[for]'):
        for att in ['aria-controls','aria-labelledby','for']:
            for target in t.get(att,'').split():
                assert target in ids[path],(path,att,target)
    for t in dom.select('a[href], use[href], image[href], img[src], script[src],link[rel=icon],link[rel=stylesheet],link[rel=preload]'):
        href=t.get('href') or t.get('src')
        assert href and not href.startswith('@'),(path,t)
        if t.get('target')=='_blank':assert 'noopener' in t.get('rel',[]),href
        if urlsplit(href).scheme: continue
        dest=urlsplit(urljoin(path,href))
        if dest.path.endswith('/index.html'):
            dest=dest._replace(path=dest.path.removesuffix('index.html'))
        links.append((path,dest.path,dest.fragment))
        if path=='/uslugi-notariusa/' and dest.fragment.startswith('case-'):
            case_links.add((dest.path,dest.fragment))
    case_ids.update((path,i) for i in items if i.startswith('case-'))
    refs.update(a['href'] for a in dom.select('.guide-sources a[href^="https://"]'))
assert len(case_ids)==48 and case_ids==case_links
for path,dest,frag in links:
    if dest in paths:
        assert not frag or frag in ids[dest], (path,dest,frag)
    else:
        assert (root/dest.lstrip('/')).is_file(),(path,dest)
seen={'/'}
while True:
    reach=seen|{dest for p,dest,f in links if p in seen and dest in paths}
    if seen==reach:break
    seen=reach
assert seen==set(paths), set(paths)-seen
inventory=json.loads((Path(__file__).resolve().parents[1]/'content/site-paths.json').read_text())
assert len(inventory)==60
assert all('/'+slug in paths for slug in inventory)
for img in re.findall(r'url\(([^)]+)\)',(root/'main.css').read_text()):
    if 'data:' not in img and not img.startswith('#'):assert (root/img.strip('"\'')).is_file(),img
print(f'{len(paths)} pages, {len(links)} local references, {len(case_ids)} cases, {len(refs)} unique legal links, release={release}')
if not release:
    import csv
    docs = root.parent/'docs/04'
    with (docs/'migration.csv').open(encoding='utf-8-sig') as file:
        redirects=list(csv.reader(file,delimiter=';'))[1:]
        assert len({old for old,_,_ in redirects})==len(redirects)
        for old,target,action in redirects:
            if action=='Сохранить в CMS': continue
            url=urlsplit(target)
            assert url.path in ids and (not url.fragment or url.fragment in ids[url.path]),old
    print(f'{len(redirects)} migration entries')
