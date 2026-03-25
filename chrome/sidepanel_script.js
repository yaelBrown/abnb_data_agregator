console.log("Sidepanel script loaded");

// Debug? 
const abnbSorterDebug = true

// State
let state = {
  curURL: "",
  curCity: "",
  curListings: [],
  savedListings: []
}

// Initialize plugin state
const initState = () => {
  // Get the actual tab URL (not the extension URL)
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (tabs[0] && tabs[0].url) {
      const tabURL = tabs[0].url;
      const newState = { ...state }
      newState.curCity = urlToCityname(tabURL)
      newState.curURL = tabURL

      state = { ...newState }
      abnbSorterDebug && console.log('Initialized state:', state)
      console.log(state)
      // Update the city name display
      const cityNameEl = document.getElementById('citynameOfListings');
      if (cityNameEl) {
        cityNameEl.textContent = state.curCity;
      }
    } else {
      abnbSorterDebug && console.log('Could not get tab URL, using default');
      const newState = { ...state }
      newState.curCity = "City"
      newState.curURL = ""
      state = { ...newState }
    }
  });
}

// Table javascript logic
const changeTab = (evt, tabName) => {
  const tabcontent = document.querySelectorAll('.tabcontent');
  const tablinks = document.querySelectorAll('.tablinks');

  tabcontent.forEach(content => {
    content.style.display = 'none';
  });

  tablinks.forEach(link => {
    link.classList.remove('active');
  });

  document.getElementById(tabName).style.display = 'block';
  evt.currentTarget.classList.add('active');
};

// Helpers
const urlToCityname = (url) => {
  try {
    return decodeURIComponent(
      url.split("/")[4]
        .replaceAll("--", ", ")
        .replaceAll("-", " ")
        .replaceAll("~", "-")
    );
  } catch {
    console.log({ url, msg: "No city name detected? Maybe developing the app locally or not on the abnb website?" })
    return "City"
  }
}

const updateNameAndCount = () => {
  document.getElementById('noOfListings').textContent = state.curListings.length;
  document.getElementById('citynameOfListings').textContent = state.curCity;
}









const saveListings = () => {
  // Save: 
  // URL
  // Listings
  // City Name
  // Datetime
  console.log("saveListings");
}

// Button Group Methods
const clearListings = () => {
  state.curListings = [];
  updateNameAndCount();
  renderListings();

  console.log("clearListings");
}

const loadListings = () => {
  // Clear State
  // Add listings to state
  // Update Page
  console.log("loadListings");
}

const deleteListings = () => {
  // Remove saved listing from localstorage
  console.log("deleteListings");
}

const deleteListingsAll = () => {
  // Remove all saved listings from LocalStorage
  console.log("deleteListingsAll");
}








// This function runs in the Airbnb page context (not in sidepanel context)
const scrapeListingsFromPage = () => {
  console.log("scrapeListingsFromPage - scraping listings from the Airbnb page");
  const cards = document.querySelectorAll('[data-testid="card-container"]');
  const out = [];

  cards.forEach(card => {
    const title = card.querySelector('[data-testid="listing-card-title"]')?.innerText.trim() || "";
    const subtitle = card.querySelectorAll('[data-testid="listing-card-subtitle"]')[1]?.querySelector('[data-testid="listing-card-name"]')?.innerText.trim() || "";
    const price = card.querySelector('[data-testid="price-availability-row"] span[aria-label]')?.innerText.trim() || "";
    const url = card.querySelector('a')?.href || "";
    const imageURL = card.querySelectorAll('img')[1]?.src || "";
    const rating = card.querySelectorAll('span[aria-hidden]')[2]?.innerText.trim() || "";

    const match = rating.match(/([\d.]+)\s*\((\d+)\)/);

    const rating_score = match ? match[1] : "";
    const rating_number = match ? match[2] : "";

    out.push({
      title,
      subtitle,
      price,
      url,
      rating,
      imageURL,
      rating_score,
      rating_number
    });
  });

  return out; // This gets returned to the sidepanel script
}

