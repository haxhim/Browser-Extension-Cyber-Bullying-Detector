// Security utility functions
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text || '');
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;', '/': '&#x2F;' };
  return text.replace(/[&<>"'/]/g, char => map[char]);
}

function sanitizeString(input, maxLength = 1000, allowedPattern = null) {
  if (typeof input !== 'string') input = String(input || '');
  input = input.trim();
  input = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  if (allowedPattern && !allowedPattern.test(input)) {
    input = input.split('').filter(char => allowedPattern.test(char)).join('');
  }
  if (input.length > maxLength) input = input.substring(0, maxLength);
  return input;
}

function validateEmail(email) {
  if (!email || typeof email !== 'string') {
    return { valid: false, email: '', error: 'Email is required' };
  }
  email = email.trim().toLowerCase();
  if (email.length > 254) {
    return { valid: false, email: '', error: 'Email is too long' };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email)) {
    return { valid: false, email: '', error: 'Invalid email format' };
  }
  if (email.includes('\n') || email.includes('\r') || email.includes('%0a') || email.includes('%0d')) {
    return { valid: false, email: '', error: 'Invalid email format' };
  }
  email = email.replace(/[<>"']/g, '');
  return { valid: true, email, error: null };
}

function validateName(name, maxLength = 100) {
  if (!name || typeof name !== 'string') {
    return { valid: false, name: '', error: 'Name is required' };
  }
  const namePattern = /^[a-zA-Z0-9\s\-'.,]+$/;
  name = sanitizeString(name, maxLength, namePattern);
  if (name.length === 0) {
    return { valid: false, name: '', error: 'Name cannot be empty' };
  }
  if (name.length < 2) {
    return { valid: false, name: '', error: 'Name is too short' };
  }
  return { valid: true, name, error: null };
}

function validateId(id, maxLength = 50) {
  if (!id || typeof id !== 'string') {
    return { valid: false, id: '', error: 'ID is required' };
  }
  const idPattern = /^[a-zA-Z0-9\-_]+$/;
  id = sanitizeString(id, maxLength, idPattern);
  if (id.length === 0) {
    return { valid: false, id: '', error: 'ID cannot be empty' };
  }
  return { valid: true, id, error: null };
}

const K = {
  ACCOUNT: 'cbp_account',
  SETTINGS: 'cbp_settings'
};

document.addEventListener('DOMContentLoaded', async () => {
  const st = await chrome.storage.local.get([K.ACCOUNT, K.SETTINGS]);
  const acc = st[K.ACCOUNT] || {};
  const set = st[K.SETTINGS] || {};

  // Sanitize and display existing values
  document.getElementById('childName').value = escapeHtml(set.childName || '');
  document.getElementById('parentId').value = escapeHtml(set.parentId || '');
  document.getElementById('schoolId').value = escapeHtml(set.schoolId || '');
  document.getElementById('accName').value = escapeHtml(acc.name || '');
  document.getElementById('accRole').value = escapeHtml(acc.role || '');
  document.getElementById('accEmail').value = escapeHtml(acc.email || '');

  document.getElementById('save').addEventListener('click', async () => {
    // Get and validate all inputs
    const childNameInput = document.getElementById('childName').value;
    const parentIdInput = document.getElementById('parentId').value;
    const schoolIdInput = document.getElementById('schoolId').value;
    const accNameInput = document.getElementById('accName').value;
    const accRoleInput = document.getElementById('accRole').value;
    const accEmailInput = document.getElementById('accEmail').value;

    // Validate child info
    const childNameResult = validateName(childNameInput, 100);
    const parentIdResult = validateId(parentIdInput, 50);
    const schoolIdResult = validateId(schoolIdInput, 50);

    // Validate account info
    const accNameResult = validateName(accNameInput, 100);
    const accRoleResult = validateName(accRoleInput, 100);
    const accEmailResult = validateEmail(accEmailInput);

    // Collect validation errors
    const errors = [];
    if (!childNameResult.valid) errors.push('Child Name: ' + childNameResult.error);
    if (!parentIdResult.valid) errors.push('Parent ID: ' + parentIdResult.error);
    if (!schoolIdResult.valid) errors.push('School ID: ' + schoolIdResult.error);
    if (!accNameResult.valid) errors.push('Account Name: ' + accNameResult.error);
    if (!accRoleResult.valid) errors.push('Role: ' + accRoleResult.error);
    if (!accEmailResult.valid) errors.push('Email: ' + accEmailResult.error);

    // Show errors if any
    if (errors.length > 0) {
      alert('Validation errors:\n' + errors.join('\n'));
      return;
    }

    // Sanitize and save validated data
    const payload = {
      [K.SETTINGS]: {
        childName: childNameResult.name,
        parentId: parentIdResult.id,
        schoolId: schoolIdResult.id
      },
      [K.ACCOUNT]: {
        name: accNameResult.name,
        role: accRoleResult.name,
        email: accEmailResult.email
      }
    };
    
    await chrome.storage.local.set(payload);
    alert('Settings saved successfully.');
  });
});
