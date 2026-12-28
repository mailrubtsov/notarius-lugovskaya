"""Generate the static preview, its migration inventory and optional production export."""
import argparse
import csv
import json
import re
import shutil
import hashlib
from collections import defaultdict
from copy import deepcopy
from html import escape as e
from pathlib import Path
from urllib.parse import quote
import rates as pricebook
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / '04'
DOC = ROOT / 'docs/04'
CONTENT = ROOT / 'content'

LEGACY = 'https://xn----7sbbf7a2ahrkgo6c.xn--p1ai'
GUIDES = 'uslugi-notariusa/'
FEES = 'notarialnoe-deystvie/tarify/'
FAQ = 'voprosy-i-otvety-notariusa/'
PERSON = GUIDES+'grazhdanam/'
BUSINESS = GUIDES+'biznesu/'
ROUTES = {'notary':'o-notariuse/', 'actions':GUIDES, 'fees':FEES, 'privacy':'privacy-policy/',
          'faq':FAQ, 'contacts':'kontakty/', 'reading':'poleznoe/', 'resources':'reestry/', 'feedback':'otzyvy/'}
PARENTS = {
    'prepare':'faq', 'reception':'faq', 'walk':'contacts', 'drive':'contacts',
    'visit':'contacts', 'map':'contacts', 'message':'contacts', 'booking':'contacts',
    'registers':'resources', 'official':'resources', 'rates':'fees', 'benefits':'fees',
    'fees-index':'fees', 'bulletin':'reading', 'stories':'reading'
}

GROUPS = {
 'powers':('Доверенности','pen','scroll'),
 'inheritance':('Наследство','book','legacy'),
 'wills':('Завещания и фонды','paper','legacy'),
 'family':('Семья и согласия','family','family'),
 'property':('Недвижимость','home','house'),
 'gifts':('Дарение','gift','house'),
 'company':('Дела ООО и ИП','case','seal'),
 'contracts':('Договоры','paper','scroll'),
 'deposit':('Депозит и залог','bank','justice'),
 'documents':('Копии, переводы и отправка','copy','seal'),
 'evidence':('Доказательства и взыскание','search','justice'),
 'visit':('Приём вне конторы','pin','house')
}
BOOK = 'https://w1299875.yclients.com/'
def parse(html):
    return BeautifulSoup(html, 'html.parser')
def read(name):
    return json.loads((CONTENT/(name+'.json')).read_text())
def icon(name):
    return f'<svg class="icon" aria-hidden="true"><use href="#i-{name}"/></svg>'
def ext(href, title, css='text-link'):
    assert href.startswith('https://'), href
    return f'<a class="{css}" target="_blank" rel="noopener noreferrer" href="{e(href)}">{e(title)}</a>'
def link(path, text, css=''):
    return f'<a class="{css}" href="@{e(path)}">{e(text)}</a>'
def add_fragment(tag, html):
    for el in list(parse(html).contents):
        tag.append(el)
def item_id(title):
    return 'case-' + hashlib.sha256(title.encode()).hexdigest()[:10]


def read_table(file,header=False):
    with (CONTENT/(file+'.psv')).open(encoding='utf-8') as stream:
        return list((csv.DictReader if header else csv.reader)(stream,delimiter='|'))

home = parse((ROOT/'templates/home.html').read_text())
guides=read_table('services',True)
sources=read('sources')
owners={g['slug']:g for g in guides}
by_group=defaultdict(list)
groups={key:values[0] for key,values in GROUPS.items()}
rows={}
for g in guides:
    key=g['group']
    slug=g['slug']
    g.update(key=key,path=GUIDES+slug+'/',art=GROUPS[key][2],description=g['intro'],
        sources=sources[slug],sections=[dict(heading=g['heading'],text=g['text'])],
        items=[dict(title=g['question'],text=g['answer'])],documents=g['documents'].split(';'))
    by_group[key].append(g)
    rows[g['question']]=dict(guide=g,group=key,words=g['terms'],audience=g['audience'])
