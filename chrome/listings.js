import { API_BASE_URL } from './config.js';

/** @type {boolean} */
export const ABNB_SORTER_DEBUG = true;

/** Shared side panel state (mutate properties; do not reassign this object). */
export const state = {
  curURL: '',
  curCity: '',
  curListings: [],
  savedListings: [],
};

function escapeHtml(s) {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttpUrlForAttr(s) {
  const t = String(s || '').trim();
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.href;
  } catch {
    return '';
  }
}

function normalizeListingFromApi(raw) {
  const title = String(raw.title ?? '');
  const subtitle = String(raw.subtitle ?? '');
  const price = String(raw.price ?? '');
  const url = String(raw.url ?? '');
  const imageURL = String(raw.imageURL ?? raw.imageUrl ?? '');
  let rating = String(raw.rating ?? '');
  const rs = raw.rating_score;
  const rn = raw.rating_number;
  const rating_score = rs === '' || rs == null ? '' : String(rs);
  const rating_number = rn === '' || rn == null ? '' : String(rn);
  if (!rating && (rating_score || rating_number)) {
    rating = `${rating_score} (${rating_number})`.replace(/^\s*\(\s*\)\s*$/, '').trim();
  }
  return {
    title,
    subtitle,
    price,
    url,
    rating,
    imageURL,
    rating_score,
    rating_number,
  };
}

function normalizeListingsPayload(data) {
  if (data == null) return [];
  if (Array.isArray(data)) return data.map(normalizeListingFromApi);
  if (typeof data === 'object' && Array.isArray(data.listings)) {
    return data.listings.map(normalizeListingFromApi);
  }
  if (typeof data === 'object' && (data.title != null || data.url != null)) {
    return [normalizeListingFromApi(data)];
  }
  return [];
}

