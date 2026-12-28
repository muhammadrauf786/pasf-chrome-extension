// PASF Extractor — background.js (Simple Polling Worker with State Countdown)

const BACKEND_URL = "http://localhost:5002";
let workerId = "PASF_Worker_unknown";
let researchActive = false;
let researchTabId = null;
let currentKeyword = "";
let lastActivity = Date.now();
let pollInterval = null;

// Countdown State
let nextPollCountdown = 5;
let cooldownCountdown = 0;

// Initialize Worker ID
chrome.storage.local.get(['worker_id'], (result) => {
  if (result.worker_id) {
    workerId = result.worker_id;
  } else {
    const randStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    workerId = `PASF_Worker_${randStr}`;
    chrome.storage.local.set({ worker_id: workerId });
  }
  console.log(`Worker ID initialized: ${workerId}`);
  startPolling();
});

function updateDynamicIcon() {
  try {
    const canvas = new OffscreenCanvas(32, 32);
    const ctx = canvas.getContext('2d');

    let color = '#70757a'; // Gray (Idle)
    let text = 'POLL';
    if (researchActive) {
      color = '#34a853'; // Green
      text = 'ACT';
    } else if (cooldownCountdown > 0) {
      color = '#fbbc04'; // Orange
      text = `${cooldownCountdown}s`;
    } else if (nextPollCountdown > 0) {
      color = '#1a73e8'; // Blue
      text = `${nextPollCountdown}s`;
    }

    // Draw background circle
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(16, 16, 15, 0, 2 * Math.PI);
    ctx.fill();

    // Draw white text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 16, 16);

    const imageData = ctx.getImageData(0, 0, 32, 32);
    chrome.action.setIcon({ imageData: { "32": imageData } }).catch(() => {});
    
    // Clear badge text to ensure only the icon is visible
    chrome.action.setBadgeText({ text: "" }).catch(() => {});
  } catch (e) {
    console.error("Error updating icon: ", e);
  }
}

function startPolling() {
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(() => {
    if (researchActive) {
      nextPollCountdown = 5;
      cooldownCountdown = 0;
      updateDynamicIcon();
      return; // Do nothing while aggregating
    }

    if (cooldownCountdown > 0) {
      cooldownCountdown--;
      if (cooldownCountdown === 0) {
        nextPollCountdown = 5;
      }
      updateDynamicIcon();
      return;
    }

    if (nextPollCountdown > 0) {
      nextPollCountdown--;
      if (nextPollCountdown === 0) {
        pollBackend();
      }
      updateDynamicIcon();
    }
  }, 1000);
}

// ─── Resource Blocking ───────────────────────────────
const BLOCK_RULE_ID = 1;

function setResourceBlocking(enable) {
  if (enable) {
    chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [BLOCK_RULE_ID],
      addRules: [{
        id: BLOCK_RULE_ID,
        priority: 1,
        action: { type: 'block' },
        condition: {
          urlFilter: "*",
          resourceTypes: ['image', 'stylesheet', 'font', 'media']
        }
      }]
    }).then(() => {
      console.log("Resource blocking rules enabled successfully.");
    }).catch(err => {
      console.error("Failed to enable resource blocking rules:", err);
    });
  } else {
    chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [BLOCK_RULE_ID]
    }).then(() => {
      console.log("Resource blocking rules disabled successfully.");
    }).catch(err => {
      console.error("Failed to disable resource blocking rules:", err);
    });
  }
}

async function pollBackend() {
  if (researchActive) return;

  try {
    const res = await fetch(`${BACKEND_URL}/api/get-keyword?worker_id=${workerId}`);
    const data = await res.json();

    if (data.status === "success" && data.keyword) {
      console.log(`Received task: "${data.keyword}"`);
      currentKeyword = data.keyword;
      researchActive = true;
      lastActivity = Date.now();
      
      // Start timeout watchdog (60s)
      chrome.alarms.create('watchdog', { delayInMinutes: 1.0 });

      // Enable resource blocking to load page faster
      setResourceBlocking(true);
      
      updateDynamicIcon();

      // Open tab
      const url = `https://www.google.com/search?q=${encodeURIComponent(currentKeyword)}&hl=en-GB`;
      chrome.tabs.create({ url, active: false }, tab => {
        if (chrome.runtime.lastError) {
          console.error(`Failed to create tab: ${chrome.runtime.lastError.message}`);
          cleanupAndReset();
          return;
        }
        researchTabId = tab.id;
      });
    } else {
      // No keywords, reset countdown to poll again in 5s
      nextPollCountdown = 5;
      updateDynamicIcon();
    }
  } catch (err) {
    // Fail, retry in 5s
    nextPollCountdown = 5;
    updateDynamicIcon();
  }
}

function cleanupAndReset() {
  researchActive = false;
  currentKeyword = "";
  chrome.alarms.clear('watchdog');
  if (researchTabId) {
    const tempId = researchTabId;
    researchTabId = null;
    chrome.tabs.remove(tempId).catch(() => {});
  }
  // Disable resource blocking when idle
  setResourceBlocking(false);
  // Set a cooldown of 3s before starting next poll countdown
  cooldownCountdown = 3;
  updateDynamicIcon();
}

// Watchdog alarm
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'watchdog') {
    console.warn(`Watchdog timed out on keyword: ${currentKeyword}`);
    cleanupAndReset();
  }
});

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveData') {
    const { query, pasf, paa, aio } = request.payload;
    
    fetch(`${BACKEND_URL}/api/save-pasf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: query,
        pasf: pasf.map(i => i.keyword),
        paa: paa.map(i => i.question),
        aio: aio,
        worker_id: workerId
      })
    })
    .then(res => res.json())
    .then(apiRes => {
      console.log(`Relayed scraped data to API for "${query}"`);
      sendResponse({ success: true });
    })
    .catch(err => {
      console.error(`Failed to relay data: ${err.message}`);
      sendResponse({ success: false });
    });
    return true; 
  }

  if (request.action === 'pageScraped') {
    console.log(`Finished aggregating: ${currentKeyword}`);
    setTimeout(() => {
      cleanupAndReset();
    }, 3000); 
    sendResponse({ success: true });
    return true;
  }
  
  if (request.action === 'getWorkerState') {
    sendResponse({
      workerId,
      researchActive,
      currentKeyword,
      nextPollCountdown,
      cooldownCountdown
    });
    return true;
  }
});

// Trigger aggregate when tab is fully loaded
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!researchActive || tabId !== researchTabId) return;
  if (changeInfo.status === 'complete') {
    setTimeout(() => {
      if (researchTabId === tabId) {
        chrome.tabs.sendMessage(tabId, { action: 'scrapeForResearch' }, response => {
          if (chrome.runtime.lastError) {
            console.warn(`Initial aggregate send failed, retrying in 3s...`);
            setTimeout(() => {
              if (researchTabId === tabId) {
                chrome.tabs.sendMessage(tabId, { action: 'scrapeForResearch' }).catch(() => {});
              }
            }, 3000);
          }
        });
      }
    }, 2500);
  }
});
