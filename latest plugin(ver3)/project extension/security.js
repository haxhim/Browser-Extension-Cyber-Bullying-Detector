/**
 * Security Utility Module
 * Provides XSS prevention, input sanitization, email validation, and secure data handling
 */

// Maximum input lengths to prevent buffer overflow attacks
const MAX_LENGTHS = {
  name: 100,
  email: 254,
  id: 50,
  text: 500,
  notes: 1000
};

// Allowed characters for different input types
const ALLOWED_PATTERNS = {
  name: /^[a-zA-Z0-9\s\-'.,]+$/,
  id: /^[a-zA-Z0-9\-_]+$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
};

/**
 * Escape HTML to prevent XSS attacks
 * @param {string} text - Text to escape
 * @returns {string} - Escaped HTML-safe text
 */
function escapeHtml(text) {
  if (typeof text !== 'string') {
    return String(text);
  }
  
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
    '/': '&#x2F;'
  };
  
  return text.replace(/[&<>"'/]/g, (char) => map[char]);
}

/**
 * Sanitize string input - removes dangerous characters and limits length
 * @param {string} input - Input to sanitize
 * @param {number} maxLength - Maximum allowed length
 * @param {RegExp} allowedPattern - Pattern of allowed characters (optional)
 * @returns {string} - Sanitized string
 */
function sanitizeString(input, maxLength = 1000, allowedPattern = null) {
  if (typeof input !== 'string') {
    input = String(input || '');
  }
  
  // Trim whitespace
  input = input.trim();
  
  // Remove null bytes and control characters (except newlines, tabs, carriage returns)
  input = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  
  // Apply pattern if provided
  if (allowedPattern && !allowedPattern.test(input)) {
    // Keep only characters that match the pattern
    input = input.split('').filter(char => allowedPattern.test(char)).join('');
  }
  
  // Limit length
  if (input.length > maxLength) {
    input = input.substring(0, maxLength);
  }
  
  return input;
}

/**
 * Validate and sanitize email address
 * @param {string} email - Email to validate
 * @returns {object} - { valid: boolean, email: string, error: string }
 */
function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { valid: false, email: '', error: 'Email is required' };
  }
  
  email = email.trim().toLowerCase();
  
  // Check length
  if (email.length > MAX_LENGTHS.email) {
    return { valid: false, email: '', error: 'Email is too long' };
  }
  
  // Validate email format
  if (!ALLOWED_PATTERNS.email.test(email)) {
    return { valid: false, email: '', error: 'Invalid email format' };
  }
  
  // Additional security checks
  // Prevent email injection attacks
  if (email.includes('\n') || email.includes('\r') || email.includes('%0a') || email.includes('%0d')) {
    return { valid: false, email: '', error: 'Invalid email format' };
  }
  
  // Sanitize email (remove any remaining dangerous characters)
  email = email.replace(/[<>"']/g, '');
  
  return { valid: true, email, error: null };
}

/**
 * Validate and sanitize name field
 * @param {string} name - Name to validate
 * @param {number} maxLength - Maximum length (default: MAX_LENGTHS.name)
 * @returns {object} - { valid: boolean, name: string, error: string }
 */
function validateName(name, maxLength = MAX_LENGTHS.name) {
  if (!name || typeof name !== 'string') {
    return { valid: false, name: '', error: 'Name is required' };
  }
  
  name = sanitizeString(name, maxLength, ALLOWED_PATTERNS.name);
  
  if (name.length === 0) {
    return { valid: false, name: '', error: 'Name cannot be empty' };
  }
  
  if (name.length < 2) {
    return { valid: false, name: '', error: 'Name is too short' };
  }
  
  return { valid: true, name, error: null };
}

/**
 * Validate and sanitize ID field (parentId, schoolId, etc.)
 * @param {string} id - ID to validate
 * @param {number} maxLength - Maximum length (default: MAX_LENGTHS.id)
 * @returns {object} - { valid: boolean, id: string, error: string }
 */
function validateId(id, maxLength = MAX_LENGTHS.id) {
  if (!id || typeof id !== 'string') {
    return { valid: false, id: '', error: 'ID is required' };
  }
  
  id = sanitizeString(id, maxLength, ALLOWED_PATTERNS.id);
  
  if (id.length === 0) {
    return { valid: false, id: '', error: 'ID cannot be empty' };
  }
  
  return { valid: true, id, error: null };
}

/**
 * Sanitize text content (for notes, descriptions, etc.)
 * @param {string} text - Text to sanitize
 * @param {number} maxLength - Maximum length (default: MAX_LENGTHS.text)
 * @returns {string} - Sanitized text
 */
function sanitizeText(text, maxLength = MAX_LENGTHS.text) {
  if (!text || typeof text !== 'string') {
    return '';
  }
  
  return sanitizeString(text, maxLength);
}

/**
 * Validate URL to prevent open redirect and XSS attacks
 * @param {string} url - URL to validate
 * @returns {object} - { valid: boolean, url: string, error: string }
 */
function validateUrl(url) {
  if (!url || typeof url !== 'string') {
    return { valid: false, url: '', error: 'URL is required' };
  }
  
  url = url.trim();
  
  try {
    const urlObj = new URL(url);
    
    // Only allow https and http protocols
    if (!['https:', 'http:'].includes(urlObj.protocol)) {
      return { valid: false, url: '', error: 'Only HTTP and HTTPS protocols are allowed' };
    }
    
    // Prevent javascript: and data: protocols
    if (url.toLowerCase().startsWith('javascript:') || url.toLowerCase().startsWith('data:')) {
      return { valid: false, url: '', error: 'Invalid URL protocol' };
    }
    
    return { valid: true, url, error: null };
  } catch (error) {
    return { valid: false, url: '', error: 'Invalid URL format' };
  }
}

/**
 * Sanitize object recursively to prevent prototype pollution
 * @param {object} obj - Object to sanitize
 * @param {number} maxDepth - Maximum depth to prevent circular references
 * @returns {object} - Sanitized object
 */
function sanitizeObject(obj, maxDepth = 10) {
  if (maxDepth <= 0) {
    return {};
  }
  
  if (obj === null || typeof obj !== 'object') {
    return typeof obj === 'string' ? escapeHtml(obj) : obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeObject(item, maxDepth - 1));
  }
  
  const sanitized = {};
  for (const key in obj) {
    // Prevent prototype pollution - skip __proto__, constructor, prototype
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      continue;
    }
    
    if (obj.hasOwnProperty(key)) {
      const sanitizedKey = escapeHtml(String(key));
      sanitized[sanitizedKey] = sanitizeObject(obj[key], maxDepth - 1);
    }
  }
  
  return sanitized;
}