assert len(rows)==len(owners)==len(guides) and set(owners)==set(sources)
for g in guides:
    peers=by_group[g['key']]+guides
    # Prefer the same subject, then documents or services relevant to the same audience.
    relevant=[a for a in peers if a!=g and (a['audience'] in ('all',g['audience']) or g['audience']=='all')]
    candidates=[a for a in relevant if a['key']==g['key'] or
                set(g['terms'].split()) & set(a['terms'].split())]
    g['related']=list(dict.fromkeys(a['slug'] for a in candidates+by_group['documents']+relevant if a!=g))[:3]

def dest(name):
    return rows[name]['guide']['path']+'#'+item_id(name)

def price_link(g):
    key=g['rate']
    return FEES+('#fees-' if key.isalpha() else '#rate-')+key

def bullet(text,url):
    return '<li>'+link(url,text,'text-link')+'</li>'

def photo_route():
    photos=[(1,'Найдите синюю табличку «40 лет Октября, 15/1».'),
        (2,'Пройдите вдоль витрин в сторону магазина «Дикси».'),
        (4,'У лестницы за стеклом ищите вывеску «Нотариус».'),
        (6,'Пройдите вдоль стеклянного фасада по стрелке.'),
        (5,'Внутри следуйте указателям до приёмной на втором этаже.')]
    for num,caption in photos:
        add_fragment(home.select_one('.way-images'),f'<figure><img width="597" height="1000" loading="lazy" src="map{num}.jpg" alt="{caption}"><figcaption>{caption}</figcaption></figure>')
    for path,title,*_ in routes:
        add_fragment(home.select_one('.route-links'),link('kontakty/'+path+'/',title))

def menu():
    for who,root in [('person',PERSON),('business',BUSINESS)]:
        column=home.select_one(f'#action-list [data-audience="{who}"]')
        column.a['href']='@'+root
        foot=home.select_one('#footer-'+who)
        foot.a['href']='@'+root
        for key,title in groups.items():
            if any(g['audience'] in (who,'all') for g in by_group[key]):
                href=root+'#category-'+key
                add_fragment(column,link(href,title))
                foot.select_one('.footer-all').insert_before(parse(link(href,title)).a)
    home.select_one('.all-actions')['href']='@'+GUIDES
    for a in home.select('#nav > a, #nav .dropdown > a, #footer-sections a'):
        key=a['href'][1:]
        if key in ROUTES:
            a['data-area']=key
            a['href']='@'+ROUTES[key]
    foot=home.select_one('#footer-sections')
    foot.select_one('[href="#visit"]')['href']='@'+GUIDES+'vyezd-notariusa/'
    foot.select_one('[href="#stories"]')['href']='@poleznoe/'
    add_fragment(foot,link('tarify-i-lgoty/','Кому положены льготы')+link('otzyvy/','Обратная связь'))
    add_fragment(home.select_one('#contact-list'),link('otzyvy/','Обратная связь'))
    add_fragment(home.select_one('.after-list'), link(GUIDES, 'Каталог памяток', 'text-link'))

def catalogue():
    cases=['notarialnoe-udostoverenie-doverennosti','notarius-po-nasledstvennym-delam','notarialnye-sdelki-s-nedvizhimostyu','notarialnaya-doverennost-na-vyvoz-rebenka-za-graniczu']
    for i,slug in enumerate(cases):
        g=owners[slug]
        labels=''.join(f'<label><input type="checkbox" autocomplete="off"><span>{e(t)}</span></label>' for t in g['documents'])
        add_fragment(home.select_one('#prepare .questions'), f'''<details class="documents" id="documents-{i}"><summary>{e(g['title'])}</summary>
          <p>{e(g['intro'])}</p><div class="checklist"><div class="check-head"><strong>К встрече</strong><output hidden aria-label="Готово"></output></div>{labels}
          <div class="sheet-actions">{link(g['path'],'Открыть памятку')}<button type="button" class="print" hidden>{icon('print')}Печать</button></div></div></details>''')
    for start in [0,6]:
        blocks=''
        for key in list(groups)[start:start+6]:
            items=''
            for g in by_group[key]:
                who=g['audience']
                attrs='' if who=='all' else f' data-for="{who}"'
                if g['slug'] in cases:
                    attrs+=f' data-guide="{cases.index(g["slug"])}"'
                items+=f'<li{attrs} data-terms="{e(g["terms"])}">{link(g["path"],g["title"])}</li>'
            blocks+=f'<details id="category-{key}"><summary>{icon(GROUPS[key][1])}{groups[key]}</summary><ul>{items}</ul></details>'
        add_fragment(home.select_one('#catalog'),'<div class="category-set">'+blocks+'</div>')
    for name,num,graphic in [('Доверенности',21,'pen'),('Свидетельства о наследстве',45,'book'),('Сделки с жильём',1,'home'),('Брачный договор',4,'family'),('Завещания',25,'paper'),('Выезд', 'v1','pin')]:
        add_fragment(home.select_one('#fees-index'),f'<a href="@{FEES}#rate-{num}">{icon(graphic)}{name}</a>')
    add_fragment(home.select_one('#benefits'),link('tarify-i-lgoty/','Какие документы подтвердят льготу'))
    add_fragment(home.select_one('.faq-intro'),link(FAQ,'Все ответы конторы','text-link'))
    for a in read('articles'):
        home.select_one('.stories .archive').insert_before(parse(f'''<a href="@poleznoe/{a['slug']}/"><span class="scene" aria-hidden="true"></span>
          <span class="section-label">{a['caption']}</span><h3>{a['title']}</h3></a>''').a)

