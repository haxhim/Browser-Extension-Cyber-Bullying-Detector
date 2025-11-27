// ---- storage keys
const K = {
  REPORTS: 'cbp_reports',
  ACCOUNT: 'cbp_account',
  SETTINGS: 'cbp_settings',
  DETECTIONS: 'cbp_detections'
};

// ---- tiny helpers
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const toast = (msg) => {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 1400);
};

// ---- seed demo data on first run
async function ensureSeed() {
  const st = await chrome.storage.local.get([K.ACCOUNT, K.SETTINGS]);
  if (!st[K.ACCOUNT]) {
    await chrome.storage.local.set({
      [K.ACCOUNT]: { name:'Guardian', role:'Parent / Guardian', email:'zahirah05@example.com' }
    });
  }
  if (!st[K.SETTINGS]) {
    await chrome.storage.local.set({
      [K.SETTINGS]: {
        childName: '',
        parentId: '',
        schoolId: ''
      }
    });
  }
}

// ---- UI update
async function render() {
  const st = await chrome.storage.local.get([K.ACCOUNT, K.SETTINGS]);

  // account - sanitize all displayed data to prevent XSS
  const acc = st[K.ACCOUNT] || {};
  $('#accName').textContent  = escapeHtml(acc.name || '-');
  $('#accRole').textContent  = escapeHtml(acc.role || '-');
  $('#accEmail').textContent = escapeHtml(acc.email || '-');

  // child info (display-only in popup) - sanitize all displayed data
  const set = st[K.SETTINGS] || {};
  const childNameEl = document.getElementById('childName');
  const parentIdEl  = document.getElementById('parentId');
  const schoolIdEl  = document.getElementById('schoolId');
  if (childNameEl) childNameEl.textContent = escapeHtml(set.childName || '-');
  if (parentIdEl)  parentIdEl.textContent  = escapeHtml(set.parentId || '-');
  if (schoolIdEl)  schoolIdEl.textContent  = escapeHtml(set.schoolId || '-');
}

// Security utility functions (inline for popup context)
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;', '/': '&#x2F;' };
  return text.replace(/[&<>"'/]/g, char => map[char]);
}

// ---- detection functions
async function getDetectionStatus() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return null;
    
    const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_DETECTION_STATUS' });
    return response;
  } catch (error) {
    console.error('Error getting detection status:', error);
    return null;
  }
}

async function updateDetectionStatus() {
  const status = await getDetectionStatus();
  const statusDot = $('#statusDot');
  const statusText = $('#statusText');
  
  if (status) {
    statusDot.className = 'status-dot scanning';
    statusText.textContent = 'Scanning...';
    $('#currentPageDetections').textContent = String(status.detectionCount || 0);
    $('#wordCount').textContent = String(status.wordCount || '-');
  } else {
    statusDot.className = 'status-dot error';
    statusText.textContent = 'Not scanning';
    $('#currentPageDetections').textContent = '0';
    $('#wordCount').textContent = '-';
  }
}

async function loadRecentDetections() {
  const st = await chrome.storage.local.get(K.DETECTIONS);
  const detections = st[K.DETECTIONS] || [];
  const detectionsList = $('#detectionsList');
  
  if (detections.length === 0) {
    detectionsList.innerHTML = '<div class="no-detections">No recent detections</div>';
    return;
  }
  
  // Get today's detections count
  const today = new Date().toDateString();
  const todayDetections = detections.filter(d => 
    new Date(d.timestamp).toDateString() === today
  ).length;
  $('#todayDetections').textContent = String(todayDetections);
  
  // Show recent detections (last 5) - sanitize all displayed data to prevent XSS
  const recent = detections.slice(0, 5);
  detectionsList.innerHTML = recent.map(detection => {
    const time = escapeHtml(new Date(detection.timestamp).toLocaleTimeString());
    const words = escapeHtml(detection.foundWords.slice(0, 2).join(', ') || '');
    const text = escapeHtml(detection.element?.text?.substring(0, 50) || '');
    const textEllipsis = (detection.element?.text?.length || 0) > 50 ? '...' : '';
    const severity = escapeHtml(detection.severity || 'Low');
    const severityClass = ['low', 'medium', 'high'].includes(severity.toLowerCase()) ? severity.toLowerCase() : 'low';
    
    return `
      <div class="detection-item ${severityClass}">
        <div class="detection-content">
          <div class="detection-text">${text}${textEllipsis}</div>
          <div class="detection-meta">${time} • ${severity}</div>
          <div class="detection-words">${words}</div>
        </div>
      </div>
    `;
  }).join('');
}