/**
 * Safe JSON parse with error handling
 * @param {string} jsonString - JSON string to parse
 * @returns {object|null} - Parsed object or null on error
 */
function safeJsonParse(jsonString) {
  try {
    if (typeof jsonString !== 'string') {
      return null;
    }
    
    const parsed = JSON.parse(jsonString);
    
    // Sanitize the parsed object
    return sanitizeObject(parsed);
  } catch (error) {
    console.error('Security: Invalid JSON string', error);
    return null;
  }
}

/**
 * Sanitize detection data before sending to webhook
 * @param {object} detection - Detection object to sanitize
 * @returns {object} - Sanitized detection object
 */
function sanitizeDetection(detection) {
  if (!detection || typeof detection !== 'object') {
    return {};
  }
  
  const sanitized = {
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
      text: sanitizeText(String(detection.element?.text || ''), 200)
    },
    foundWords: Array.isArray(detection.foundWords) 
      ? detection.foundWords.map(word => sanitizeString(String(word), 50))
      : [],
    severity: ['Low', 'Medium', 'High'].includes(detection.severity) ? detection.severity : 'Low',
    action: String(detection.action || 'detected'),
    source: 'cyberbullying-protector-extension',
    version: '0.1.0'
  };
  
  return sanitized;
}

// Export functions for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    escapeHtml,
    sanitizeString,
    validateEmail,
    validateName,
    validateId,
    sanitizeText,
    validateUrl,
    sanitizeObject,
    safeJsonParse,
    sanitizeDetection,
    MAX_LENGTHS,
    ALLOWED_PATTERNS
  };
}