def section(key, main_title=False):
    block=deepcopy(home.find(id=key))
    if main_title: block.h2.name='h1'
    if key=='reading': block.select_one('.archive').decompose()
    if key=='notary':
        block.select_one('.palace').replace_with(parse('<div><img class="original-photo" src="olga.jpg" width="960" height="1280" alt="Нотариус Ольга Сергеевна Луговская в приёмной"></div>').div)
    if key=='faq':
        block.select_one('.faq-intro > a').decompose()
        for question,answer,slug in read_table('faq'):
            more=link(owners[slug]['path'],'Подробнее')
            add_fragment(block.select_one('#reception'),f'<details><summary>{e(question)}</summary><p>{e(answer)} {more}</p></details>')
    if key=='message':
        names=json.dumps({s:g['title'] for s,g in owners.items()},ensure_ascii=False)
        add_fragment(block, f'<script type="application/json" id="topic-names">{names}</script>')
    return str(block)

def directory(audience):
    root, title = {'all':(GUIDES,'Нотариальные действия'),'person':(PERSON,'Физическим лицам'),
                   'business':(BUSINESS,'Организациям и ИП')}[audience]
    nav = ''.join(f'<a href="@{path}"'+(' aria-current="page"' if path==root else '')+f'>{caption}</a>'
                  for path,caption in [(GUIDES,'Все действия'),(PERSON,'Физическим лицам'),(BUSINESS,'Организациям и ИП')])
    listing=[]
    for key, category in groups.items():
        topics=defaultdict(list)
        for name,row in rows.items():
            if row['group']==key and (audience=='all' or row['audience'] in ('all',audience)):
                topics[row['guide']['slug']].append(name)
        if not topics:
            continue
        cards=[]
        for slug,names in topics.items():
            g=owners[slug]
            caption = g['title']
            words = e(category)
            cases=''.join(f'<li data-terms="{e(n+" "+rows[n]["words"])}">{link(dest(n),n)}</li>' for n in names)
            cards.append(f'''<div class="guide-entry" data-keywords="{words}">
              <h3>{link(g['path'],caption)}</h3>
              <details><summary>Вопросы <span>{len(names)}</span></summary><ul>{cases}</ul></details>
            </div>''')
        listing.append(f'''<section class="guide-group" id="category-{key}">
            <h2>{e(category)}</h2><div>{"".join(cards)}</div></section>''')
    return f'''<div class="wrap library">
      <div class="library-tools">
        <div class="library-nav" role="navigation" aria-label="Для кого нужны документы">{nav}</div>
        <search hidden>{icon('search')}<input id="guide-search" type="search" aria-label="Поиск по памяткам" placeholder="Найти действие" autocomplete="off">
          <button type="button" class="clear" id="guide-clear" aria-label="Сбросить поиск" hidden>×</button></search>
      </div>
      <p class="status" id="guide-count" role="status"></p>
      {''.join(listing)}
      <div class="after-list">{ext('https://www.consultant.ru/document/cons_doc_LAW_1581/6514c5ab466eb9f175cec2dad46309ac70c759eb/','Перечень действий по статье 35 Основ')}{link('kontakty/#message','Уточнить в конторе','text-link')}</div>
    </div>'''