const updateListingsOne = () => {
  console.log("updateListingsOne - scraping directly from sidepanel");

  // Get active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) {
      console.error("No active tab found");
      return;
    }

    const tabId = tabs[0].id;
    const tabUrl = tabs[0].url;

    // Check if we're on an Airbnb search page
    if (!tabUrl.includes('airbnb.com/s/')) {
      console.error("Not on an Airbnb search results page:", tabUrl);
      return;
    }

    // Execute script directly in the Airbnb page to scrape listings
    console.log("updateListingsOne - executing script directly in the Airbnb page to scrape listings");
    chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: scrapeListingsFromPage
    }, (results) => {
      if (chrome.runtime.lastError) {
        console.error("Error executing script:", chrome.runtime.lastError);
        return;
      }

      if (results && results[0] && results[0].result) {
        const listings = results[0].result;
        console.log("Scraped listings:", listings.length);

        // Update the sidepanel directly - no background.js needed!
        updateListings(listings);
      }
    });
  });
}






const collectAllHelper = async () => {
  console.log("collectAllHelper - scraping all listings", window.location.href);
  let nextBtn = document.querySelector('a[aria-label="Next"]');
  console.log("collectAllHelper - scraping all listings", { nextBtn });

  // Copied code since extension context does not work in page context. 
  const _scrapeListingsHelper = () => {
    console.log("scrapeListingsFromPage - scraping listings from the Airbnb page");
    const cards = document.querySelectorAll('[data-testid="card-container"]');
    const out = [];

    cards.forEach(card => {
      const title = card.querySelector('[data-testid="listing-card-title"]')?.innerText.trim() || "";
      const subtitle = card.querySelectorAll('[data-testid="listing-card-subtitle"]')[1]?.querySelector('[data-testid="listing-card-name"]')?.innerText.trim() || "";
      const price = card.querySelector('[data-testid="price-availability-row"] span[aria-label]')?.innerText.trim() || "";
      const url = card.querySelector('a')?.href || "";
      const imageURL = card.querySelectorAll('img')[1]?.src || "";
      const rating = card.querySelectorAll('span[aria-hidden]')[2]?.innerText.trim() || "";

      const match = rating.match(/([\d.]+)\s*\((\d+)\)/);

      const rating_score = match ? match[1] : "";
      const rating_number = match ? match[2] : "";

      out.push({
        title,
        subtitle,
        price,
        url,
        rating,
        imageURL,
        rating_score,
        rating_number
      });
    });

    return out; // This gets returned to the sidepanel script
  }

  const _waitForPageChange = async () => {
    const firstCard = document.querySelector('[data-testid="card-container"] img');
    if (!firstCard) return;

    const oldSrc = firstCard.src;

    return new Promise((resolve, reject) => {
      const start = Date.now();

      const check = () => {
        newCard = document.querySelector('[data-testid="card-container"] img');
        if (newCard && newCard.src !== oldSrc) return resolve();

        if (Date.now() - start > 10000)
          return reject(new Error("Pagination timeout"));

        requestAnimationFrame(check);
      };
      check();
    });
  };

  const out = [];
  console.log({
    "nextBtn": nextBtn,
    "nextBtn.disabled": nextBtn.disabled,
  });
  let cnt = 1
  while (true) {
    console.log("collectAllHelper - scraping page", cnt);
    let listings = _scrapeListingsHelper();

    // Deduplicate + update state
    out.push(...listings);

    // Requery nextBtn
    nextBtn = document.querySelector('a[aria-label="Next"]');
    // Find the next button

    if (!nextBtn || nextBtn.disabled) break;

    // Click next button
    nextBtn.click();

    // WAIT for new listings to load after 100ms
    await new Promise(resolve => setTimeout(resolve, 1000));
    await _waitForPageChange();
    
    cnt++;
  }
  return out;
}