async function clearAllDetections() {
  await chrome.storage.local.set({ [K.DETECTIONS]: [] });
  await loadRecentDetections();
  toast('All detections cleared');
}

async function refreshDetections() {
  await loadRecentDetections();
  await updateDetectionStatus();
  toast('Refreshed');
}

function showToast(msg, timeout = 3000) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('visible');
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => t.classList.remove('visible'), timeout);
}

async function loadSettingsToForm() {
  const stored = await chrome.storage.local.get([K.SETTINGS]);
  const cfg = stored[K.SETTINGS] || {};
  document.getElementById('childName').value = cfg.childName || '';
  document.getElementById('parentId').value = cfg.parentId || '';
  document.getElementById('schoolId').value = cfg.schoolId || '';
}

async function saveChildInfo() {
  const childName = document.getElementById('childName').value.trim();
  const parentId = document.getElementById('parentId').value.trim();
  const schoolId = document.getElementById('schoolId').value.trim();

  const stored = await chrome.storage.local.get([K.SETTINGS]);
  const cfg = stored[K.SETTINGS] || {};
  const newCfg = {
    ...cfg,
    childName,
    parentId,
    schoolId
  };
  await chrome.storage.local.set({ [K.SETTINGS]: newCfg });
  showToast('Child info saved');
}

// Refresh bad words from API
async function refreshBadWords() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || !tabs[0]) {
      showToast('No active tab');
      return;
    }
    const tabId = tabs[0].id;
    chrome.tabs.sendMessage(tabId, { type: 'REFRESH_BAD_WORDS' }, (resp) => {
      if (chrome.runtime.lastError) {
        console.error('sendMessage error', chrome.runtime.lastError.message);
        showToast('Unable to reach content script (open a page and try again)');
      } else {
        showToast(resp?.message || 'Bad words refreshed');
        updateDetectionStatus(); // Update word count display
      }
    });
  } catch (err) {
    console.error(err);
    showToast('Error refreshing bad words');
  }
}

// Send TEST_WEBHOOK message to active tab content script
async function triggerTestWebhook() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || !tabs[0]) {
      showToast('No active tab');
      return;
    }
    const tabId = tabs[0].id;
    chrome.tabs.sendMessage(tabId, { type: 'TEST_WEBHOOK' }, (resp) => {
      if (chrome.runtime.lastError) {
        console.error('sendMessage error', chrome.runtime.lastError.message);
        showToast('Unable to reach content script (open a page and try again)');
      } else {
        showToast(resp?.message || 'Test webhook message sent');
      }
    });
  } catch (err) {
    console.error(err);
    showToast('Error sending test webhook');
  }
}


// ---- open links
async function openDashboard() {
  chrome.tabs.create({ url: 'https://www.cyberbullyingpreventor.com/' });
}
async function openForm() {
  chrome.tabs.create({ url: 'https://www.cyberbullyingpreventor.com/' });
}

// ---- events
document.addEventListener('DOMContentLoaded', async () => {
  await ensureSeed();
  await render();
  await loadRecentDetections();
  await updateDetectionStatus();

  $('#btnDashboard').addEventListener('click', openDashboard);
  $('#btnForm').addEventListener('click', openForm);
  $('#btnSettings').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('#btnAccount').addEventListener('click', () => {
    document.getElementById('accountCard')?.scrollIntoView({ behavior:'smooth', block:'start' });
  });
  const btnSaveChild = $('#btnSaveChildInfo');
  if (btnSaveChild) {
    btnSaveChild.addEventListener('click', async (e) => {
      e.preventDefault();
      await saveChildInfo();
      // re-render to reflect changes in display-only fields
      await render();
    });
  }
  
  // Detection-related event listeners
  $('#btnClearDetections').addEventListener('click', clearAllDetections);
  $('#btnRefreshDetections').addEventListener('click', refreshDetections);
  $('#btnTestWebhook').addEventListener('click', triggerTestWebhook);
  $('#btnRefreshWords').addEventListener('click', refreshBadWords);
  
  // Listen for new detections from content script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'NEW_DETECTION') {
      loadRecentDetections();
      updateDetectionStatus();
    }
  });
  
  // Refresh detection status every 5 seconds
  setInterval(updateDetectionStatus, 5000);
});
