/** @type {boolean} */
export const ABNB_SORTER_DEBUG = true;

/** Shared side panel state (mutate properties; do not reassign this object). */
export const state = {
  curURL: '',
  curCity: '',
  curListings: [],
  savedListings: [],
};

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

/** Runs inside the Airbnb page (injected); must stay self-contained. */
export function scrapeListingsFromPage() {
  console.log('scrapeListingsFromPage - scraping listings from the Airbnb page');
  const cards = document.querySelectorAll('[data-testid="card-container"]');
  const out = [];

  cards.forEach((card) => {
    const title =
      card.querySelector('[data-testid="listing-card-title"]')?.innerText.trim() || '';
    const subtitle =
      card.querySelectorAll('[data-testid="listing-card-subtitle"]')[1]
        ?.querySelector('[data-testid="listing-card-name"]')
        ?.innerText.trim() || '';
    const price =
      card.querySelector('[data-testid="price-availability-row"] span[aria-label]')?.innerText.trim() ||
      '';
    const url = card.querySelector('a')?.href || '';
    const imageURL = card.querySelectorAll('img')[1]?.src || '';
    const rating = card.querySelectorAll('span[aria-hidden]')[2]?.innerText.trim() || '';

    const match = rating.match(/([\d.]+)\s*\((\d+)\)/);

    const rating_score = match ? match[1] : '';
    const rating_number = match ? match[2] : '';

    out.push({
      title,
      subtitle,
      price,
      url,
      rating,
      imageURL,
      rating_score,
      rating_number,
    });
  });

  return out;
}

export function updateListingsOne() {
  console.log('updateListingsOne - scraping directly from sidepanel');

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

    console.log('updateListingsOne - executing script directly in the Airbnb page to scrape listings');
    chrome.scripting.executeScript(
      {
        target: { tabId: tabId },
        func: scrapeListingsFromPage,
      },
      (results) => {
        if (chrome.runtime.lastError) {
          console.error('Error executing script:', chrome.runtime.lastError);
          return;
        }

        if (results && results[0] && results[0].result) {
          const listings = results[0].result;
          console.log('Scraped listings:', listings.length);
          updateListings(listings);
        }
      }
    );
  });
}

/** Runs inside the Airbnb page (injected); must stay self-contained. */
export async function collectAllHelper() {
  console.log('collectAllHelper - scraping all listings', window.location.href);
  let nextBtn = document.querySelector('a[aria-label="Next"]');
  console.log('collectAllHelper - scraping all listings', { nextBtn });

  const _scrapeListingsHelper = () => {
    console.log('scrapeListingsFromPage - scraping listings from the Airbnb page');
    const cards = document.querySelectorAll('[data-testid="card-container"]');
    const out = [];

    cards.forEach((card) => {
      const title =
        card.querySelector('[data-testid="listing-card-title"]')?.innerText.trim() || '';
      const subtitle =
        card.querySelectorAll('[data-testid="listing-card-subtitle"]')[1]
          ?.querySelector('[data-testid="listing-card-name"]')
          ?.innerText.trim() || '';
      const price =
        card.querySelector('[data-testid="price-availability-row"] span[aria-label]')?.innerText.trim() ||
        '';
      const url = card.querySelector('a')?.href || '';
      const imageURL = card.querySelectorAll('img')[1]?.src || '';
      const rating = card.querySelectorAll('span[aria-hidden]')[2]?.innerText.trim() || '';

      const match = rating.match(/([\d.]+)\s*\((\d+)\)/);

      const rating_score = match ? match[1] : '';
      const rating_number = match ? match[2] : '';

      out.push({
        title,
        subtitle,
        price,
        url,
        rating,
        imageURL,
        rating_score,
        rating_number,
      });
    });

    return out;
  };

  const _waitForPageChange = async () => {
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

  const out = [];
  console.log({
    nextBtn: nextBtn,
    'nextBtn.disabled': nextBtn?.disabled,
  });
  let cnt = 1;
  while (true) {
    console.log('collectAllHelper - scraping page', cnt);
    const listings = _scrapeListingsHelper();

    out.push(...listings);

    nextBtn = document.querySelector('a[aria-label="Next"]');

    if (!nextBtn || nextBtn.disabled) break;

    nextBtn.click();

    await new Promise((resolve) => setTimeout(resolve, 1000));
    await _waitForPageChange();

    cnt++;
  }
  return out;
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
  console.log('updateListingsAll - scraping all listings');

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

  let data;
  try {
    data = await execInTab(tab.id, collectAllHelper);
  } catch (err) {
    console.error('Error executing script:', err);
    return;
  }

  console.log('Scrape returned', data);

  try {
    state.curListings = [
      ...new Map([...state.curListings, ...data].map((item) => [item.url, item])).values(),
    ];
  } catch (err) {
    console.error('Error deduplicating:', err);
    return;
  }

  renderListings();
  updateNameAndCount();

  console.log('Scrape complete', { count: data.length });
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
  window.open(url, '_blank');
}

export function sortListings() {
  const sortBySelect = document.getElementById('listingsSortByDropdown');
  if (!sortBySelect) return;
  const sortBy = sortBySelect.value;

  console.log('sortListings - sorting listings by:', sortBy);

  const toNum = (str) => Number(str.replace(/[^0-9.]/g, ''));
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
    html += `<tr id="listingRow${idx}" class="listingRow" data-listing-url="${listing.url}">`;
    html += `<td><img class="tableImages" src="${listing.imageURL || 'https://placehold.co/50'}"></td>`;
    html += `<td class="tableTitleCol">`;
    html += `<p>`;
    html += `<b>${listing.title}</b>`;
    html += `<br>`;
    html += `${listing.subtitle}`;
    html += `</p>`;
    html += `</td>`;
    html += `<td>${listing.price}</td>`;
    html += `<td>${listing.rating_score}</td>`;
    html += `<td>${listing.rating_number}</td>`;
    html += `</tr>`;

    idx++;
  });

  tbody.innerHTML = html;

  document.querySelectorAll('.listingRow').forEach((row) => {
    row.addEventListener('click', () => {
      gotoListing(row.dataset.listingUrl);
    });
  });

  console.log('renderListings - html:', html);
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
        updateListings(message.payload);
      } else {
        console.error('Invalid payload:', message.payload);
      }

      sendResponse({ success: true });
    }

    return true;
  });
}