const execInTab = async (tabId, func) => {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript(
      { target: { tabId }, func },
      (results) => {
        if (chrome.runtime.lastError)
          return reject(chrome.runtime.lastError);
        console.log("Done... resolving")
        resolve(results[0].result);
      }
    );
  });
}

const updateListingsAll = async () => {
  console.log("updateListingsAll - scraping all listings");

  // 1. Get active tab with await — NOT with callbacks
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];

  if (!tab) {
    console.error("No active tab found");
    return;
  }

  if (!tab.url.includes("airbnb.com/s/")) {
    console.error("Not on an Airbnb search results page:", tab.url);
    return;
  }

  console.log("updateListingsAll - Found tab", { tabId: tab.id, tabUrl: tab.url });

  // 2. Execute helper inside the tab
  let data;
  try {
    data = await execInTab(tab.id, collectAllHelper);
  } catch (err) {
    console.error("Error executing script:", err);
    return;
  }

  console.log("Scrape returned", data);

  // 3. Dedupe
  try {
    state.curListings = [
      ...new Map(
        [...state.curListings, ...data].map(item => [item.url, item])
      ).values()
    ];
  } catch (err) {
    console.error("Error deduplicating:", err);
    return;
  }

  // 4. Render listings and update name and count
  renderListings();
  updateNameAndCount();

  console.log("Scrape complete", { count: data.length });
};






// Function to update listings in state and render to page
const updateListings = (newListings) => {
  console.log("updateListings - updating listings in state and rendering to page");
  // Add new listings to state (avoid duplicates)
  const existingUrls = new Set(state.curListings.map(l => l.url));
  const uniqueNewListings = newListings.filter(l => !existingUrls.has(l.url));

  state.curListings = [...state.curListings, ...uniqueNewListings];

  // Update the count and city name display
  updateNameAndCount();

  // Render listings to table
  renderListings();

  abnbSorterDebug && console.log('Updated listings:', state.curListings);
}

// Function to render listings to the table
const renderListings = () => {
  console.log("renderListings - rendering listings to the table");

  // Get the table element
  const table = document.getElementById('listingsTable');
  if (!table) {
    console.error("Table not found");
    return;
  }

  // Get or create tbody element
  let tbody = table.querySelector('tbody');
  if (!tbody) {
    tbody = document.createElement('tbody');
    table.appendChild(tbody);
  }

  // Clear existing data rows (keep thead intact)
  tbody.innerHTML = '';

  // Sort listings
  sortListings();

  let html = "";
  /*  
    Reference HTML:
    
    <tr>
      <td><img class="tableImages" src="https://a0.muscache.com/im/pictures/miso/Hosting-26472667/original/1ed1ebf1-122e-4f3d-aa5d-0805d1ae919b.jpeg?im_w=320"></td>
      <td class="tableTitleCol">
      <p>
        <b>Listing Title</b>
        <br>
        Subtitle bold-title subtitle
      </p>
      </td>
      <td>$423.99</td>
      <td>4.93</td>
      <td>73</td>
    </tr>
  */

  let idx = 0;
  // Create rows for each listing
  state.curListings.forEach(listing => {
    html += `<tr id="listingRow${idx}" class="listingRow" data-listing-url="${listing.url}">`
    html += `<td><img class="tableImages" src="${listing.imageURL || 'https://placehold.co/50'}"></td>`
    html += `<td class="tableTitleCol">`
    html += `<p>`
    html += `<b>${listing.title}</b>`
    html += `<br>`
    html += `${listing.subtitle}`
    html += `</p>`
    html += `</td>`
    html += `<td>${listing.price}</td>`
    html += `<td>${listing.rating_score}</td>`
    html += `<td>${listing.rating_number}</td>`
    html += `</tr>`

    idx++;
  });

  // Add the html to the page
  tbody.innerHTML = html;

  // Add event handlers to the rows
  document.querySelectorAll('.listingRow').forEach(row => {
    row.addEventListener('click', () => {
      gotoListing(row.dataset.listingUrl);
    });
  });

  console.log("renderListings - html:", html);
  console.log("renderListings - rendered", state.curListings.length, "listings");
};