def lead(title, intro, art, eyebrow, actions=''):
    return f'''<div class="guide-head"><div class="wrap">
      <div class="guide-caption"><p class="eyebrow">{e(eyebrow)}</p>
      <h1>{e(title)}</h1><p class="lead">{e(intro)}</p>{actions}</div>
      <div class="engraving {art}" aria-hidden="true"></div>
    </div></div>'''

def guide_page(g):
    entry = g['items']
    related = [owners[key] for key in g['related']]
    assert g not in related and len(set(g['related'])) == len(related) == 3
    sources = ''.join('<li>'+ext(s['url'],s['title'])+'</li>' for s in g['sources'])
    docs = ''.join(f'<label><input type="checkbox" autocomplete="off"><span>{e(t)}</span></label>' for t in g['documents'])
    contents, paragraphs = [], []
    def add_part(anchor,caption,html,style=''):
        contents.append(f'<a href="#{anchor}">{e(caption)}</a>')
        paragraphs.append(f'<section class="part {style}" id="{anchor}"><h2>{e(caption)}</h2>{html}</section>')
    for i,section in enumerate(g['sections']):
        text = ''.join(f'<p>{e(p)}</p>' for p in section['text'].split('\n') if p.strip())
        add_part('section-'+str(i+1), section['heading'],text)

    for case in entry:
        add_part('cases','Вопрос к нотариусу',f'''<div class="questions"><details id="{item_id(case['title'])}"><summary>{e(case['title'])}</summary><p>{e(case['text'])}</p></details></div>''','cases')
    add_part('documents','Что подготовить', f'''<p>Отметьте, что уже есть на руках. При записи назовите свою ситуацию, чтобы сверить список с сотрудником конторы.</p>
      <div class="checklist guide-check"><div class="check-head"><strong>К приёму</strong><output aria-label="Отмечено пунктов"></output></div>{docs}
      <div class="sheet-actions" hidden><button type="button" class="clear-list">Снять отметки</button><button type="button" class="print">{icon('print')}Распечатать список</button></div></div>
      <p class="print-contact">Нотариус О. С. Луговская · Москва, Щербинка, ул. 40 лет Октября, 15/1 · +7 (495) 150-00-44</p>''')
    if g['rate']:
        add_part('price','Тарифы и льготы',f'''<p>В таблице выберите год визита и проверьте условия под названием действия. Для точного расчёта сообщите в контору о возможных льготах.</p>
        <div class="guide-rates">{link(price_link(g),"Таблица тарифов","text-link")}{link('tarify-i-lgoty/#benefits','Проверить льготы','text-link')}</div>''')
    add_part('law','Правовые основания',f'<ul class="guide-sources">{sources}</ul>')
    actions=f'''<div class="buttons"><a class="button primary" href="#documents">{icon('paper')}Что подготовить</a>
      <a class="button outline" href="@kontakty/?tema={g['slug']}#message">{icon('mail')}Задать вопрос</a></div>'''
    header=lead(g['title'],g['intro'],g['art'],groups[g['key']],actions)
    return header+f'''<div class="wrap article-grid">
      <aside class="article-menu"><p class="eyebrow">На странице</p>
        <div role="navigation" aria-label="Содержание памятки">{''.join(contents)}</div>
        <a class="text-link" href="@{GUIDES}">Все действия</a></aside>
      <article aria-label="{e(g['title'])}">{''.join(paragraphs)}</article>
    </div>
    <div class="tint"><div class="wrap related">
      <h2>По теме</h2><div>{''.join(link(t['path'],t['title']) for t in related)}</div>
    </div></div>
    <section class="appointment guide-visit"><div class="wrap">
      <div><p class="eyebrow">Приём в Москве</p><h2>Запись <em>к нотариусу</em></h2>
      <p>Щербинка, ул. 40 лет Октября, 15/1 · 2-й этаж</p></div>
      <div><a class="button primary" href="{BOOK}" target="_blank" rel="noopener noreferrer">{icon('calendar')}Записаться онлайн</a>
      <a href="tel:+74951500044">+7 (495) 150-00-44</a></div></div></section>'''

