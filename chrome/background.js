// Set Side Panel behavior on install
chrome.runtime.onInstalled.addListener(() => {
    setupHelper();
});

// Also set on startup (in case extension was already installed)
chrome.runtime.onStartup.addListener(() => {
    setupHelper();
});

// Helper method for onStartup and onInstalled
const setupHelper = () => {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
}

// Handler: Sending a message from content.js to sidepanel js
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    
    // Test connection - wake up service worker
    if (msg.type === "TEST_CONNECTION") {
        console.log("Test connection received - background script is active!");
        sendResponse({ status: "active" });
        return true;
    }
    
    if (msg.type === "LISTINGS_DATA") {
        console.log("Forwarding LISTINGS_DATA to sidepanel, payload length:", msg.payload?.length);
        
        // Respond to content script immediately
        sendResponse({ success: true });
        
        // Send message to sidepanel (async operation - don't wait for response)
        chrome.runtime.sendMessage({
            type: "UPDATE_PANEL",
            payload: msg.payload
        }).then(() => {
            console.log("Message sent to sidepanel successfully");
        }).catch((error) => {
            console.error("Error sending message to sidepanel:", error);
            // If sidepanel isn't open/listening, that's okay - message will be lost
            // This is expected behavior if sidepanel isn't open
        });
        
        return true; // Keep the message channel open
    }
    
    // Handle request for tab URL from content script
    if (msg.type === "GET_TAB_URL") {
        // sender.tab contains the tab info when message comes from content script
        if (sender.tab && sender.tab.url) {
            sendResponse({ url: sender.tab.url });
        } else {
            // Fallback: query active tab
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                if (tabs[0] && tabs[0].url) {
                    sendResponse({ url: tabs[0].url });
                } else {
                    sendResponse({ url: null });
                }
            });
            return true; // Indicates async response
        }
    }
    
    // Return false if we didn't handle the message
    return false;
});
  