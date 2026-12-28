'use strict';

const $ = selector => document.querySelector(selector);
const menu = $('.menu-toggle');
const nav = $('#nav');
const vision = $('#vision');
const compact = window.matchMedia('(max-width: 70em)');

const header = $('.masthead');
const bar = $('.bar');
const office = $('.office-info');
const brief = $('.brief');
const infoToggle = $('.brief button');
const details = $('#office-details');
const narrow = matchMedia('(max-width: 46.25em)');
const dropdowns = [...nav.querySelectorAll('.dropdown')];
let openDropdown, hoverTimer;

function showDropdown(next) {
  clearTimeout(hoverTimer);
  if (next === openDropdown) return;
  for (const item of dropdowns) {
    item.querySelector('.expand').setAttribute('aria-expanded', String(item === next));
    item.querySelector('.flyout').hidden = item !== next;
  }
  openDropdown = next;
}
function setMenu(open) {
  showDropdown(null);
  nav.hidden = !open && !menu.hidden;
  menu.setAttribute('aria-expanded', String(open));
}
function setDetails(open) {
  details.hidden = !open && !brief.hidden;
  infoToggle.setAttribute('aria-expanded', String(open));
}
function measureHeader() {
  const offset = menu.hidden ? bar.offsetHeight : 0;
  header.style.setProperty('--bar-height', offset + 'px');
  const fixed = getComputedStyle(header).position === 'sticky';
  const visible = fixed ? header.offsetHeight - offset : 0;
  document.documentElement.style.setProperty('--clearance', (visible + 12) + 'px');
  header.style.setProperty('--menu-height', (visible || bar.offsetHeight) + 'px');
}
function layout() {
  const large = document.documentElement.classList.contains('large');
  const small = compact.matches || large;
  header.classList.toggle('compact', small);
  if (small) {
    $('.quick .wrap').append(office);
    $('.tools').prepend(vision);
  } else {
    bar.insertBefore(office, $('.tools'));
    $('.nav-row').append(vision);
  }
  menu.hidden = !small;
  brief.hidden = !narrow.matches && !large;
  if (brief.hidden) office.prepend(details);
  else office.append(details);
  setDetails(false);
  setMenu(false);
  measureHeader();
}
// Only remember the display preference in this tab, never search or message text.
try {
  if (sessionStorage.getItem('lug-large') === '1') {
    document.documentElement.classList.add('large');
    vision.setAttribute('aria-pressed','true');
  }
} catch { /* Storage can be disabled. */ }
vision.hidden = false;
vision.addEventListener('click', () => {
  const large = document.documentElement.classList.toggle('large');
  vision.setAttribute('aria-pressed', String(large));
  try { sessionStorage.setItem('lug-large',large ? '1' : '0'); } catch { /* The toggle still works. */ }
  layout();
  vision.focus({preventScroll:true});
});
header.classList.add('sticky');
compact.addEventListener('change', layout);
narrow.addEventListener('change', layout);
layout();
if ('ResizeObserver' in window) new ResizeObserver(measureHeader).observe(header);
window.addEventListener('resize', measureHeader);
menu.addEventListener('click', () => setMenu(nav.hidden));
infoToggle.addEventListener('click', () => setDetails(details.hidden));
for (const item of dropdowns) {
  const button = item.querySelector('.expand');
  button.hidden = false;
  button.addEventListener('click', () => showDropdown(openDropdown === item ? null : item));
  item.addEventListener('pointerenter', event => {
    if (!menu.hidden || event.pointerType !== 'mouse') return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => showDropdown(item), 150);
  });
  item.addEventListener('pointerleave', () => {
    if (!menu.hidden) return;
    clearTimeout(hoverTimer);
    if (openDropdown === item && !item.querySelector('.flyout').contains(document.activeElement))
      hoverTimer = setTimeout(() => showDropdown(null), 190);
  });
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (openDropdown) {
    openDropdown.querySelector('.expand').focus();
    showDropdown(null);
  } else if (!menu.hidden && !nav.hidden) {
    setMenu(false);
    menu.focus();
  } else if (!brief.hidden && !details.hidden) {
    setDetails(false);
    infoToggle.focus();
  }
});
document.addEventListener('click', event => {
  if (!header.contains(event.target) || event.target.closest('a')) setMenu(false);
  else if (!event.target.closest('.dropdown')) showDropdown(null);
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target)) setMenu(false);
  else if (openDropdown && !openDropdown.contains(event.target)) showDropdown(null);
});
// All footer links remain visible when scripting is unavailable.
const footerCompact = matchMedia('(max-width: 46.25em)');
const footerGroups = [...document.querySelectorAll('.footer-group')].map(group => {
  const heading = group.querySelector('h2');
  const panel = heading.nextElementSibling;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = heading.textContent;
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });
  return {heading, panel, toggle};
});
function layoutFooter() {
  const fold = footerCompact.matches || document.documentElement.classList.contains('large');
  for (const {heading, panel, toggle} of footerGroups) {
    if (fold === toggle.isConnected) continue;
    if (fold && panel.contains(document.activeElement)) toggle.setAttribute('aria-expanded', 'true');
    heading.replaceChildren(fold ? toggle : toggle.textContent);
    panel.hidden = fold && toggle.getAttribute('aria-expanded') !== 'true';
  }
}
footerCompact.addEventListener('change', layoutFooter);
vision.addEventListener('click', layoutFooter);
layoutFooter();