routes=read_table('routes')
fees=read_table('fees')
menu()
catalogue()
photo_route()

def details_page(title,intro,art,kicker,sections,extra=''):
    blocks=''.join(f'<section class="part"><h2>{e(label)}</h2><p>{e(text)}</p></section>' for label,text in sections)
    return lead(title,intro,art,kicker)+'<article class="wrap detail-body">'+blocks+extra+'</article>'

def fee_pages():
    topics=''.join(bullet(name,FEES+slug+'/') for slug,name,*_ in fees)
    def references():
        return '<section id="rates" class="part"><h2>Проверить источники</h2>'+pricebook.resources(ext)+'</section>'
    title='Тарифы и льготы'
    desc='Сколько стоит визит к нотариусу в Щербинке. Выбор года, поиск по документам и расчёт федеральной и московской частей тарифа.'
    buttons='<div class="buttons"><a href="#fees-index" class="button primary">Поиск по тарифам</a>'+link('tarify-i-lgoty/','Узнать о льготах','button outline')+'</div>'
    yield FEES,title,desc,'fees',lead(title,'Выберите год обращения и введите название документа. В условиях расчёта указано, когда меняется ставка и какие ограничения действуют.','justice','Стоимость приёма в Москве',buttons)+pricebook.tariff_table(icon)+f'''
      <div class="tint"><div class="wrap detail-body">
      <section id="calculation" class="part"><h2>Как рассчитать федеральную часть</h2>{pricebook.disclosures(pricebook.SCALES)}</section>
      <section class="part" id="benefits"><h2>Как учесть льготы</h2><p>Проверьте основания отдельно по каждому участнику и виду документа. При записи назовите подтверждения, которые сможете предъявить.</p>
      <div class="after-list">{link('tarify-i-lgoty/','Список льгот','text-link')}{link('kontakty/?tema=lgoty#message','Задать вопрос','text-link')}</div></section>
      <section class="part"><h2>Тарифы по видам документов</h2><ul class="guide-sources">{topics}</ul></section>{references()}</div></div>'''
    title='Льготы при обращении к нотариусу'
    desc='Как подтвердить право на уменьшение тарифа. Льготы для наследников, детей, людей с инвалидностью и при дарении жилья между родственниками.'
    yield 'tarify-i-lgoty/',title,desc,'fees',lead(title,desc,'family','Расходы на оформление')+f'''
      <div class="wrap detail-body"><section class="part" id="benefits"><h2>Кто может получить льготу</h2>{pricebook.disclosures(pricebook.BENEFITS)}
      <div class="after-list">{link(FEES,'К суммам тарифов','text-link')}{link('kontakty/?tema=lgoty#message','Спросить о документах','text-link')}</div></section>
      <section class="part"><h2>Как подтвердить основание</h2><p>Для семейной льготы соберите цепочку документов о родстве, включая смену фамилии. Если вы проживали с наследодателем, обсудите, какими документами подтвердить это обстоятельство. Для проверки льготы по инвалидности уточните, какие сведения о группе нужны в вашем случае.</p></section>{references()}</div>'''
    for slug,name,intro,codes,service in fees:
        title='Тарифы. '+name
        buttons='<div class="buttons">'+link(FEES,'Вся таблица','button primary')+link(owners[service]['path'],'Документы к приёму','button outline')+'</div>'
        tail=f'''<section class="wrap detail-body"><div class="after-list">{link(FEES+'#calculation','Порядок расчёта','text-link')}{link('tarify-i-lgoty/','Категории льгот','text-link')}</div>{references()}</section>'''
        yield FEES+slug+'/',title,intro,'fees',lead(name,intro,'justice','Тарифы Москвы',buttons)+pricebook.tariff_table(icon,codes.split())+tail

