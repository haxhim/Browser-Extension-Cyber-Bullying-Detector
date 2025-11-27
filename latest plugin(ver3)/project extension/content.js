// Cyberbullying Protector - Content Script
// Enhanced toxic word detection with n8n webhook integration

// Dynamic bad words list - will be loaded from API
let badWords = [
  // Fallback words in case API is unavailable
  "stupid", "idiot", "hate", "kill", "dumb", "bitch", "fuck", "shit"
];

// API endpoint for fetching bad words
const BAD_WORDS_API = 'your_bad_words_api_endpoint_here'; // Replace with your actual API endpoint

// Detection settings
const DETECTION_SETTINGS = {
  scanInterval: 3000, // 3 seconds
  maxDetectionsPerPage: 10,
  highlightDuration: 10000, // 10 seconds
  webhookTimeout: 5000 // 5 seconds
};

// Storage keys
const STORAGE_KEYS = {
  DETECTIONS: 'cbp_detections',
  SETTINGS: 'cbp_settings',
  WEBHOOK_URL: 'cbp_webhook_url'
};

// Global state
let isScanning = false;
let detectionCount = 0;
let lastScanTime = 0;
let lastToastTimeMs = 0;
let toastContainerEl = null;

// Utility functions
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

// Toast UI helpers (non-intrusive detection alerts)
function ensureToastContainer() {
  if (toastContainerEl && document.body.contains(toastContainerEl)) return toastContainerEl;
  const el = document.createElement('div');
  el.id = 'cbp-toast-container';
  el.style.cssText = `
    position: fixed;
    right: 16px;
    bottom: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 2147483647;
    pointer-events: none;
  `;
  document.documentElement.appendChild(el);
  toastContainerEl = el;
  return el;
}

function showDetectionToast(detection) {
  // Rate limit: at most one toast every 1200ms
  const now = Date.now();
  if (now - lastToastTimeMs < 1200) return;
  lastToastTimeMs = now;

  const container = ensureToastContainer();
  const { severity, foundWords, element } = detection;
  const colors = { High: '#ff4444', Medium: '#ff8800', Low: '#ffcc00' };
  const bg = '#111827';
  const fg = '#ffffff';
  const badge = colors[severity] || '#6b7280';
  const words = (foundWords || []).slice(0, 3).join(', ');
  const text = (element?.text || '').slice(0, 80) + ((element?.text || '').length > 80 ? '…' : '');

  const toast = document.createElement('div');
  toast.role = 'status';
  toast.ariaLive = 'polite';
  toast.style.cssText = `
    pointer-events: auto;
    display: grid;
    grid-template-columns: 10px 1fr;
    gap: 10px;
    align-items: start;
    min-width: 260px;
    max-width: min(90vw, 420px);
    background: ${bg};
    color: ${fg};
    border-radius: 10px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.35);
    padding: 10px 12px;
    opacity: 0;
    transform: translateY(8px);
    transition: opacity .18s ease, transform .18s ease;
    font: 13px/1.35 system-ui, -apple-system, Segoe UI, Roboto, Arial;
  `;

  const bar = document.createElement('div');
  bar.style.cssText = `
    width: 10px;
    height: 100%;
    border-radius: 6px;
    background: ${badge};
  `;

  const content = document.createElement('div');
  const title = document.createElement('div');
  title.textContent = `Potential bullying detected (${severity})`;
  title.style.cssText = 'font-weight:600;margin-bottom:4px;';
  const line = document.createElement('div');
  line.textContent = words ? `Words: ${words}` : 'Review highlighted content';
  line.style.cssText = 'opacity:.9;';
  const excerpt = document.createElement('div');
  excerpt.textContent = text;
  excerpt.style.cssText = 'opacity:.75;margin-top:4px;';
  content.appendChild(title);
  content.appendChild(line);
  if (text) content.appendChild(excerpt);

  toast.appendChild(bar);
  toast.appendChild(content);
  container.appendChild(toast);

  // Trim to max 3 toasts on screen
  while (container.children.length > 3) {
    container.firstElementChild?.remove();
  }

  // Animate in
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';
  });

  // Auto-dismiss
  const lifetime = severity === 'High' ? 5500 : severity === 'Medium' ? 4200 : 3500;
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 220);
  }, lifetime);
}