const chats = $('.chats');
chats.addEventListener('focusin', () => chats.classList.remove('dismissed'));
chats.addEventListener('pointerenter', () => chats.classList.remove('dismissed'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') chats.classList.add('dismissed');
});

function panelSelector(selector, onChange) {
  const container = $(selector);
  if (!container) return () => {};
  const buttons = [...container.querySelectorAll('button')];
  let selected = -1;
  function show(index) {
    if (selected === index || !buttons[index]) return;
    buttons.forEach((button, i) => {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      button.setAttribute('aria-pressed', String(i === index));
      panel.hidden = i !== index;
    });
    selected = index;
    onChange?.(index);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => show(i)));
  show(0);
  container.hidden = false;
  return show;
}
// Reading position and navigation use the same section boundaries as the anchors.
const sections = [...nav.querySelectorAll(':scope > a, .dropdown > a')]
  .map(link => ({link, area:document.getElementById(link.dataset.area)}))
  .filter(({area}) => area && document.body.classList.contains('home'))
  .sort((a,b) => a.area.compareDocumentPosition(b.area) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
const progress = $('.progress');
let scheduled = false;
function updatePosition() {
  scheduled = false;
  const top = Math.max(0, header.getBoundingClientRect().bottom) + Math.min(innerHeight * .24, 180);
  const height = document.documentElement.scrollHeight - innerHeight;
  const ratio = height > 0 ? Math.max(0, Math.min(scrollY / height, 1)) : 0;
  let active;
  for (const {link,area} of sections) {
    if (area.getBoundingClientRect().top <= top || ratio >= .999) active = link;
  }
  for (const {link} of sections) {
    if (link === active && !link.hasAttribute('aria-current')) link.setAttribute('aria-current','location');
    if (link !== active && link.hasAttribute('aria-current')) link.removeAttribute('aria-current');
  }
  header.classList.toggle('scrolled', scrollY > 24);
  progress.style.transform = 'scaleX(' + ratio + ')';
}
function schedulePosition() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updatePosition);
}
window.addEventListener('scroll', schedulePosition, {passive:true});
window.addEventListener('resize', schedulePosition);
if ('ResizeObserver' in window) {
  const pageSize = new ResizeObserver(schedulePosition);
  pageSize.observe($('main'));
  pageSize.observe($('footer'));
}
updatePosition();

// Text stays readable even when animations or scripts are disabled.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(items => {
    for (const item of items) {
      if (!item.isIntersecting) continue;
      item.target.classList.add('in-view');
      observer.unobserve(item.target);
    }
  }, {rootMargin:'0px 0px -5% 0px'});
  document.querySelectorAll('.block').forEach(section => observer.observe(section));
}

// Directory URLs are canonical on the server. An extracted copy also works from disk.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.protocol === 'file:' && link.pathname.endsWith('/') && !link.getAttribute('href').startsWith('#')) {
      link.pathname += 'index.html';
    }
  }
}
const words = text => text.toLowerCase().replaceAll('ё', 'е').split(/[^а-яa-z0-9]+/).filter(Boolean);
const stem = word => {
  if (word.startsWith('ребен')) return 'ребен';
  if (word.length < 5) return word;
  return word.replace(/(иями|ями|ыми|ами|ого|ому|ией|ия|ий|ие|ую|ая|ой|ое|ах|ам|ом|ов|ей|ью|ии|а|у|е|ы|я|и|о|ь)$/, '');
};
// Search the static list so all destinations remain usable with scripting disabled.
const input = $('search input');
const clear = $('.clear');
const groups = [...document.querySelectorAll('#catalog details')];
const statusLine = $('.status');
const guideLink = $('.guide-link');
const topics = [
  {pattern: /^доверен/, title: 'Документы по доверенности'},
  {pattern: /^наслед/, title: 'Документы по наследству'},
  {pattern: /^квартир/, title: 'Документы по сделке с квартирой'},
  {pattern: /^выезд|^вывоз|^ребен/, title: 'Документы по выезду ребёнка'}
];
const entries = groups.map(group => {
  const topic = group.dataset.searchGroup ?? group.querySelector('summary').textContent;
  const rows = [...group.querySelectorAll('li')].map(row => {
    const link = row.firstElementChild;
    const title = link.dataset.action || link.textContent.trim();
    const tokens = words([topic, title, row.dataset.terms, row.dataset.extra].join(' '));
    return {row, title, tokens};
  });
  return {group, rows};
});
// Keep the full text of the action link searchable and independent of controls.
const subject = $('#subject');
const customSubject = new Option('По действию');
const chosen = $('#chosen-action');
function showChoice() {
  chosen.hidden = !customSubject.isConnected || !customSubject.selected;
}
subject?.addEventListener('change', showChoice);
for (const {rows} of entries) {
  for (const {row, title} of rows) {
    if (row.classList.contains('inquiry')) continue;
    const ask = document.createElement('a');
    ask.className = 'ask';
    ask.href = '#message';
    ask.dataset.action = title;
    ask.setAttribute('aria-label', 'Задать вопрос — ' + ask.dataset.action);
    ask.textContent = 'Спросить';
    row.append(ask);
  }
}
let savedOpen;
let audience = 'all';
function setAudience(value) {
  audience = value;
  for (const button of document.querySelectorAll('[data-filter]')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === audience));
  }
}

