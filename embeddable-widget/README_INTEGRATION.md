# 🔌 Adding QUASER AI to Your Personal Projects

QUASER is engineered to be portable and modular. You can integrate QUASER into **any** personal project using 4 methods:

---

## Method 1: The 1-Line Drop-in Widget (Easiest)

Add this tag before `</body>` on any HTML page, portfolio, dashboard, WordPress, or Webflow site:

```html
<script src="http://localhost:8000/quaser-widget.js" data-api="http://localhost:8000"></script>
```

### Programmatic Control:
```javascript
// Open the chat window
window.QuaserBot.open();

// Close the chat window
window.QuaserBot.close();

// Toggle chat window open / closed
window.QuaserBot.toggle();

// Send an automatic question
window.QuaserBot.sendMessage("Explain the key highlights of the uploaded PDF");

// Refresh active documents count
window.QuaserBot.refreshDocuments();
```

*(Note: `window.ChawdaBot` is retained as an alias for backward compatibility.)*

---

## Method 2: React / Next.js Integration

Create a component `QuaserBot.jsx`:

```jsx
import { useEffect } from 'react';

export default function QuaserBot({ apiUrl = "http://localhost:8000" }) {
  useEffect(() => {
    const script = document.createElement("script");
    script.src = `${apiUrl}/quaser-widget.js`;
    script.setAttribute("data-api", apiUrl);
    script.async = true;
    document.body.appendChild(script);

    return () => {
      // Clean up script if component unmounts
      const existing = document.getElementById("quaser-widget-styles");
      if (existing) existing.remove();
    };
  }, [apiUrl]);

  return null;
}
```

Use in your React application:
```jsx
import QuaserBot from './components/QuaserBot';

function App() {
  return (
    <div>
      <h1>My Personal Web App</h1>
      <QuaserBot />
    </div>
  );
}
```

---

## Method 3: Direct REST API (cURL, Fetch, or Axios)

Send questions directly to the backend from your server or frontend:

```bash
curl -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Summarize the key findings from my uploaded documents",
    "stream": false,
    "top_k": 3
  }'
```

Response JSON:
```json
{
  "reply": "Based on Section 2 of your uploaded document...",
  "citations": [
    {
      "filename": "Financial_Report_Q4.pdf",
      "page_number": 4,
      "relevance_pct": 94,
      "score": 8.7
    }
  ],
  "provider": "gemini",
  "model": "gemini-3.8-flash"
}
```

---

## Method 4: Python Backend Integration

```python
import requests

response = requests.post("http://localhost:8000/api/chat", json={
    "message": "What are the core technical specifications?",
    "stream": False
})

data = response.json()
print("QUASER:", data["reply"])
for citation in data["citations"]:
    print(f"  • Source: {citation['filename']} (p. {citation.get('page_number')})")
```