def landing_pages():
    for path,who,title,desc,art in [
        (GUIDES,'all','Нотариальные действия','Начните с задачи или названия документа. В памятке можно отметить готовые документы и распечатать список для визита в Щербинку.','justice'),
        (PERSON,'person','Для граждан','Выберите, с чем нужна помощь. Можно начать с покупки квартиры, оформления наследства, поездки ребёнка или поручения для родственника.','scroll'),
        (BUSINESS,'business','Для бизнеса','Задачи предпринимателей и компаний — от оформления полномочий сотрудника до продажи доли и участия нотариуса в собрании.','seal')]:
        yield path,title,desc,'actions',lead(title,desc,art,'Подготовка к приёму')+directory(who)
    yield ROUTES['notary'],'О нотариусе','Ольга Сергеевна Луговская, нотариус Московского городского нотариального округа. Приказ о наделении полномочиями, реестр и часы приёма в Щербинке.','notary',section('notary',True)+section('booking')
    yield 'kontakty/','Контакты и проезд','Как пройти к нотариусу О. С. Луговской от станции Щербинка. Фотографии входа, второй этаж, режим работы в выходные, телефон и электронная почта.','contacts',section('contacts',True)+section('booking')+section('message')
    yield 'reestry/','Реестры и сервисы','Сервисы для самостоятельной проверки доверенности, розыска дела о наследстве, поиска сведений о залоге и контактов нотариуса в Москве.','resources',section('resources',True)
    yield FAQ,'Вопросы и ответы','Что принести в контору, как приехать в выходные, какие вопросы задать до сделки и что делать при утере документа. Ответы и списки для печати.','faq',section('faq',True)+section('resources')
    yield from fee_pages()
    yield 'poleznoe/','Статьи и новости','Разборы для тех, кто оформляет семейную сделку, действует по доверенности или пересылает документы. Новости палаты нотариусов Москвы.','reading',section('reading',True)
    for a in read('articles'):
        g=owners[a['guide']]
        more='<section class="part"><h2>Для следующего шага</h2><ul class="guide-sources">'+bullet(g['title'],g['path'])+bullet('Официальные реестры','reestry/')+bullet('Задать вопрос','kontakty/?tema='+g['slug']+'#message')+'</ul></section>'
        yield 'poleznoe/'+a['slug']+'/',a['title'],a['intro'],'reading',details_page(a['title'],a['intro'],g['art'],a['caption'],a['sections'],more)
    for slug,name,start,intro,heading,tip in routes:
        root='https://yandex.ru/maps/?rtext='+quote(start)+'~55.512131%2C37.574232&rtt='
        links='<div class="after-list">'+ext(root+'mt','Общественный транспорт')+ext(root+'auto','На автомобиле')+link('kontakty/#map','Вход на фото','text-link')+'</div>'
        yield 'kontakty/'+slug+'/',name,intro,'contacts',details_page(name,intro,'house','Дорога к нотариусу',[(heading,tip),('Приём в Щербинке','Адрес конторы — улица 40 лет Октября, дом 15/1. Ищите витрину с надписью «Нотариус» и лестницу на второй этаж. В маршруте можно заменить начальную точку своим адресом.')],links)+section('booking')
    title='Как оставить отзыв о приёме'
    intro='Замечание о записи, навигации или работе приёмной можно направить Ольге Сергеевне лично. Текст сообщения не появится на сайте.'
    yield 'otzyvy/',title,intro,'feedback',details_page(title,intro,'scroll','Обратная связь',[('Что поможет разобраться','Укажите дату визита и опишите, на каком этапе возникла трудность. Если заметили неточность на странице, приложите её адрес. Не включайте в сообщение сведения о содержании сделки и данные других посетителей.')])+section('message')
    title='Обработка персональных данных'
    intro='Как сайт работает с вопросами посетителей, какие сведения передаются при переходе к записи и куда направлять запросы о своих данных.'
    yield 'privacy-policy/',title,intro,'privacy',details_page(title,intro,'seal','Проект политики для согласования',read('privacy'),'<div class="after-list">'+link('kontakty/','Связаться с конторой','text-link')+'</div>')

def crumbs_for(page):
    path, title, _, area, _ = page
    trail=[('', 'Главная')]
    if path and path!=ROUTES[area] and area in ('actions','reading','faq','fees','contacts'):
        trail.append((ROUTES[area],{'actions':'Нотариальные действия','reading':'Статьи и новости','faq':'Вопросы и ответы','fees':'Тарифы и льготы','contacts':'Контакты'}[area]))
    if path: trail.append((path,title))
    return trail