if ($('#catalog')) {
  $('.audience').hidden = false;
  $('[data-filter=all]').hidden = false;
  $('[data-filter=all]').addEventListener('click', () => {
    setAudience('all');
    search();
  });
  $('.audience').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    setAudience(button.dataset.filter === audience ? 'all' : button.dataset.filter);
    search();
  });
  $('#reset-actions').addEventListener('click', () => {
    setAudience('all');
    resetSearch();
  });
  $('search').hidden = false;
  input.addEventListener('input', search);
  function resetSearch() {
    input.value = '';
    search();
    input.focus();
  }
  clear.addEventListener('click', resetSearch);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') resetSearch();
  });
  window.addEventListener('pageshow', search);
  $('#action-list').addEventListener('click', followCategory);
  $('.footer-directory').addEventListener('click', followCategory);
  // Keep the directory, typed searches and suggested phrases in sync.
  $('.suggestions').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    input.value = button.textContent;
    search();
    input.focus({preventScroll:true});
    $('search').scrollIntoView({block:'start'});
  });
  $('.shortcuts [href="#actions"]').addEventListener('click', () => selectCategory('#actions'));
}
function search() {
  const query = words(input.value).filter(part=>!['на','для','по','в','с','и','к','за','у','из'].includes(part)).map(stem);
  const filtered = query.length > 0;
  if (filtered && !savedOpen) savedOpen = groups.map(group => group.open);
  let total = 0;
  entries.forEach(({group, rows}, index) => {
    let count = 0;
    for (const {row, tokens} of rows) {
      const relevant = audience === 'all' || !row.dataset.for || row.dataset.for === audience;
      const match = relevant && query.every(part => tokens.some(token => token.startsWith(part)));
      row.hidden = !match;
      if (match) count++;
    }
    group.hidden = !count;
    group.open = filtered ? count > 0 : savedOpen?.[index] ?? group.open;
    total += count;
  });
  if (!filtered) savedOpen = null;
  const matchingTopic = total && audience !== 'business' ?
    topics.findIndex((topic, index) => query.some(word => topic.pattern.test(word)) &&
      $('#catalog [data-guide="' + index + '"]:not([hidden])')) : -1;
  guideLink.querySelector('span').textContent = topics[matchingTopic]?.title ?? 'Какие документы взять';
  guideLink.setAttribute('href', matchingTopic < 0 ? '#prepare' : '#documents-' + matchingTopic);
  $('.suggestions').hidden = !!input.value || audience !== 'all';
  $('#catalog').classList.toggle('results', filtered);
  clear.hidden = !input.value;
  statusLine.textContent = filtered || audience !== 'all' ? total ? 'Найдено позиций — ' + total : 'Ничего не найдено' : '';
  $('.empty').hidden = total > 0;
}
function selectCategory(hash, filter = 'all') {
  input.value = '';
  setAudience(filter);
  search();
  const target = groups.find(group => '#' + group.id === hash);
  for (const group of groups) group.open = group === target;
}
// Opening a category from either directory resets stale filters and searches.
function followCategory(event) {
  const link = event.target.closest('a[href^="#category-"], a[href="#actions"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  selectCategory(link.hash, link.closest('[data-audience]')?.dataset.audience);
}

if ($('.address-copy')) {
  const addressCopy = $('.address-copy');
  addressCopy.hidden = false;
  addressCopy.addEventListener('click', async () => {
    const address = $('#office-address');
    const status = $('.copy-status');
    try {
      await navigator.clipboard.writeText(address.textContent.replaceAll('\u00a0',' '));
      status.textContent = 'Адрес скопирован.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Адрес выделен. Выберите «Копировать» на устройстве.';
    }
  });
}
// A draft only. Do not send the text to a server, persist it, or report delivery.
const form = $('#message form');
const message = $('#body');
const error = $('#error');
const feedback = $('.feedback');
const copy = $('.copy');
const remaining = $('#remaining');
function showCount() {
  remaining.textContent = message.value.length + ' / ' + message.maxLength;
}
function setSubject(link) {
  if (link.dataset.action) {
    customSubject.value = 'Вопрос — ' + link.dataset.action;
    chosen.textContent = link.dataset.action;
    if (!customSubject.isConnected) subject.add(customSubject);
    customSubject.selected = true;
  } else if (link.dataset.subject) {
    subject.selectedIndex = Number(link.dataset.subject);
  } else if (!message.value.trim()) {
    subject.selectedIndex = 0;
  }
  showChoice();
  subject.dispatchEvent(new Event('input', {bubbles:true}));
}
if (form) {
  form.noValidate = true;
  remaining.hidden = false;
  message.addEventListener('input', showCount);
  copy.hidden = false;
  window.addEventListener('pageshow', showCount);
  showCount();

  form.addEventListener('input', () => {
    error.textContent = feedback.textContent = '';
    message.removeAttribute('aria-invalid');
  });
  function validate() {
    if (message.value.trim() && message.value.length <= message.maxLength) return true;
    error.textContent = !message.value.trim() ? 'Введите текст обращения.' : 'Сократите обращение до 500 знаков.';
    message.setAttribute('aria-invalid', 'true');
    message.focus();
    return false;
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!validate()) return;
    const subjectLine = encodeURIComponent(subject.value);
    const text = encodeURIComponent(message.value.trim().replaceAll('\n', '\r\n'));
    feedback.textContent = 'Проверьте черновик в своей почте и нажмите «Отправить». Если почта не открылась, скопируйте вопрос и напишите на 1500044@bk.ru.';
    window.location.href = form.action + '?subject=' + subjectLine + '&body=' + text;
  });
  copy.addEventListener('click', async () => {
    if (!validate()) return;
    try {
      await navigator.clipboard.writeText(message.value.trim());
      feedback.textContent = 'Текст скопирован. Вставьте его в письмо на указанный адрес.';
    } catch {
      message.focus();
      message.select();
      feedback.textContent = 'Текст выделен. Выберите «Копировать» на устройстве.';
    }
  });

  const requested = new URLSearchParams(location.search).get('tema');
  const choices = $('#topic-names');
  if (requested && choices) {
    if (requested === 'lgoty' || requested === 'vyezd') subject.selectedIndex = requested === 'lgoty' ? 2 : 3;
    const name = JSON.parse(choices.textContent)[requested];
    if (typeof name === 'string') setSubject({dataset:{action:name}});
  }
}