// Message listener to receive data from background.js
chrome.runtime.onMessage.addListener((message, sendResponse) => {
  console.log("Sidepanel received message:", message.type, message);

  if (message.type === "UPDATE_PANEL") {
    abnbSorterDebug && console.log('Received listings data:', message.payload);
    console.log('Payload is array?', Array.isArray(message.payload));
    console.log('Payload length:', message.payload?.length);

    if (message.payload && Array.isArray(message.payload)) {
      console.log("Updating listings with", message.payload.length, "items");
      updateListings(message.payload);
    } else {
      console.error("Invalid payload:", message.payload);
    }

    // Optional: send response back if needed
    sendResponse({ success: true });
  }

  // Return true to indicate we will send a response asynchronously
  return true;
});

// Function to sort listings
const sortListings = () => {
  const sortBySelect = document.getElementById('listingsSortByDropdown');
  if (!sortBySelect) return;
  const sortBy = sortBySelect.value;

  console.log("sortListings - sorting listings by:", sortBy);

  const toNum = str => Number(str.replace(/[^0-9.]/g, ""));
  const toPriceStr = num => `$${num}`;

  switch (sortBy) {
    case 'priceHigh':
      state.curListings.sort((a, b) => {
        return toNum(b.price) - toNum(a.price);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        price: toPriceStr(toNum(item.price))
      }));
      break;
    case 'priceLow':
    default:
      state.curListings.sort((a, b) => {
        return toNum(a.price) - toNum(b.price);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        price: toPriceStr(toNum(item.price))
      }));
      break;
    case 'ratingLow':
      state.curListings.sort((a, b) => {
        return Number(a.rating_score) - Number(b.rating_score);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        rating_score: String(Number(item.rating_score))
      }));
      break;
    case 'ratingHigh':
      state.curListings.sort((a, b) => {
        return Number(b.rating_score) - Number(a.rating_score);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        rating_score: String(Number(item.rating_score))
      }));
      break;
    case 'ratingMost':
      state.curListings.sort((a, b) => {
        return Number(b.rating_number) - Number(a.rating_number);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        rating_number: String(Number(item.rating_number))
      }));
      break;
    case 'ratingLeast':
      state.curListings.sort((a, b) => {
        return Number(a.rating_number) - Number(b.rating_number);
      });
      state.curListings = state.curListings.map(item => ({
        ...item,
        rating_number: String(Number(item.rating_number))
      }));
      break;
  }

  console.log("sortListings - finished sorting");
};

// OnClick goto listing
const gotoListing = (url) => {
  console.log("gotoListing - going to listing:", url);
  window.open(url, '_blank');
}
















// Init state
initState();

// Add javascript for changing tabs logic
const tabs = document.querySelectorAll('.tablinks');
tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    changeTab({ currentTarget: tab }, tab.id.replace('Btn', 'Tab'));
  });
});

// Add event listener for Collect button
const collectBtn = document.getElementById('collectBtn');
if (collectBtn) {
  collectBtn.addEventListener('click', () => {
    updateListingsOne();
  });
}

// Add event listener for CollectAll button
const collectAllBtn = document.getElementById('collectAllBtn');
if (collectAllBtn) {
  collectAllBtn.addEventListener('click', () => {
    updateListingsAll();
  });
}

// Add event listener for Save button
const saveBtn = document.getElementById('saveBtn');
if (saveBtn) {
  saveBtn.addEventListener('click', () => {
    saveListings();
  });
}

// Add event listener for Clear button
const clearBtn = document.getElementById('clearBtn');
if (clearBtn) {
  clearBtn.addEventListener('click', () => {
    clearListings();
  });
}

// Add event listener for Sort by dropdown
const listingsSortByDropdown = document.getElementById('listingsSortByDropdown');
if (listingsSortByDropdown) {
  listingsSortByDropdown.addEventListener('change', () => {
    renderListings();
  });
}

console.log("Sidepanel script loaded");