// Fetch bad words from API
async function fetchBadWords() {
  try {
    console.log('Cyberbullying Protector: Fetching bad words from API...');
    
    const response = await fetch(BAD_WORDS_API, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(10000) // 10 second timeout
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (Array.isArray(data)) {
      // Extract words from the API response format [{"word":"stupid"}, {"word":"idiot"}, ...]
      const words = data.map(item => item.word).filter(word => word && typeof word === 'string');
      
      if (words.length > 0) {
        badWords = words;
        console.log(`Cyberbullying Protector: Loaded ${words.length} bad words from API`);
        return true;
      } else {
        console.warn('Cyberbullying Protector: API returned empty or invalid word list');
        return false;
      }
    } else {
      console.warn('Cyberbullying Protector: API response is not an array');
      return false;
    }
  } catch (error) {
    console.error('Cyberbullying Protector: Error fetching bad words from API:', error);
    console.log('Cyberbullying Protector: Using fallback word list');
    return false;
  }
}

// Get current page info with security sanitization
function getPageInfo() {
  return {
    url: escapeHtml(window.location.href || ''),
    title: escapeHtml(document.title || ''),
    domain: escapeHtml(window.location.hostname || ''),
    timestamp: Date.now()
  };
}

// Enhanced text cleaning and normalization
function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ') // Remove punctuation
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

// Check if text contains toxic words
function containsToxicWords(text) {
  const normalizedText = normalizeText(text);
  const foundWords = [];
  
  badWords.forEach(word => {
    const regex = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
    if (regex.test(normalizedText)) {
      foundWords.push(word);
    }
  });
  
  return foundWords;
}

// Security utility functions
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;', '/': '&#x2F;' };
  return text.replace(/[&<>"'/]/g, char => map[char]);
}

function sanitizeString(input, maxLength = 1000) {
  if (typeof input !== 'string') input = String(input || '');
  input = input.trim();
  input = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (input.length > maxLength) input = input.substring(0, maxLength);
  return input;
}

// Create detection object with security sanitization
function createDetection(element, foundWords, text) {
  // Sanitize all inputs
  const sanitizedText = sanitizeString(text, 200);
  const sanitizedFoundWords = Array.isArray(foundWords) 
    ? foundWords.map(word => sanitizeString(String(word), 50))
    : [];
  
  return {
    id: `det_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: Date.now(),
    pageInfo: {
      url: escapeHtml(window.location.href || ''),
      title: escapeHtml(document.title || ''),
      domain: escapeHtml(window.location.hostname || ''),
      timestamp: Date.now()
    },
    element: {
      tagName: escapeHtml(String(element.tagName || '')),
      className: escapeHtml(String(element.className || '')),
      id: escapeHtml(String(element.id || '')),
      text: sanitizedText
    },
    foundWords: sanitizedFoundWords,
    severity: calculateSeverity(sanitizedFoundWords),
    action: 'detected'
  };
}

// Calculate severity based on found words
function calculateSeverity(foundWords) {
  const highSeverityWords = ['kill', 'kys', 'kill yourself', 'go die', 'hate', 'fuck', 'shit'];
  const mediumSeverityWords = ['stupid', 'idiot', 'dumb', 'loser', 'pathetic', 'worthless'];
  
  if (foundWords.some(word => highSeverityWords.includes(word.toLowerCase()))) {
    return 'High';
  } else if (foundWords.some(word => mediumSeverityWords.includes(word.toLowerCase()))) {
    return 'Medium';
  }
  return 'Low';
}

// Highlight toxic content
function highlightElement(element, severity) {
  const colors = {
    'High': '#ff4444',
    'Medium': '#ff8800',
    'Low': '#ffcc00'
  };
  
  element.style.backgroundColor = colors[severity] || '#ffcccc';
  element.style.border = `2px solid ${colors[severity] || '#ff4444'}`;
  element.style.borderRadius = '4px';
  element.style.padding = '2px';
  
  // Add detection indicator
  const indicator = document.createElement('div');
  indicator.className = 'cbp-detection-indicator';
  indicator.style.cssText = `
    position: absolute;
    top: -8px;
    right: -8px;
    width: 16px;
    height: 16px;
    background: ${colors[severity] || '#ff4444'};
    border-radius: 50%;
    border: 2px solid white;
    z-index: 10000;
    pointer-events: none;
  `;
  
  // Make element relatively positioned if not already
  if (getComputedStyle(element).position === 'static') {
    element.style.position = 'relative';
  }
  
  element.appendChild(indicator);
  
  // Remove highlight after duration
  setTimeout(() => {
    element.style.backgroundColor = '';
    element.style.border = '';
    element.style.borderRadius = '';
    element.style.padding = '';
    const indicator = element.querySelector('.cbp-detection-indicator');
    if (indicator) {
      indicator.remove();
    }
  }, DETECTION_SETTINGS.highlightDuration);
}

// Send detection to n8n webhook
async function sendToWebhook(detection) {
  try {
    // Get settings with child info - explicitly get the settings key
    const storageData = await chrome.storage.local.get([STORAGE_KEYS.SETTINGS]);
    console.log('Cyberbullying Protector: Raw storage data:', storageData);
    
    const settings = storageData[STORAGE_KEYS.SETTINGS] || {};
    console.log('Cyberbullying Protector: Settings retrieved:', settings);
    console.log('Cyberbullying Protector: Settings keys:', Object.keys(settings));
    
    const webhookUrl = 'your_n8n_webhook_url_here'; // Replace with your actual webhook URL or fetch from storage if dynamic
    if (!webhookUrl) {
      console.warn('Cyberbullying Protector: Webhook URL is not set. Skipping webhook send.');
      return;
    }   
    
    // Get child info from settings - sanitize and validate
    const childNameRaw = (settings && settings.childName) ? String(settings.childName) : '';
    const parentIdRaw = (settings && settings.parentId) ? String(settings.parentId) : '';
    const schoolIdRaw = (settings && settings.schoolId) ? String(settings.schoolId) : '';
    
    // Sanitize child info to prevent injection attacks
    const childName = sanitizeString(childNameRaw.trim(), 100);
    const parentId = sanitizeString(parentIdRaw.trim(), 50);
    const schoolId = sanitizeString(schoolIdRaw.trim(), 50);
    
    console.log('Cyberbullying Protector: Child info extracted:', { childName, parentId, schoolId });
    
    // Prepare the complete payload with detection data and child info
    // All data is already sanitized in createDetection, but ensure child info is also sanitized
    const payload = {
      id: sanitizeString(String(detection.id || ''), 100),
      timestamp: typeof detection.timestamp === 'number' ? detection.timestamp : Date.now(),
      pageInfo: {
        url: escapeHtml(String(detection.pageInfo?.url || '')),
        title: escapeHtml(String(detection.pageInfo?.title || '')),
        domain: escapeHtml(String(detection.pageInfo?.domain || '')),
        timestamp: typeof detection.pageInfo?.timestamp === 'number' ? detection.pageInfo.timestamp : Date.now()
      },
      element: {
        tagName: escapeHtml(String(detection.element?.tagName || '')),
        className: escapeHtml(String(detection.element?.className || '')),
        id: escapeHtml(String(detection.element?.id || '')),
        text: sanitizeString(String(detection.element?.text || ''), 200)
      },
      foundWords: Array.isArray(detection.foundWords) 
        ? detection.foundWords.map(word => sanitizeString(String(word), 50))
        : [],
      severity: ['Low', 'Medium', 'High'].includes(detection.severity) ? detection.severity : 'Low',
      action: 'detected',
      childName: childName,
      parentId: parentId,
      schoolId: schoolId,
      source: 'cyberbullying-protector-extension',
      version: '0.1.0'
    };
    
    console.log('Cyberbullying Protector: Complete payload to send:', JSON.stringify(payload, null, 2));
    console.log('Cyberbullying Protector: Sending to webhook:', webhookUrl);
    
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(DETECTION_SETTINGS.webhookTimeout)
    });
    
    if (response.ok) {
      console.log('Cyberbullying Protector: Detection sent to webhook successfully');
      console.log('Cyberbullying Protector: Child info sent - Name:', childName, 'Parent ID:', parentId, 'School ID:', schoolId);
    } else {
      console.error('Cyberbullying Protector: Webhook request failed:', response.status, response.statusText);
      const errorText = await response.text().catch(() => '');
      console.error('Cyberbullying Protector: Error response:', errorText);
    }
  } catch (error) {
    console.error('Cyberbullying Protector: Error sending to webhook:', error);
    console.error('Cyberbullying Protector: Error details:', error.message, error.stack);
  }
}

// Store detection locally
async function storeDetection(detection) {
  try {
    const stored = await chrome.storage.local.get([STORAGE_KEYS.DETECTIONS]);
    const detections = stored[STORAGE_KEYS.DETECTIONS] || [];
    
    // Add new detection
    detections.unshift(detection);
    
    // Keep only last 100 detections
    if (detections.length > 100) {
      detections.splice(100);
    }
    
    await chrome.storage.local.set({ [STORAGE_KEYS.DETECTIONS]: detections });
    
    // Notify popup of new detection
    chrome.runtime.sendMessage({
      type: 'NEW_DETECTION',
      detection: detection
    }).catch(() => {
      // Ignore errors if popup is not open
    });
  } catch (error) {
    console.error('Cyberbullying Protector: Error storing detection:', error);
  }
}

// Main scanning function
async function scanPage() {
  if (isScanning || detectionCount >= DETECTION_SETTINGS.maxDetectionsPerPage) {
    return;
  }
  
  isScanning = true;
  const currentTime = Date.now();
  
  // Skip if scanned too recently
  if (currentTime - lastScanTime < 1000) {
    isScanning = false;
    return;
  }
  
  lastScanTime = currentTime;
  
  try {
    // Get all text-containing elements
    const elements = $$('p, span, div, h1, h2, h3, h4, h5, h6, a, li, td, th, blockquote, pre, code');
    
    for (const element of elements) {
      if (detectionCount >= DETECTION_SETTINGS.maxDetectionsPerPage) break;
      
      const text = element.innerText || element.textContent;
      if (!text || text.length < 3) continue;
      
      // Skip if already highlighted
      if (element.style.backgroundColor.includes('ff') && element.style.backgroundColor.includes('44')) {
        continue;
      }
      
      const foundWords = containsToxicWords(text);
      if (foundWords.length > 0) {
        const detection = createDetection(element, foundWords, text);
        
        // Show a toast notification instead of highlighting the element
        showDetectionToast(detection);
        
        // Store detection
        await storeDetection(detection);
        
        // Send to webhook
        await sendToWebhook(detection);
        
        detectionCount++;
        
        console.log(`Cyberbullying Protector: Detected toxic content - ${foundWords.join(', ')}`);
      }
    }
  } catch (error) {
    console.error('Cyberbullying Protector: Error during scan:', error);
  } finally {
    isScanning = false;
  }
}

// Ensure settings are initialized
async function ensureSettingsInitialized() {
  try {
    const settings = await chrome.storage.local.get([STORAGE_KEYS.SETTINGS]);
    if (!settings[STORAGE_KEYS.SETTINGS]) {
      // Initialize with default settings
      await chrome.storage.local.set({
        [STORAGE_KEYS.SETTINGS]: {
          childName: '',
          parentId: '',
          schoolId: ''
        }
      });
      console.log('Cyberbullying Protector: Settings initialized');
    }
  } catch (error) {
    console.error('Cyberbullying Protector: Error initializing settings:', error);
  }
}

// Refresh bad words periodically
async function refreshBadWords() {
  const success = await fetchBadWords();
  if (success) {
    // Store the last update time
    await chrome.storage.local.set({
      [STORAGE_KEYS.SETTINGS]: {
        ...(await chrome.storage.local.get([STORAGE_KEYS.SETTINGS]))[STORAGE_KEYS.SETTINGS],
        lastBadWordsUpdate: Date.now()
      }
    });
  }
}

// Initialize content script
async function initialize() {
  console.log('Cyberbullying Protector: Content script initialized');
  
  // Ensure settings are initialized
  await ensureSettingsInitialized();
  
  // Fetch bad words from API
  await fetchBadWords();
  
  // Set up periodic refresh of bad words (every 30 minutes)
  setInterval(refreshBadWords, 30 * 60 * 1000);
  
  // Start scanning after a short delay to ensure everything is ready
  setTimeout(() => {
    const scanInterval = setInterval(scanPage, DETECTION_SETTINGS.scanInterval);
    
    // Store interval ID for cleanup
    window.cbpScanInterval = scanInterval;
  }, 1000);
  
  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_DETECTION_STATUS') {
      sendResponse({
        isScanning: isScanning,
        detectionCount: detectionCount,
        wordCount: badWords.length,
        pageInfo: getPageInfo()
      });
    } else if (message.type === 'RESET_DETECTION_COUNT') {
      detectionCount = 0;
      sendResponse({ success: true });
    } else if (message.type === 'TEST_WEBHOOK') {
      // Send a test detection to webhook
      const testDetection = createDetection(
        document.body, 
        ['test'], 
        'This is a test detection from the extension'
      );
      sendToWebhook(testDetection);
      sendResponse({ success: true, message: 'Test webhook sent' });
    } else if (message.type === 'REFRESH_BAD_WORDS') {
      // Manually refresh bad words from API
      fetchBadWords().then(success => {
        sendResponse({ 
          success: success, 
          message: success ? `Loaded ${badWords.length} bad words` : 'Failed to load bad words',
          wordCount: badWords.length
        });
      });
      return true; // Keep message channel open for async response
    }
  });
  
  // Clean up on page unload
  window.addEventListener('beforeunload', () => {
    if (window.cbpScanInterval) {
      clearInterval(window.cbpScanInterval);
    }
  });
}

// Start the content script
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  initialize();
}