def crumb_nav(trail):
    items=''.join('<li>'+link(p,title)+'</li>' for p,title in trail[:-1])
    return f'<div class="crumbs" role="navigation" aria-label="Хлебные крошки"><ol class="wrap">{items}<li aria-current="page">{e(trail[-1][1])}</li></ol></div>'

def metadata(dom, page, origin, release):
    path,title,desc,area,_=page
    url=origin+'/'+path
    name=title+' | Нотариус Москвы О. С. Луговская' if path else dom.title.get_text()
    if path in (BUSINESS,PERSON):
        name=('Нотариальные действия для организаций и ИП' if path==BUSINESS else 'Нотариальные действия для физических лиц')+' | Щербинка'
    dom.title.string=name
    dom.find('meta',attrs={'name':'description'})['content']=desc
    dom.find('meta',attrs={'name':'robots'})['content']='index,follow' if release else 'noindex,follow'
    add_fragment(dom.head,f'''<link rel="canonical" href="{e(url)}">
      <meta property="og:url" content="{e(url)}"><meta property="og:locale" content="ru_RU">
      <meta property="og:type" content="website"><meta property="og:title" content="{e(name)}">
      <meta property="og:description" content="{e(desc)}">''')
    nodes=[{'@type':'WebSite','@id':origin+'/#website','name':'Нотариус Москвы О. С. Луговская','url':origin+'/', 'inLanguage':'ru-RU'},
           {'@type':'WebPage','@id':url+'#page','url':url,'name':name,'description':desc,'inLanguage':'ru-RU','isPartOf':{'@id':origin+'/#website'}}]
    if path:
        nodes[-1]['breadcrumb']={'@id':url+'#crumbs'}
        nodes.append({'@type':'BreadcrumbList','@id':url+'#crumbs','itemListElement':[
            {'@type':'ListItem','position':i,'name':label,'item':origin+'/'+p}
            for i,(p,label) in enumerate(crumbs_for(page),1)]})
    if path in ('',ROUTES['notary'],ROUTES['contacts']):
        nodes.append({'@type':'Notary','@id':origin+'/#office','name':'Нотариус города Москвы Луговская Ольга Сергеевна',
          'url':origin+'/','telephone':['+74951500044','+79691500044'],'email':'1500044@bk.ru',
          'address':{'@type':'PostalAddress','addressCountry':'RU','addressLocality':'Москва','streetAddress':'Щербинка, ул. 40 лет Октября, 15/1'},
          'openingHours':['Mo-Fr 09:00-13:00','Mo-Fr 13:45-19:00','Sa 10:00-17:00','Su 10:00-16:00']})
    data=json.dumps({'@context':'https://schema.org','@graph':nodes},ensure_ascii=False,separators=(',',':'))
    add_fragment(dom.head,f'<script type="application/ld+json">{data}</script>')