if ($('.daily-hours')) {
  // Keep the time separate from the published schedule, including on holidays.
  const clock = $('#moscow');
  const moscowTime = new Intl.DateTimeFormat('ru-RU', {
    hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow'
  });
  const weekdays = [...$('.days').children];
  const dayInMoscow = new Intl.DateTimeFormat('en-US', {weekday:'short', timeZone:'Europe/Moscow'});
  let manualDay = false;
  function showDay(index) {
    weekdays.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    const workday = index < 5;
    const times = [...document.querySelectorAll(workday ? '#weekdays time' : index === 5 ? '#weekend time' : '#sunday time')];
    $('.day-name').textContent = weekdays[index].getAttribute('aria-label');
    $('.day-hours').textContent = times.map(time => time.textContent).join('–');
    $('.break').textContent = workday ? 'Перерыв с 13:00 до 13:45' : 'Без перерыва';
  }
  weekdays.forEach((button, i) => button.addEventListener('click', () => {
    manualDay = true;
    showDay(i);
  }));
  let currentDay;
  function updateTime() {
    const today = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(dayInMoscow.format(new Date()));
    if (today !== currentDay) {
      currentDay = today;
      if (!manualDay) showDay(today);
    }
    clock.textContent = 'Сейчас ' + moscowTime.format(new Date()) + ' мск';
    clock.hidden = false;
    const [hours, minutes] = clock.textContent.match(/\d+/g).map(Number);
    $('.dial i').style.transform = 'rotate(' + ((hours % 12) * 30 + minutes / 2) + 'deg)';
    $('.dial b').style.transform = 'rotate(' + minutes * 6 + 'deg)';
  }
  updateTime();
  $('.daily-hours').hidden = false;
  setInterval(updateTime, 10000);
  document.addEventListener('visibilitychange', updateTime);
}
const showEdition = panelSelector('.editions');
const showFees = panelSelector('.fee-tabs');
const showRoutes = panelSelector('.route-tabs');

