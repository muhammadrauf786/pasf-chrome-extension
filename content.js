// PASF Extractor — content.js (Simple Polling Worker UI with Timer Display)

(function () {
  'use strict';

  // Prevent double injection
  if (document.getElementById('pasf-status-widget')) return;

  const state = {
    query: getMainQuery(),
    pasf: [],
    paa: [],
    aio: { text: '', url: '' },
    workerId: 'Loading...',
    statusText: 'Initializing...'
  };

  let localStatusOverride = null;

  function getMainQuery() {
    const el = document.querySelector('textarea[name="q"], input[name="q"]');
    if (el && el.value) return el.value.trim();
    const url = new URL(window.location.href);
    return url.searchParams.get('q') || document.title.replace(' - Google Search', '').trim();
  }

  // --- aggregating Rules ---
  function extractPASF() {
    const keywords = new Set();
    let nodes = document.querySelectorAll("div.g div .rc div div[id^='eobd'] div, div.g div[jsname='d3PE6e'] div[data-ved]");
    nodes.forEach(n => { if (n.textContent.trim()) keywords.add(n.textContent.trim()); });

    document.querySelectorAll('.B2VR9.CJHX3e').forEach(el => {
      const t = el.querySelector('.wyccme');
      if (t && t.innerText.trim()) keywords.add(t.innerText.trim());
    });

    const relSelectors = [
      '._e4b a:not([target="_blank"])',
      '#extrares .brs_col a:not([target="_blank"])',
      '#botstuff .EIaa9b a:not([target="_blank"])',
      '[jsname=xQjRM] .EIaa9b a:not([target="_blank"])',
      '#botstuff .brs_col a:not([target="_blank"])',
      '#botstuff #bzMwOe a span',
      '#botstuff #bzMwOe a .s75CSd',
      '#extrares #bres a.F3dFTe',
    ];
    relSelectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(n => {
        if (n.closest('g-more-link') || n.closest('g-popup')) return;
        if (n.textContent.trim()) keywords.add(n.textContent.trim());
      });
    });

    document.querySelectorAll('#botstuff [jscontroller="V9u9Nb"] a').forEach(n => {
      if (!n.querySelector('g-more-link') && n.textContent.trim()) keywords.add(n.textContent.trim());
    });

    document.querySelectorAll('div.AJ610e a, div[data-attrid="kc:/ui/lightweight_related_searches"] a').forEach(n => {
      if (n.textContent.trim()) keywords.add(n.textContent.trim());
    });

    state.pasf = Array.from(keywords).map(k => ({ query: state.query, keyword: k }));
  }

  function extractPAA() {
    const questions = new Set();
    const centerCol = document.querySelector('#center_col') || document.body;

    const walker = document.createTreeWalker(centerCol, NodeFilter.SHOW_TEXT, null, false);
    let node, paaHeading = null;
    while (node = walker.nextNode()) {
      if (node.textContent.trim() === 'People also ask') {
        paaHeading = node.parentElement;
        break;
      }
    }

    if (paaHeading) {
      const container = paaHeading.closest('div[data-ved]') || paaHeading.parentElement.parentElement;
      if (container) {
        container.querySelectorAll('span, div[role="heading"], .related-question-pair').forEach(s => {
          const text = (s.innerText || s.textContent || '').trim();
          if (text.length > 5 && text.includes('?')) questions.add(text);
        });
      }
    }

    state.paa = Array.from(questions).map(q => ({ query: state.query, question: q }));
  }

  function extractAIO() {
    let found = false;
    state.aio.text = '';

    const target = document.querySelector('.NbTBrb.YNk70c.EjQTId') || document.querySelector('.YNk70c.EjQTId');
    if (target && target.innerText && target.innerText.length > 20) {
      state.aio.text = target.innerText.trim();
      found = true;
    }

    if (!found) {
      const aioSelectors = ['div[data-md="161"] span', 'div.LGOjhe span', 'div.a1v0gd span', 'div.V3FYCf'];
      for (const sel of aioSelectors) {
        let text = '';
        document.querySelectorAll(sel).forEach(el => {
          const t = el.textContent.trim();
          if (t.length > 20) text += t + ' ';
        });
        if (text.trim()) { state.aio.text = text.trim(); found = true; break; }
      }
    }

    if (!found) {
      const targetText = "AI Overview";
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
        acceptNode: function(node) {
          return (node.innerText) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      }, false);

      while(walker.nextNode()) {
        const el = walker.currentNode;
        if (el.innerText && el.innerText.startsWith(targetText) && el.innerText.length > 100) {
          state.aio.text = el.innerText.trim();
          found = true;
          break;
        }
      }
    }

    for (const sel of ['div[data-md="161"] a', 'div.LGOjhe a', 'div.a1v0gd a', '.YNk70c.EjQTId a']) {
      for (const link of document.querySelectorAll(sel)) {
        if (link.href && link.href.startsWith('http') && !link.href.includes('google.com/search')) {
          state.aio.url = link.href; found = true; break;
        }
      }
      if (state.aio.url) break;
    }
  }

  // --- UI Injection ---
  function injectUI() {
    const container = document.createElement('div');
    container.id = 'pasf-status-widget';
    container.innerHTML = `
      <div class="pasf-widget-header">
        <span class="pasf-widget-title">PASF Bridge</span>
        <span class="pasf-widget-indicator green"></span>
      </div>
      <div class="pasf-widget-body">
        <div class="pasf-widget-row">
          <span class="pasf-widget-label">Worker ID:</span>
          <span class="pasf-widget-value" id="pasf-widget-worker-id">${state.workerId}</span>
        </div>
        <div class="pasf-widget-row">
          <span class="pasf-widget-label">Status:</span>
          <span class="pasf-widget-value" id="pasf-widget-status">${state.statusText}</span>
        </div>
        <div class="pasf-widget-row">
          <span class="pasf-widget-label">Query:</span>
          <span class="pasf-widget-value query" id="pasf-widget-query" title="${state.query}">${state.query}</span>
        </div>
      </div>
    `;
    document.body.appendChild(container);
  }

  function updateWidgetUI(statusText, workerId = null) {
    state.statusText = statusText;
    const statusEl = document.getElementById('pasf-widget-status');
    if (statusEl) statusEl.textContent = statusText;

    if (workerId) {
      state.workerId = workerId;
      const workerEl = document.getElementById('pasf-widget-worker-id');
      if (workerEl) workerEl.textContent = workerId;
    }
  }

  // --- aggregate Flow ---
  function executeScrapeAndSave() {
    localStatusOverride = 'aggregating...';
    updateWidgetUI(localStatusOverride);
    
    extractPASF();
    extractPAA();
    extractAIO();
    
    localStatusOverride = 'Saving...';
    updateWidgetUI(localStatusOverride);
    chrome.runtime.sendMessage({
      action: 'saveData',
      payload: {
        query: state.query,
        pasf: state.pasf,
        paa: state.paa,
        aio: state.aio
      }
    }, (response) => {
      if (chrome.runtime.lastError || !response || !response.success) {
        localStatusOverride = 'Save Error ✘';
        updateWidgetUI(localStatusOverride);
      } else {
        localStatusOverride = 'Saved ✓. Done!';
        updateWidgetUI(localStatusOverride);
        chrome.runtime.sendMessage({ action: 'pageScraped' });
      }
    });
  }

  // --- Message Handling ---
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'scrapeForResearch') {
      executeScrapeAndSave();
      sendResponse({ ok: true });
    }
  });

  // --- Initialize ---
  function init() {
    injectUI();
    updateWidgetUI('Ready.');
    
    // Poll worker state every 1 second to update widget UI
    setInterval(() => {
      chrome.runtime.sendMessage({ action: 'getWorkerState' }, (res) => {
        if (chrome.runtime.lastError || !res) return;
        
        let statusStr = "";
        if (localStatusOverride) {
          statusStr = localStatusOverride;
        } else if (res.researchActive) {
          if (state.query.toLowerCase() === res.currentKeyword.toLowerCase()) {
            statusStr = "aggregating...";
          } else {
            statusStr = `Busy (${res.currentKeyword})`;
          }
        } else if (res.cooldownCountdown > 0) {
          statusStr = `Cooldown (${res.cooldownCountdown}s)`;
        } else if (res.nextPollCountdown > 0) {
          statusStr = `Poll in ${res.nextPollCountdown}s`;
        } else {
          statusStr = "Polling...";
        }
        
        updateWidgetUI(statusStr, res.workerId);
      });
    }, 1000);
  }

  init();

})();
