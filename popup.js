function updatePopup() {
  chrome.runtime.sendMessage({ action: 'getWorkerState' }, (res) => {
    if (chrome.runtime.lastError || !res) return;

    document.getElementById('worker-id').textContent = res.workerId;
    
    const dot = document.getElementById('status-dot');
    const statusEl = document.getElementById('status');
    const queryEl = document.getElementById('query');

    dot.className = 'status-dot'; // reset
    queryEl.textContent = res.currentKeyword || '-';

    if (res.researchActive) {
      dot.classList.add('active');
      statusEl.textContent = 'Active (aggregating...)';
    } else if (res.cooldownCountdown > 0) {
      dot.classList.add('cooldown');
      statusEl.textContent = `Cooldown (${res.cooldownCountdown}s)`;
    } else if (res.nextPollCountdown > 0) {
      dot.classList.add('polling');
      statusEl.textContent = `Polling in ${res.nextPollCountdown}s`;
    } else {
      statusEl.textContent = 'Polling...';
    }
  });
}

// Update immediately and then every second
updatePopup();
setInterval(updatePopup, 1000);