// Create the third-party widget only when the visitor asks for the map.
const mapPanel = $('#yandex');
const mapStatus = $('.map-status');
const widget = $('#map-frame');
let mapTimer;
const showMap = panelSelector('.map-tabs', loadMap);
function loadMap(live) {
  const frame = mapPanel.querySelector('iframe');
  if (!live) {
    clearTimeout(mapTimer);
    frame?.remove();
    mapStatus.textContent = '';
    return;
  }
  if (frame) return;
  if (!navigator.onLine) {
    showMap(0);
    mapStatus.textContent = 'Нет соединения с интернетом. Доступны фотографии входа.';
    return;
  }
  const embed = widget.content.firstElementChild.cloneNode(true);
  mapStatus.textContent = 'Загружаем Яндекс Карты…';
  const fallback = () => {
    if (!embed.isConnected) return;
    showMap(0);
    mapStatus.textContent = 'Карта не загрузилась. Попробуйте ещё раз или откройте её отдельно.';
  };
  embed.addEventListener('load', () => {
    if (!embed.isConnected) return;
    clearTimeout(mapTimer);
    mapStatus.textContent = '';
  }, {once:true});
  embed.addEventListener('error', fallback, {once:true});
  mapTimer = setTimeout(fallback, 15000);
  mapPanel.append(embed);
}
window.addEventListener('offline', () => {
  if (!mapPanel || mapPanel.hidden) return;
  showMap(0);
  mapStatus.textContent = 'Нет соединения с интернетом. Доступны фотографии входа.';
});

const showResources = panelSelector('.resource-tabs');
const showQuestions = panelSelector('.enquiry');

const stackedFaq = matchMedia('(max-width: 56.25em)');
function placeContact() {
  const below = stackedFaq.matches || document.documentElement.classList.contains('large');
  const parent = $(below ? '#faq .split' : '.faq-intro');
  parent.append($('.faq-contact'));
}

if ($('.faq-intro')) {
  stackedFaq.addEventListener('change', placeContact);
  vision.addEventListener('click', placeContact);
  placeContact();
}
// Search both FAQ tabs without losing the visitor's checklist or opened answers.
const faqInput = $('#faq-search');
const faqReset = $('.faq-reset');
const faqStatus = $('.faq-status');
const tabs = [...document.querySelectorAll('.enquiry button')];
const answers = [...document.querySelectorAll('#reception details, #prepare details')].map(item => {
  const content = [...item.querySelectorAll('summary, p, label')].map(el => el.textContent).join(' ');
  return {item, panel: Number(item.classList.contains('documents')), tokens: words(content + ' ' + (item.dataset.keywords || ''))};
});
let beforeSearch;
function findAnswers() {
  const query = words(faqInput.value).map(stem);
  const active = query.length > 0;
  const counts = [0, 0];
  const tab = tabs.findIndex(button => button.getAttribute('aria-pressed') === 'true');
  if (active && !beforeSearch) beforeSearch = {tab, open: answers.map(({item}) => item.open)};
  answers.forEach(({item, panel, tokens}, index) => {
    const found = query.every(part => tokens.some(token => token.startsWith(part)));
    if (found) counts[panel]++;
    item.hidden = !found;
    if (active) item.open = found && panel === 0;
    else if (beforeSearch) item.open = beforeSearch.open[index];
  });
  const total = counts[0] + counts[1];
  tabs.forEach((button, index) => {
    button.disabled = active && !counts[index];
    button.querySelector('span').textContent = active ? ' · ' + counts[index] : '';
  });
  if (active && total && !counts[tab]) showQuestions(1 - tab);
  if (!active && beforeSearch) {
    showQuestions(beforeSearch.tab);
    beforeSearch = null;
  }
  faqReset.hidden = !faqInput.value;
  $('.guide-note').hidden = active && !counts[1];
  $('.faq-none').hidden = !!total;
  faqStatus.textContent = active && total ? 'Найдено материалов — ' + total : '';
}
function clearAnswers() {
  faqInput.value = '';
  findAnswers();
}

if (faqInput) {
  $('.faq-finder').hidden = false;
  faqInput.addEventListener('input', findAnswers);
  faqReset.addEventListener('click', () => { clearAnswers(); faqInput.focus(); });
  faqInput.addEventListener('keydown', event => {
    if (event.key === 'Escape') clearAnswers();
  });
  window.addEventListener('pageshow', findAnswers);
}
function revealTopic(hash) {
  if (faqInput?.value && /^#(faq|prepare|reception|documents-[0-3])$/.test(hash)) clearAnswers();
  if (hash === '#hours') setDetails(true);
  if (hash.startsWith('#category-')) {
    const group = groups.find(item => '#' + item.id === hash);
    if (group && (!group.open || group.hidden)) selectCategory(hash);
  }
  if (hash === '#visit' && $('#visit')) $('#visit').open = true;
  if (hash === '#walk' || hash === '#drive') showRoutes(Number(hash === '#drive'));
  if (hash === '#fees-index' || hash === '#fees') showFees(0);
  if (hash === '#benefits') showFees(1);
  if (hash === '#rates') showFees(2);
  if (hash === '#registers' || hash === '#official') showResources(Number(hash === '#official'));
  if (hash === '#stories' || hash === '#bulletin') showEdition(Number(hash === '#bulletin'));
  if (hash === '#faq' || hash === '#reception') showQuestions(0);
  if (hash === '#prepare' || /^#documents-[0-3]$/.test(hash)) {
    showQuestions(1);
    if (hash !== '#prepare' && document.getElementById(hash.slice(1))) $(hash).open = true;
  }
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (form && link.hash === '#message') setSubject(link);
  revealTopic(link.hash);
});
window.addEventListener('hashchange', () => revealTopic(location.hash));
revealTopic(location.hash);

