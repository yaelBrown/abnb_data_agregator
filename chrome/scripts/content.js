/* 
  This file is not really used. 
*/
console.log("content.js loaded on:", window.location.href);





// // Test: Wake up background script on load
// chrome.runtime.sendMessage({ type: "TEST_CONNECTION" }, (response) => {
//   if (chrome.runtime.lastError) {
//     console.error("Background script not responding:", chrome.runtime.lastError);
//   } else {
//     console.log("Background script is active and responding");
//   }
// });

// // Helper function to scrape listings from the page
// const scrapeListingsHelper = () => {
//   const cards = document.querySelectorAll('[data-testid="card-container"]')
//   const out = []

//   cards.forEach(card => {
//     const title = card.querySelector('[data-testid="listing-card-title"]')?.innerText.trim() || ""; // test and get listing-card-title
//     const subtitle = card.querySelectorAll('[data-testid="listing-card-subtitle"]')[1].querySelector('[data-testid="listing-card-name"]')?.innerText.trim() || ""; // test and get subtitle
//     const price = card.querySelector('[data-testid="price-availability-row"] span[aria-label]')?.innerText.trim() || "";
//     const url = card.querySelector('a')?.href || ""; // have to target anchor tag with this, needs to be tested as well
//     const rating = card.querySelectorAll('span[aria-hidden]')[2].innerText.trim() || ""; // Test and get this, also may need to do string manip to get just rating and quantity
//     const imageURL = card.querySelectorAll('img')[1]?.src || "";

//     const match = rating.match(/([\d.]+)\s*\((\d+)\)/);

//     const rating_score = match ? match[1] : "";
//     const rating_number = match ? match[2] : "";

//     out.push({
//       title,
//       subtitle,
//       price,
//       url,
//       rating,
//       imageURL,
//       rating_score,
//       rating_number
//     })
//   })

//   return out;
// }

// const collectOneHelper = () => {
//   const data = scrapeListingsHelper();

//   console.log("Sending LISTINGS_DATA to background, data length:", data.length);
//   chrome.runtime.sendMessage({ type: "LISTINGS_DATA", payload: data }, (response) => {
//     if (chrome.runtime.lastError) {
//       console.error("Error sending message:", chrome.runtime.lastError);
//     } else {
//       console.log("Message sent successfully, response:", response);
//     }
//   });
// }

// const collectAllHelper = () => {
//   const nextBtn = document.querySelector('a[aria-label="Next"]');

//   if (!nextBtn || nextBtn.disabled) {
//     console.log("No more pages.");
//     return;
//   }

//   nextBtn.click();

//   // Wait for listings container to settle
//   waitForStableDOM('[data-testid="results"]', () => {
//     console.log("Listings loaded.");
//     scrapeListings();
//   });
// }

// // Listen for messages from sidepanel to trigger scraping
// chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
//   if (message.type === "COLLECT_LISTINGS") {
//     console.log("Collect listings requested");
//     scrapeListings();
//     sendResponse({ success: true });
//   }
//   return true;
// });

