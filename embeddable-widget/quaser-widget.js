/**
 * QUASER AI - Embeddable Widget
 * Drop this script into any website or web app to embed the QUASER AI Chatbot.
 * 
 * Usage:
 * <script src="http://localhost:8000/quaser-widget.js" data-api="http://localhost:8000"></script>
 */

(function () {
  if (window.QuaserBot) return;

  // Retrieve API URL from script tag attribute or fallback to origin
  const currentScript = document.currentScript;
  const API_BASE = (currentScript && currentScript.getAttribute("data-api")) || "http://localhost:8000";

  // Inject Widget Stylesheet
  const style = document.createElement("style");
  style.id = "quaser-widget-styles";
  style.innerHTML = `
    .quaser-widget-container * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .quaser-launcher-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      box-shadow: 0 8px 24px rgba(99, 102, 241, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 999999;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      border: 1px solid rgba(255, 255, 255, 0.25);
    }
    .quaser-launcher-btn:hover {
      transform: scale(1.08) translateY(-2px);
      box-shadow: 0 12px 30px rgba(139, 92, 246, 0.55);
    }
    .quaser-launcher-icon {
      width: 26px;
      height: 26px;
      fill: none;
      stroke: #ffffff;
      stroke-width: 2;
    }
    .quaser-badge {
      position: absolute;
      top: -1px;
      right: -1px;
      background: #10b981;
      border: 2px solid #09090b;
      width: 14px;
      height: 14px;
      border-radius: 50%;
    }
    .quaser-chat-window {
      position: fixed;
      bottom: 96px;
      right: 24px;
      width: 400px;
      height: 640px;
      max-width: calc(100vw - 32px);
      max-height: calc(100vh - 120px);
      background: #09090b;
      border-radius: 18px;
      box-shadow: 0 24px 48px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.12);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      z-index: 999999;
      opacity: 0;
      transform: translateY(18px) scale(0.96);
      pointer-events: none;
      transition: opacity 0.22s cubic-bezier(0.16, 1, 0.3, 1), transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .quaser-chat-window.open {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
    }
    .quaser-header {
      background: #111114;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .quaser-header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .quaser-avatar {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: linear-gradient(135deg, #6366f1, #a855f7);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      color: white;
      font-size: 15px;
      box-shadow: 0 2px 8px rgba(99, 102, 241, 0.4);
    }
    .quaser-title {
      font-size: 15px;
      font-weight: 700;
      color: #f4f4f5;
      margin: 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .quaser-subtitle {
      font-size: 11px;
      color: #71717a;
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: 2px;
    }
    .quaser-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #10b981;
    }
    .quaser-header-actions button {
      background: transparent;
      border: none;
      color: #71717a;
      cursor: pointer;
      padding: 6px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .quaser-header-actions button:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.08);
    }
    .quaser-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      background: #09090b;
    }
    .quaser-msg {
      max-width: 86%;
      padding: 11px 15px;
      border-radius: 14px;
      font-size: 13.5px;
      line-height: 1.55;
      word-break: break-word;
    }
    .quaser-msg-bot {
      align-self: flex-start;
      background: #18181b;
      color: #f4f4f5;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-bottom-left-radius: 4px;
    }
    .quaser-msg-user {
      align-self: flex-end;
      background: #27272a;
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-bottom-right-radius: 4px;
    }
    .quaser-citations {
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .quaser-citation-tag {
      font-size: 10.5px;
      background: rgba(99, 102, 241, 0.12);
      color: #a5b4fc;
      border: 1px solid rgba(99, 102, 241, 0.3);
      padding: 2px 7px;
      border-radius: 6px;
      text-decoration: none;
    }
    .quaser-doc-status {
      font-size: 11.5px;
      padding: 7px 14px;
      background: #111114;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      color: #71717a;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .quaser-input-area {
      padding: 12px;
      background: #111114;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .quaser-input {
      flex: 1;
      background: #18181b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 10px 14px;
      color: #ffffff;
      font-size: 13.5px;
      outline: none;
      transition: border 0.2s;
    }
    .quaser-input:focus {
      border-color: #6366f1;
    }
    .quaser-btn-send {
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border: none;
      color: #ffffff;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .quaser-btn-send:hover {
      opacity: 0.92;
      transform: scale(1.04);
    }
    .quaser-typing {
      display: inline-block;
      width: 6px;
      height: 6px;
      background: #818cf8;
      border-radius: 50%;
      animation: quaser-pulse 1s infinite;
      margin-left: 4px;
    }
    @keyframes quaser-pulse {
      0%, 100% { opacity: 0.2; transform: scale(0.8); }
      50% { opacity: 1; transform: scale(1.2); }
    }
  `;
  document.head.appendChild(style);

  // Widget Container Element
  const container = document.createElement("div");
  container.className = "quaser-widget-container";
  container.innerHTML = `
    <div class="quaser-chat-window" id="quaser-window">
      <div class="quaser-header">
        <div class="quaser-header-left">
          <div class="quaser-avatar">Q</div>
          <div>
            <div class="quaser-title">
              QUASER AI
              <span style="font-size: 10px; font-weight: 500; color: #a1a1aa; background: rgba(255,255,255,0.08); padding: 1px 5px; border-radius: 4px;">3.8</span>
            </div>
            <div class="quaser-subtitle">
              <span class="quaser-status-dot"></span>
              Universal Intelligence & Documents
            </div>
          </div>
        </div>
        <div class="quaser-header-actions">
          <button id="quaser-close-btn" title="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="quaser-messages" id="quaser-messages">
        <div class="quaser-msg quaser-msg-bot">
          👋 Hello! I am <strong>QUASER</strong>. I can answer any question and analyze PDFs, Word docs, code, and datasets. Ask me anything or attach a file!
        </div>
      </div>

      <div class="quaser-doc-status" id="quaser-doc-status">
        <span id="quaser-doc-info">📄 No documents indexed</span>
        <label style="cursor: pointer; color: #818cf8; font-weight: 600;" title="Upload PDF or Doc">
          + Add File
          <input type="file" id="quaser-file-input" style="display: none;" multiple accept=".pdf,.docx,.doc,.txt,.md,.csv,.py,.js,.ts,.json" />
        </label>
      </div>

      <div class="quaser-input-area">
        <input type="text" class="quaser-input" id="quaser-user-input" placeholder="Ask QUASER anything..." />
        <button class="quaser-btn-send" id="quaser-send-btn" title="Send message">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>
    </div>

    <div class="quaser-launcher-btn" id="quaser-launcher" title="Chat with QUASER AI">
      <span class="quaser-badge"></span>
      <svg class="quaser-launcher-icon" viewBox="0 0 24 24">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
    </div>
  `;
  document.body.appendChild(container);

  // Widget State & Handlers
  const launcher = document.getElementById("quaser-launcher");
  const win = document.getElementById("quaser-window");
  const closeBtn = document.getElementById("quaser-close-btn");
  const input = document.getElementById("quaser-user-input");
  const sendBtn = document.getElementById("quaser-send-btn");
  const messagesBox = document.getElementById("quaser-messages");
  const fileInput = document.getElementById("quaser-file-input");
  const docInfo = document.getElementById("quaser-doc-info");

  let isOpen = false;
  let chatHistory = [];
  let isGenerating = false;

  function toggleChat(openState) {
    isOpen = typeof openState === "boolean" ? openState : !isOpen;
    if (isOpen) {
      win.classList.add("open");
      input.focus();
    } else {
      win.classList.remove("open");
    }
  }

  launcher.addEventListener("click", () => toggleChat());
  closeBtn.addEventListener("click", () => toggleChat(false));

  async function refreshDocs() {
    try {
      const res = await fetch(`${API_BASE}/api/documents`);
      if (res.ok) {
        const data = await res.json();
        const count = data.document_count || 0;
        docInfo.innerText = count > 0 ? `📁 ${count} document${count > 1 ? "s" : ""} active` : "📄 No documents indexed";
      }
    } catch (e) {}
  }
  refreshDocs();

  fileInput.addEventListener("change", async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    docInfo.innerText = "⏳ Ingesting...";
    try {
      const res = await fetch(`${API_BASE}/api/upload`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        refreshDocs();
        appendMessage("bot", `✅ Ingested **${data.uploaded.length}** document(s). You can now ask questions grounded in these files!`);
      } else {
        docInfo.innerText = "⚠️ Upload failed";
      }
    } catch (err) {
      docInfo.innerText = "⚠️ Connection error";
    }
    fileInput.value = "";
  });

  function appendMessage(sender, text, citations = []) {
    const msg = document.createElement("div");
    msg.className = `quaser-msg quaser-msg-${sender}`;

    let formatted = text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/`(.*?)`/g, "<code style='background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;'>$1</code>")
      .replace(/\n/g, "<br/>");

    msg.innerHTML = formatted;

    if (citations && citations.length > 0) {
      const citWrap = document.createElement("div");
      citWrap.className = "quaser-citations";
      citations.forEach((c) => {
        const tag = document.createElement("span");
        tag.className = "quaser-citation-tag";
        tag.innerText = `📄 ${c.filename}${c.page_number ? " p." + c.page_number : ""}`;
        citWrap.appendChild(tag);
      });
      msg.appendChild(citWrap);
    }

    messagesBox.appendChild(msg);
    messagesBox.scrollTop = messagesBox.scrollHeight;
    return msg;
  }

  async function handleSend() {
    const text = input.value.trim();
    if (!text || isGenerating) return;

    input.value = "";
    appendMessage("user", text);
    chatHistory.push({ role: "user", content: text });

    isGenerating = true;
    const botMsg = appendMessage("bot", "");
    botMsg.innerHTML = "Thinking... <span class=\"quaser-typing\"></span>";

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: chatHistory.slice(-6),
          stream: true,
        }),
      });

      if (!res.ok) throw new Error(`Server returned ${res.status}`);

      botMsg.innerHTML = "";
      let fullReply = "";
      let citations = [];

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let renderScheduled = false;

      function renderWidgetReply() {
        if (renderScheduled) return;
        renderScheduled = true;
        requestAnimationFrame(() => {
          renderScheduled = false;
          botMsg.innerHTML = fullReply
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>")
            .replace(/\n/g, "<br/>");
          messagesBox.scrollTop = messagesBox.scrollHeight;
        });
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop();

        for (const ev of events) {
          const lines = ev.split("\n");
          let eventType = "message";
          let dataStr = "";

          for (const line of lines) {
            if (line.startsWith("event: ")) eventType = line.slice(7).trim();
            if (line.startsWith("data: ")) dataStr = line.slice(6).trim();
          }

          if (eventType === "citations" && dataStr) {
            try {
              const citData = JSON.parse(dataStr);
              citations = citData.citations || [];
            } catch (e) {}
          } else if (eventType === "token" && dataStr) {
            try {
              const tokData = JSON.parse(dataStr);
              fullReply += tokData.token || "";
              renderWidgetReply();
            } catch (e) {}
          }
        }
      }

      if (citations.length > 0) {
        const citWrap = document.createElement("div");
        citWrap.className = "quaser-citations";
        citations.forEach((c) => {
          const tag = document.createElement("span");
          tag.className = "quaser-citation-tag";
          tag.innerText = `📄 ${c.filename}${c.page_number ? " p." + c.page_number : ""}`;
          citWrap.appendChild(tag);
        });
        botMsg.appendChild(citWrap);
      }

      chatHistory.push({ role: "assistant", content: fullReply });
    } catch (err) {
      botMsg.innerText = `Error connecting to QUASER: ${err.message}.`;
    } finally {
      isGenerating = false;
    }
  }

  sendBtn.addEventListener("click", handleSend);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSend();
  });

  // Global APIs
  const apiObj = {
    open: () => toggleChat(true),
    close: () => toggleChat(false),
    toggle: () => toggleChat(),
    sendMessage: (msg) => {
      input.value = msg;
      handleSend();
    },
    refreshDocuments: refreshDocs,
  };

  window.QuaserBot = apiObj;
  window.ChawdaBot = apiObj; // backward compatibility
})();