for (const sheet of document.querySelectorAll('.documents')) {
  const boxes = [...sheet.querySelectorAll('input')];
  const counter = sheet.querySelector('output');
  function count() {
    const done = boxes.filter(box => box.checked).length;
    counter.textContent = done + ' из ' + boxes.length;
    sheet.style.setProperty('--ready', 100 * done / boxes.length + '%');
  }
  counter.hidden = false;
  count();
  sheet.addEventListener('change', count);
  window.addEventListener('pageshow', count);
  const printButton = sheet.querySelector('.print');
  printButton.hidden = false;
  printButton.addEventListener('click', () => {
    sheet.classList.add('selected');
    document.documentElement.classList.add('printing');
    window.print();
  });
}
window.addEventListener('afterprint', () => {
  document.documentElement.classList.remove('printing');
  $('.documents.selected')?.classList.remove('selected');
});

// Fetch each print only as its section approaches the viewport.
const artObserver = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('illustrated');
    artObserver.unobserve(entry.target);
  }
}, { rootMargin: '620px 0px' });
for (const area of document.querySelectorAll('.stories,.audience')) {
  if (artObserver) artObserver.observe(area);
  else area.classList.add('illustrated');
}

// The seal-like lines in the other sections stay still. Only the cover moves.
function setupWaves() {
  const svg = $('.cover .ribbon');
  const toggle = $('.wave-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const band = $('#ribbon').cloneNode(true);
  band.removeAttribute('id');
  band.setAttribute('stroke', 'url(#wave-gold)');
  svg.replaceChildren(band);
  const lines = [...band.children];
  let visible = false;
  let playing = !reduced.matches;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;

  // Move the control points in sequence so the curves fold and unfold together.
  function draw(now) {
    if (previous) elapsed += Math.min(now - previous, 80);
    previous = now;
    const phase = elapsed * Math.PI / 9000;
    const drift = Math.sin(phase);
    const sway = Math.sin(phase * 2);
    const crest = Math.sin(phase - 1.4) + Math.sin(1.4);
    const trough = Math.sin(phase + 1.3) - Math.sin(1.3);
    const fold = Math.sin(phase * 2 - .7) + Math.sin(.7);
    for (let i = 0; i < lines.length; i++) {
      const t = i / (lines.length - 1);
      const f = 2 * t - 1;
      const start = 4 + 142*t + (1-t)*23*crest + 9*t*sway;
      const ax = 189 + 52*t + 52*drift;
      const ay = 298 - 190*t + 34*sway + 21*f*drift;
      const bx = 304 - 34*t + 50*trough + 18*f*sway;
      const by = 19 + 234*t - 38*drift + 26*fold*f;
      const cx = 511 - 80*t + 64*drift + 24*sway;
      const cy = 100 + 36*t - 13*sway + 9*crest*f + 12*(1 - Math.cos(phase));
      const dx = 826 - 34*t + 35*fold;
      const dy = 246 - 193*t + 43*drift + 28*f*sway;
      lines[i].setAttribute('d', 'M0 ' + start + 'C' + ax + ' ' + ay + ' ' + bx + ' ' + by + ' ' + cx + ' ' + cy + 'S' + dx + ' ' + dy + ' 1030 ' + (37 + 89*t));
    }
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    const run = playing && visible && !document.hidden && !document.documentElement.classList.contains('large');
    toggle.setAttribute('aria-label', playing ? 'Приостановить движение волн' : 'Включить движение волн');
    toggle.classList.toggle('paused', !playing);
    if (run && !frame) frame = requestAnimationFrame(draw);
    if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = previous = 0;
    }
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => { playing = !playing; sync(); });
  reduced.addEventListener('change', () => { playing = !reduced.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  vision.addEventListener('click', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(svg);
  } else visible = true;
  sync();
}
if ($('.cover')) setupWaves();

// Service pages keep the legal text in HTML. Only controls need scripting.
const directory = $('#guide-search');
if (directory) {
  const count = $('#guide-count');
  const reset = $('#guide-clear');
  const cases = [...document.querySelectorAll('.guide-entry')].map(entry => {
    const title = words(entry.querySelector('h3').textContent + ' ' + entry.dataset.keywords);
    const list = [...entry.querySelectorAll('li')].map(row => ({
      row, tokens: title.concat(words(row.textContent + ' ' + row.dataset.terms))
    }));
    return {entry, list, title, panel:entry.querySelector('details'), badge:entry.querySelector('summary span')};
  });
  let searching = false;
  function filterGuides() {
    const query = words(directory.value).map(stem);
    let found = 0;
    const matches = tokens => query.every(part => tokens.some(token => token.startsWith(part)));
    for (const item of cases) {
      const {entry, title, panel, badge, list} = item;
      if (query.length && !searching) item.wasOpen = panel.open;
      let hits = 0;
      for (const {row, tokens} of list) {
        row.hidden = !matches(tokens);
        if (!row.hidden) hits++;
      }
      entry.hidden = !hits;
      badge.textContent = hits;
      if (query.length) panel.open = hits > 0 && !matches(title);
      else if (searching) panel.open = item.wasOpen;
      if (hits) found++;
    }
    searching = !!query.length;
    for (const group of document.querySelectorAll('.guide-group')) {
      group.hidden = !group.querySelector('.guide-entry:not([hidden])');
    }
    reset.hidden = !directory.value;
    count.textContent = query.length ? found ? 'По запросу найдено тем — ' + found : 'Ничего не найдено. Попробуйте другое слово.' : '';
  }
  function clearGuides() {
    directory.value = '';
    filterGuides();
    directory.focus();
  }
  directory.closest('search').hidden = false;
  directory.addEventListener('input', filterGuides);
  directory.addEventListener('keydown', e => { if (e.key === 'Escape') clearGuides(); });
  reset.addEventListener('click', clearGuides);
  window.addEventListener('pageshow', filterGuides);
  const revealGroup = () => {
    if (location.hash.startsWith('#category-') && directory.value) {
      directory.value = '';
      filterGuides();
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  };
  window.addEventListener('hashchange', revealGroup);
  window.addEventListener('pageshow', revealGroup);
}

function showCase() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('.cases details')) target.open = true;
}
showCase();
window.addEventListener('hashchange', showCase);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#case-"]');
  if (link) document.getElementById(link.hash.slice(1)).open = true;
});
const checklist = $('.guide-check');
if (checklist) {
  const boxes = [...checklist.querySelectorAll('input')];
  const count = checklist.querySelector('output');
  const clearList = checklist.querySelector('button.clear-list');
  function refreshList() {
    const ready = boxes.filter(box => box.checked).length;
    count.textContent = ready + ' из ' + boxes.length;
    clearList.disabled = !ready;
    checklist.style.setProperty('--ready', 100 * ready / boxes.length + '%');
  }
  checklist.addEventListener('change', refreshList);
  clearList.addEventListener('click', () => {
    for (const box of boxes) box.checked = false;
    refreshList();
    boxes[0].focus();
  });
  checklist.querySelector('.print').addEventListener('click', () => window.print());
  checklist.querySelector('.sheet-actions').hidden = false;
  refreshList();
  window.addEventListener('pageshow', refreshList);
}