async function fetchListingsFromHtml(html) {
  const base = API_BASE_URL.replace(/\/$/, '');
  const url = `${base}/json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ html }),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = { detail: text };
  }
  if (!res.ok) {
    const detail = body.detail;
    const msg =
      typeof detail === 'string' ? detail : JSON.stringify(detail != null ? detail : body);
    throw new Error(`API ${res.status}: ${msg}`);
  }
  return normalizeListingsPayload(body.data);
}

/** POST HTML to API, merge listings into state, refresh table. */
export async function ingestHtmlViaApi(html) {
  if (!html || !String(html).trim()) {
    console.warn('ingestHtmlViaApi: no card HTML to send');
    return;
  }
  try {
    const listings = await fetchListingsFromHtml(html);
    if (!listings.length) {
      console.warn('ingestHtmlViaApi: API returned no listings');
    }
    updateListings(listings);
  } catch (e) {
    console.error('ingestHtmlViaApi: failed', e);
  }
}

export function urlToCityname(url) {
  try {
    return decodeURIComponent(
      url.split('/')[4].replaceAll('--', ', ').replaceAll('-', ' ').replaceAll('~', '-')
    );
  } catch {
    console.log({
      url,
      msg: 'No city name detected? Maybe developing the app locally or not on the abnb website?',
    });
    return 'City';
  }
}

export function initState() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].url) {
      const tabURL = tabs[0].url;
      state.curCity = urlToCityname(tabURL);
      state.curURL = tabURL;
      ABNB_SORTER_DEBUG && console.log('Initialized state:', state);
      console.log(state);
      const cityNameEl = document.getElementById('citynameOfListings');
      if (cityNameEl) {
        cityNameEl.textContent = state.curCity;
      }
    } else {
      ABNB_SORTER_DEBUG && console.log('Could not get tab URL, using default');
      state.curCity = 'City';
      state.curURL = '';
    }
  });
}

export function updateNameAndCount() {
  document.getElementById('noOfListings').textContent = state.curListings.length;
  document.getElementById('citynameOfListings').textContent = state.curCity;
}

export function saveListings() {
  console.log('saveListings');
}

export function clearListings() {
  state.curListings = [];
  updateNameAndCount();
  renderListings();
  console.log('clearListings');
}

export function loadListings() {
  console.log('loadListings');
}

export function deleteListings() {
  console.log('deleteListings');
}

export function deleteListingsAll() {
  console.log('deleteListingsAll');
}

/**
 * Runs inside the Airbnb page (injected). Returns concatenated outerHTML of listing cards.
 */
export function getCardContainersHtml() {
  const cards = document.querySelectorAll('[data-testid="card-container"]');
  if (!cards.length) return '';
  return Array.from(cards)
    .map((c) => c.outerHTML)
    .join('\n');
}

export function updateListingsOne() {
  console.log('updateListingsOne - extract card HTML and POST to API');

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) {
      console.error('No active tab found');
      return;
    }

    const tabId = tabs[0].id;
    const tabUrl = tabs[0].url;

    if (!tabUrl.includes('airbnb.com/s/')) {
      console.error('Not on an Airbnb search results page:', tabUrl);
      return;
    }

    chrome.scripting.executeScript(
      {
        target: { tabId: tabId },
        func: getCardContainersHtml,
      },
      (results) => {
        if (chrome.runtime.lastError) {
          console.error('Error executing script:', chrome.runtime.lastError);
          return;
        }

        const html = results && results[0] ? results[0].result : '';
        console.log('Card HTML length:', String(html).length);
        void ingestHtmlViaApi(html);
      }
    );
  });
}

/**
 * Runs inside the Airbnb page (injected). Paginates search results and returns all card HTML.
 */
export async function collectAllHelper() {
  console.log('collectAllHelper - collect card HTML across pages', window.location.href);
  let nextBtn = document.querySelector('a[aria-label="Next"]');
  console.log('collectAllHelper', { nextBtn });

  const htmlFromCards = () => {
    const cards = document.querySelectorAll('[data-testid="card-container"]');
    if (!cards.length) return '';
    return Array.from(cards)
      .map((c) => c.outerHTML)
      .join('\n');
  };

  const waitForPageChange = async () => {
    const firstCard = document.querySelector('[data-testid="card-container"] img');
    if (!firstCard) return;

    const oldSrc = firstCard.src;

    return new Promise((resolve, reject) => {
      const start = Date.now();

      const check = () => {
        const newCard = document.querySelector('[data-testid="card-container"] img');
        if (newCard && newCard.src !== oldSrc) return resolve();

        if (Date.now() - start > 10000) return reject(new Error('Pagination timeout'));

        requestAnimationFrame(check);
      };
      check();
    });
  };

  let combinedHtml = '';
  console.log({
    nextBtn: nextBtn,
    'nextBtn.disabled': nextBtn?.disabled,
  });
  let cnt = 1;
  while (true) {
    console.log('collectAllHelper - page', cnt);
    combinedHtml += htmlFromCards();

    nextBtn = document.querySelector('a[aria-label="Next"]');

    if (!nextBtn || nextBtn.disabled) break;

    nextBtn.click();

    await new Promise((resolve) => setTimeout(resolve, 1000));
    await waitForPageChange();

    cnt++;
  }
  return combinedHtml;
}

export function execInTab(tabId, func) {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript({ target: { tabId }, func }, (results) => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      console.log('Done... resolving');
      resolve(results[0].result);
    });
  });
}

export async function updateListingsAll() {
  console.log('updateListingsAll - collect HTML from all pages, then POST to API');

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];

  if (!tab) {
    console.error('No active tab found');
    return;
  }

  if (!tab.url.includes('airbnb.com/s/')) {
    console.error('Not on an Airbnb search results page:', tab.url);
    return;
  }

  console.log('updateListingsAll - Found tab', { tabId: tab.id, tabUrl: tab.url });

  let html;
  try {
    html = await execInTab(tab.id, collectAllHelper);
  } catch (err) {
    console.error('Error executing script:', err);
    return;
  }

  console.log('Collected HTML length:', String(html || '').length);
  await ingestHtmlViaApi(html);

  console.log('Scrape complete', { listingCount: state.curListings.length });
}

export function updateListings(newListings) {
  console.log('updateListings - updating listings in state and rendering to page');
  const existingUrls = new Set(state.curListings.map((l) => l.url));
  const uniqueNewListings = newListings.filter((l) => !existingUrls.has(l.url));

  state.curListings = [...state.curListings, ...uniqueNewListings];

  updateNameAndCount();
  renderListings();

  ABNB_SORTER_DEBUG && console.log('Updated listings:', state.curListings);
}

export function gotoListing(url) {
  console.log('gotoListing - going to listing:', url);
  const safe = safeHttpUrlForAttr(url);
  if (!safe) {
    console.warn('gotoListing: invalid URL');
    return;
  }
  window.open(safe, '_blank');
}

export function sortListings() {
  const sortBySelect = document.getElementById('listingsSortByDropdown');
  if (!sortBySelect) return;
  const sortBy = sortBySelect.value;

  console.log('sortListings - sorting listings by:', sortBy);

  const toNum = (str) => Number(String(str).replace(/[^0-9.]/g, ''));
  const toPriceStr = (num) => `$${num}`;

  switch (sortBy) {
    case 'priceHigh':
      state.curListings.sort((a, b) => {
        return toNum(b.price) - toNum(a.price);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        price: toPriceStr(toNum(item.price)),
      }));
      break;
    case 'priceLow':
    default:
      state.curListings.sort((a, b) => {
        return toNum(a.price) - toNum(b.price);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        price: toPriceStr(toNum(item.price)),
      }));
      break;
    case 'ratingLow':
      state.curListings.sort((a, b) => {
        return Number(a.rating_score) - Number(b.rating_score);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        rating_score: String(Number(item.rating_score)),
      }));
      break;
    case 'ratingHigh':
      state.curListings.sort((a, b) => {
        return Number(b.rating_score) - Number(a.rating_score);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        rating_score: String(Number(item.rating_score)),
      }));
      break;
    case 'ratingMost':
      state.curListings.sort((a, b) => {
        return Number(b.rating_number) - Number(a.rating_number);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        rating_number: String(Number(item.rating_number)),
      }));
      break;
    case 'ratingLeast':
      state.curListings.sort((a, b) => {
        return Number(a.rating_number) - Number(b.rating_number);
      });
      state.curListings = state.curListings.map((item) => ({
        ...item,
        rating_number: String(Number(item.rating_number)),
      }));
      break;
  }

  console.log('sortListings - finished sorting');
}

export function renderListings() {
  console.log('renderListings - rendering listings to the table');

  const table = document.getElementById('listingsTable');
  if (!table) {
    console.error('Table not found');
    return;
  }

  let tbody = table.querySelector('tbody');
  if (!tbody) {
    tbody = document.createElement('tbody');
    table.appendChild(tbody);
  }

  tbody.innerHTML = '';

  sortListings();

  let html = '';
  let idx = 0;
  state.curListings.forEach((listing) => {
    const imgSrc = safeHttpUrlForAttr(listing.imageURL) || 'https://placehold.co/50';
    const rowUrl = safeHttpUrlForAttr(listing.url);
    const dataUrl = rowUrl ? escapeHtml(rowUrl) : '';
    html += `<tr id="listingRow${idx}" class="listingRow" data-listing-url="${dataUrl}">`;
    html += `<td><img class="tableImages" src="${escapeHtml(imgSrc)}"></td>`;
    html += `<td class="tableTitleCol">`;
    html += `<p>`;
    html += `<b>${escapeHtml(listing.title)}</b>`;
    html += `<br>`;
    html += `${escapeHtml(listing.subtitle)}`;
    html += `</p>`;
    html += `</td>`;
    html += `<td>${escapeHtml(listing.price)}</td>`;
    html += `<td>${escapeHtml(listing.rating_score)}</td>`;
    html += `<td>${escapeHtml(listing.rating_number)}</td>`;
    html += `</tr>`;

    idx++;
  });

  tbody.innerHTML = html;

  document.querySelectorAll('.listingRow').forEach((row) => {
    row.addEventListener('click', () => {
      gotoListing(row.dataset.listingUrl);
    });
  });

  console.log('renderListings - rendered', state.curListings.length, 'listings');
}

/** Register chrome.runtime message handler for background → side panel updates. */
export function setupListingsMessageListener() {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    console.log('Sidepanel received message:', message.type, message);

    if (message.type === 'UPDATE_PANEL') {
      ABNB_SORTER_DEBUG && console.log('Received listings data:', message.payload);
      console.log('Payload is array?', Array.isArray(message.payload));
      console.log('Payload length:', message.payload?.length);

      if (message.payload && Array.isArray(message.payload)) {
        console.log('Updating listings with', message.payload.length, 'items');
        updateListings(message.payload.map(normalizeListingFromApi));
      } else {
        console.error('Invalid payload:', message.payload);
      }

      sendResponse({ success: true });
    }

    return true;
  });
}
