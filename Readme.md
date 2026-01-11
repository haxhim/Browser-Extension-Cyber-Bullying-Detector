<!-- HERO -->
<p align="center">
  <img src="https://img.shields.io/badge/Cyberbullying%20Protector-Chrome%20Extension-blue?style=for-the-badge&logo=googlechrome&logoColor=white">
</p>

<h1 align="center">🛡️ Cyberbullying Protector</h1>

<p align="center">
  A privacy-focused Chrome extension that scans web pages for <b>abusive or toxic language</b>, logs detections locally,
  provides a <b>clean popup dashboard</b>, and optionally sends <b>sanitized detection payloads</b> to a webhook 
  such as n8n for automation and parental monitoring.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-orange?style=for-the-badge&logo=googlechrome">
  <img src="https://img.shields.io/badge/Real--time-Content%20Scanning-green?style=for-the-badge&logo=graphql">
  <img src="https://img.shields.io/badge/Webhook-n8n-blueviolet?style=for-the-badge&logo=apache">
  <img src="https://img.shields.io/badge/License-MIT-red?style=for-the-badge">
</p>

---

## 📸 Extension Screenshots

<details>
<summary><b>📷 Click to view UI previews</b></summary><br>

### **Popup Dashboard**
<p align="center">
<img src="https://raw.githubusercontent.com/haxhim/Browser-Extension-Cyber-Bullying-Detector/refs/heads/main/latest%20plugin(ver3)/project%20extension/assetes/Extension-Preview.png" width="460">
</p>

### **Options Page**
<p align="center">
<img src="https://raw.githubusercontent.com/haxhim/Browser-Extension-Cyber-Bullying-Detector/refs/heads/main/latest%20plugin(ver3)/project%20extension/assetes/Settings-Preview.png" width="460">
</p>

</details>

---

## 🚀 Features

- 🛡️ Real-time toxic/abusive language scanning  
- 📥 Local storage logging (chrome.storage.local)  
- 🔔 Optional webhook forwarding (sanitized payloads)  
- 📊 Popup dashboard for quick monitoring  
- ⚙️ Full settings page (child info, webhook test, word list update)  
- 🔒 Strict data sanitization & privacy-first design  
- 🌐 Works on any website automatically  

---

## 🏗️ Project Architecture
```markdown
project extension/
│
├── content.js # Page scanning, detection logic, webhook
├── popup.html # Popup UI (dashboard)
├── popup.js
├── popup.css
│
├── options.html # Settings page
├── options.js
│
├── security.js # Sanitization + validation utilities
│
└── manifest.json # Chrome extension manifest (MV3)
```


---

## 🔄 How It Works (Flow)

1. **Content script loads on every webpage**  
   - Initializes settings  
   - Fetches/updates bad words list  

2. **Extension scans visible text periodically**  
   - Normalizes the text  
   - Checks against the bad-words list  

3. **When abusive content is detected:**  
   - Builds a *sanitized* detection object  
   - Saves it to `chrome.storage.local`  
   - Optionally sends sanitized payload → webhook (n8n, Zapier, custom API)  
   - Displays subtle toast feedback  

4. **Popup dashboard**  
   - Displays logs  
   - Lets user update word lists  
   - Test webhook  
   - Save child info  

5. **Options page**  
   - Persistent configuration  
   - Input validation ensured  

---

## 🔌 Installation (Load Unpacked)

1. Open **Chrome / Chromium**  
2. Go to: **Extensions → Enable Developer Mode**  
3. Click **Load Unpacked**  
4. Choose:
```yaml 
c:\Users\User\Download\latest plugin(ver3)\project extension\
```

5. Open any webpage → scanning runs instantly  
6. Click the extension icon to open the dashboard  

---

## ⚙️ Configuration Guide
n8n setup :
```n8n
const webhookUrl ={change to n8n url webhook}
```
!!You need to change to recive the input from the plugin
### 🔸 Bad Words API Source  
File: `content.js`

Find:

```js
const BAD_WORDS_API = "your_bad_words_api_endpoint_here";
API Response format (any of the two):
```
```json
Copy code
["word1", "word2"]
or

json
Copy code
[{ "word": "word1" }, { "word": "word2" }]
🔸 Webhook URL
File: content.js (in sendToWebhook)
```
You may:

Hardcode the URL, or

Update to load webhook from chrome.storage using the options page

🔸 Storage Keys
Data	Key Name
Detections	cbp_detections
Settings	cbp_settings

🧠 Modify Detection Behaviour
🔧 Text Normalization & Match Logic
File: content.js

Functions:
```
normalizeText()

containsToxicWords()

Edit these to add:

fuzzy matching

regex patterns

AI API analysis

🔧 Severity Rules
```
File: content.js

Function:
```
calculateSeverity()
```

Customize severity mapping based on your needs.

🔧 Detection Payload Schema
Files:
```
content.js → createDetection()

security.js → sanitizeDetection()
```
⚠️ Keep both files updated together for consistency.

🔧 UI Updates
```
Popup UI:

popup.html, popup.js, popup.css

Options UI:

options.html, options.js
```
## 🧪 Testing & Debugging
🔍 Check Content Script Logs
Chrome DevTools → Console (on any webpage)

🔍 Popup Console
Open popup → Right-click → Inspect

🔍 View Stored Data
DevTools → Console:

js
Copy code
chrome.storage.local.get(null, console.log)
🔔 Test Webhook
Popup → Test Webhook button
Sends a sanitized sample detection.

## 🔒 Security & Privacy Notes
All detections sanitized by security.js

Payloads truncated to prevent PII leaks

Webhook receivers should only accept sanitized fields

Review manifest.json permissions to keep them minimal

## 📦 Deployment Checklist
Set BAD_WORDS_API

Set Webhook URL

Verify icons + manifest fields

Test storage, scanning, and webhook

Optional: add UI for endpoint configuration

## 💡 Developer Tips
Change scan interval in content.js

Implement AI-powered toxicity via external API

Keep sanitizer logic centralized in security.js

Validate all input on Options page

## 📁 Project Structure
```pgsql
Copy code
/
├── project extension/
│   ├── content.js
│   ├── popup.html
│   ├── popup.js
│   ├── popup.css
│   ├── options.html
│   ├── options.js
│   ├── security.js
│   └── manifest.json
└── README.md
```
## 🤝 Contributing
Pull requests are welcome!
For major changes, open an issue first.

## 📄 License
This project is licensed under the MIT License.

<p align="center"> Made with ❤️ by <b>Hashim</b> </p> 