const pageMenu = $('.article-menu');
if (pageMenu) {
  const title = pageMenu.querySelector('.eyebrow');
  const menuButton = document.createElement('button');
  const toc = pageMenu.querySelector('[role=navigation]');
  toc.id = 'contents';
  menuButton.textContent = title.textContent;
  menuButton.className = 'contents-button';
  menuButton.setAttribute('aria-controls', toc.id);
  title.after(menuButton);
  const links = [...toc.querySelectorAll('a')];
  const sections = links.map(a => document.getElementById(a.hash.slice(1)));
  function expandMenu(open) {
    toc.hidden = !open;
    menuButton.setAttribute('aria-expanded',String(open));
  }
  function sizeMenu() {
    menuButton.hidden = !narrow.matches;
    title.hidden = narrow.matches;
    expandMenu(!narrow.matches);
  }
  menuButton.addEventListener('click', () => expandMenu(toc.hidden));
  narrow.addEventListener('change',sizeMenu);
  sizeMenu();
  let selected, frame;
  function showSection() {
    frame = null;
    const top = parseFloat(document.documentElement.style.getPropertyValue('--clearance')) || 12;
    const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= top + 60);
    if (selected === current) return;
    links[selected]?.removeAttribute('aria-current');
    links[current]?.setAttribute('aria-current','location');
    selected = current;
  }
  function scheduleSection() {
    if (!frame) frame = requestAnimationFrame(showSection);
  }
  window.addEventListener('scroll',scheduleSection,{passive:true});
  window.addEventListener('resize',scheduleSection);
  pageMenu.closest('.article-grid').addEventListener('toggle',scheduleSection,true);
  showSection();
}

