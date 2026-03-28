import {
  ABNB_SORTER_DEBUG,
  initState,
  saveListings,
  clearListings,
  updateListingsOne,
  updateListingsAll,
  renderListings,
  setupListingsMessageListener,
} from './listings.js';
import { setupTabNavigation } from './tabs.js';

console.log('Sidepanel script loaded');

setupListingsMessageListener();
initState();
setupTabNavigation();

const collectBtn = document.getElementById('collectBtn');
if (collectBtn) {
  collectBtn.addEventListener('click', () => {
    updateListingsOne();
  });
}

const collectAllBtn = document.getElementById('collectAllBtn');
if (collectAllBtn) {
  collectAllBtn.addEventListener('click', () => {
    updateListingsAll();
  });
}

const saveBtn = document.getElementById('saveBtn');
if (saveBtn) {
  saveBtn.addEventListener('click', () => {
    saveListings();
  });
}

const clearBtn = document.getElementById('clearBtn');
if (clearBtn) {
  clearBtn.addEventListener('click', () => {
    clearListings();
  });
}

const listingsSortByDropdown = document.getElementById('listingsSortByDropdown');
if (listingsSortByDropdown) {
  listingsSortByDropdown.addEventListener('change', () => {
    renderListings();
  });
}

ABNB_SORTER_DEBUG && console.log('Sidepanel wiring complete');