def render(page, shell, origin, release):
    path,title,_,area,body=page
    prefix='../'*path.count('/') or './'
    dom=deepcopy(shell if path else home)
    if path:
        dom.body['class']='inner'
        if path==FEES or path.startswith(FEES):dom.body['class']='inner pricing'
        add_fragment(dom.main,crumb_nav(crumbs_for(page))+body)
        active=dom.select_one(f'#nav a[data-area="{area}"]')
        if active:
            active['aria-current']='page' if path==ROUTES.get(area) else 'location'
        for a in dom.select('.identity, .footer-brand'):
            a['href']='@'
    else:
        dom.body['class']='home'
    # The free map embed can display third-party ads. Keep directions and the external link.
    if release and dom.select_one('#map-frame'):
        dom.select_one('.map-tabs').decompose()
        dom.select_one('#yandex').decompose()
        dom.select_one('.open-map span').string='Открыть в Яндекс Картах'
    metadata(dom,page,origin,release)
    ids={el.get('id') for el in dom.select('[id]')}
    for a in dom.select('a[href]'):
        href=a['href']
        if href.startswith('#') and href[1:] not in ids:
            key=href[1:]
            parent=PARENTS.get(key,'faq' if key.startswith('documents-') else key)
            if parent not in ROUTES: raise ValueError((path,href))
            topic = { '2':'?tema=lgoty','3':'?tema=vyezd' }.get(a.get('data-subject'),'')
            href='@'+ROUTES[parent]+topic+('' if key==parent else href)
        if href.startswith('@'):
            a['href']=prefix+href[1:]
        if href=='lugovskaya.vcf':
            a['href']=prefix+href
    for node in dom.select('img[src], image[href], script[src],link[rel="icon"],link[rel="preload"],link[rel="stylesheet"]'):
        attr='src' if node.has_attr('src') else 'href'
        node[attr]=prefix+node[attr]
    # Keep SVG spelling intact, including standalone parsers and WebKit.
    html=str(dom)
    for field in ('viewBox','preserveAspectRatio','gradientUnits','linearGradient','feColorMatrix','feComponentTransfer','feFuncR','feFuncG','feFuncB','tableValues'):
        html=re.sub(r'(?<=[</ ])'+field.lower()+r'(?=[ =>/])',field,html)
    return '\n'.join(line.rstrip() for line in html.split('\n'))

def build():
    parser=argparse.ArgumentParser()
    parser.add_argument('--release',type=Path, help='Build an approved release into a new directory. No deployment.')
    parser.add_argument('--origin',default=LEGACY)
    args=parser.parse_args()
    origin=args.origin.rstrip('/')
    if not re.fullmatch(r'https://[A-Za-z0-9.-]+',origin): parser.error('Expected an HTTPS origin')
    out=args.release or WEB
    if args.release:
        out.mkdir(parents=True,exist_ok=False)
        for f in WEB.iterdir():
            if f.suffix in ('.jpg','.css','.js','.webp','.svg','.vcf','.woff2'):
                shutil.copy2(f,out/f.name)
        shutil.copytree(WEB/'fonts',out/'fonts')
    shell=deepcopy(home)
    shell.main.clear()
    pages=[('','Главная',home.find('meta',attrs={'name':'description'})['content'],'home',''),*landing_pages()]
    for g in guides:
        pages.append((g['path'],g['title'],g['description'], 'actions',guide_page(g)))
    paths={p[0] for p in pages}
    assert len(paths)==len(pages)
    preview_rows=[]
    for page in pages:
        folder=out/page[0]
        html=render(page,shell,origin,bool(args.release))
        if not args.release:
            doc=parse(html)
            refs=doc.select('.guide-sources a')
            preview_rows.append([origin+'/'+page[0],page[1],doc.title.text,page[2],
                                  len(doc.select('.cases details')),len(refs),'На проверке',''])
        folder.mkdir(parents=True,exist_ok=True)
        (folder/'index.html').write_text(html,encoding='utf-8')
    xml='\n'.join('  <url><loc>'+origin+'/'+p[0]+'</loc></url>' for p in pages)
    (out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+xml+'\n</urlset>\n')
    if args.release:
        (out/'robots.txt').write_text('User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
    else:
        (DOC/'pages.md').write_text('# Карта новой версии сайта\n\n'+'\n'.join(
            f'- [{title}](../../04/{path}index.html)' for path,title,*_ in pages)+'\n')
        with (DOC/'review.csv').open('w',encoding='utf-8-sig',newline='') as stream:
            w=csv.writer(stream,delimiter=';',lineterminator='\n')
            w.writerow(['Целевой адрес','Страница','Title','Description','Ситуации','Ссылки на основания','Проверка конторой','Комментарий'])
            w.writerows(preview_rows)
        with (DOC/'migration.csv').open('w',encoding='utf-8-sig',newline='') as stream:
            w=csv.writer(stream,delimiter=';',lineterminator='\n')
            w.writerow(['Прежний адрес','Цель','Решение'])
            old=set(read('site-paths'))
            assert old<=paths, old-paths
            for path in sorted(old):
                w.writerow([LEGACY+'/'+path,origin+'/'+path,'Сохранить адрес'])
    print(f'{len(pages)} pages, {len(guides)} guides, {len(rows)} cases. Output {out}')

if __name__=='__main__':
    build()