// Both years and all rows are available in the original document.
const tariffControls = $('.rate-controls');
if (tariffControls) {
  const box = tariffControls.querySelector('input');
  const selector = tariffControls.querySelector('select');
  const erase = tariffControls.querySelector('.clear');
  const reset = $('.rate-reset');
  const status = $('.rate-meta [role=status]');
  const years = [...tariffControls.querySelectorAll('[data-year]')];
  const synonyms = {
    'rate-1':'квартира дом дача земля купля продажа недвижимости дарственная',
    'rate-2':'материнский капитал дети',
    'rate-3':'кредит',
    'rate-21':'нотариальная генеральная доверенность гражданина физического лица авто автомобиль машина квартира банк суд получение документов',
    'rate-34':'вступление в наследство',
    'rate-39':'согласие вывоз дети поездка за границу',
    'rate-46':'наследовать свидетельство недвижимость',
    'rate-55':'назначение генерального директора',
    'rate-70':'заверить подпись',
    'rate-72':'заверить копию паспорта',
    'rate-73':'скан передача в другой город',
    'rate-81':'интернет осмотр переписки мессенджер whatsapp telegram'
  };
  const list = [...document.querySelectorAll('.rate-group')].map(panel => {
    const title = panel.querySelector('h2').textContent;
    const rows = [...panel.querySelectorAll('tbody tr')].map(row => ({
      row, tokens:words([title, [...row.querySelector('th').childNodes].filter(n => n.nodeType===3).map(n=>n.textContent).join(' '), synonyms[row.id]].join(' '))
    }));
    return {panel,rows,open:panel.open};
  });
  const calendar = new Intl.DateTimeFormat('en',{year:'numeric', timeZone:'Europe/Moscow'}).format(new Date());
  const requestedYear = new URLSearchParams(location.search).get('year');
  let year = ['2026','2027'].includes(requestedYear) ? requestedYear : calendar >= '2027' ? '2027' : '2026';
  let filtering = false;
  function showRates() {
    const parts = words(box.value).filter(part=>!['на','для','по','в','с','и','к','за','у','из'].includes(part)).map(stem);
    const filtered = !!selector.value || parts.length>0;
    let count = 0;
    for (const group of list) {
      const current = !selector.value || group.panel.id === 'fees-'+selector.value;
      if (filtered && !filtering) group.open = group.panel.open;
      let hits = 0;
      for (const {row,tokens} of group.rows) {
        row.hidden = !current || !parts.every(part=>tokens.some(token=>token.startsWith(part)));
        if (!row.hidden) hits++;
      }
      group.panel.hidden = !hits;
      if (filtered) group.panel.open = !!hits;
      else if (filtering) group.panel.open = group.open;
      count += hits;
    }
    filtering = filtered;
    erase.hidden = !box.value;
    reset.hidden = !filtered;
    const info = year + ' год · Москва';
    status.textContent = !count ? 'Ничего не найдено. Измените запрос или выберите другой раздел.' :
      info + (filtered ? ' · Найдено строк — '+count : ' · '+list.length+' разделов');
  }
  function changeYear(value) {
    year = value;
    for (const button of years) button.setAttribute('aria-pressed',String(button.dataset.year===year));
    for (const cell of document.querySelectorAll('.rate-year')) cell.textContent = '· '+year;
    for (const cell of document.querySelectorAll('.rate-group td:last-child')) cell.dataset.label = 'Региональный · '+year;
    for (const edition of document.querySelectorAll('[data-edition]')) edition.hidden = edition.dataset.edition!==year;
    showRates();
  }
  function clearSearch(all) {
    if (all) selector.value = '';
    box.value = '';
    showRates();
    box.focus({preventScroll:true});
  }
  function revealRate() {
    const target = document.getElementById(location.hash.slice(1));
    const group = target?.closest('.rate-group');
    if (!group) return;
    if (filtering) { selector.value=''; box.value=''; showRates(); }
    group.open=true;
    requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
  }
  box.addEventListener('input',showRates);
  box.addEventListener('keydown',event=>{ if(event.key==='Escape') clearSearch(false); });
  selector.addEventListener('change',showRates);
  erase.addEventListener('click',()=>clearSearch(false));
  reset.addEventListener('click',()=>clearSearch(true));
  for (const button of years) button.addEventListener('click',()=>{
    changeYear(button.dataset.year);
    if (location.protocol!=='file:') {
      const url = new URL(location.href);
      url.searchParams.set('year',year);
      history.replaceState(history.state,'',url);
    }
  });
  tariffControls.hidden=false;
  $('.rate-list').classList.add('rate-live');
  changeYear(year);
  window.addEventListener('hashchange',revealRate);
  window.addEventListener('pageshow',()=>{ showRates(); revealRate(); });
  revealRate();
}

// Снимки доступны прокруткой даже без скриптов.
const photos = $('.way-images');
if (photos) {
  const panel = $('.way-nav');
  const [prev,next] = panel.querySelectorAll('button');
  let current = 0;
  function showStep() {
    if (!photos.clientWidth) return;
    current = Math.round(photos.scrollLeft / photos.clientWidth);
    const total = photos.children.length;
    panel.querySelector('output').textContent = (current + 1) + ' из ' + total;
    prev.disabled = current === 0;
    next.disabled = current === total - 1;
  }
  function step(delta) {
    photos.scrollLeft = (current + delta) * photos.clientWidth;
    showStep();
  }
  panel.hidden = false;
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  photos.addEventListener('scroll',showStep,{passive:true});
  if ('ResizeObserver' in window) new ResizeObserver(showStep).observe(photos);
  showStep();
}
