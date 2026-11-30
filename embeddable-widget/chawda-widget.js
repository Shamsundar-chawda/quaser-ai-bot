/**
 * CHAWDA AI - Embeddable Widget
 * Drop this script into any website or web app to embed the CHAWDA AI Chatbot.
 * 
 * Usage:
 * <script src="http://localhost:8000/chawda-widget.js" data-api="http://localhost:8000"></script>
 */

(function () {
  if (window.ChawdaBot) return;

  // Retrieve API URL from script tag attribute or fallback to origin
  const currentScript = document.currentScript;
  const API_BASE = (currentScript && currentScript.getAttribute("data-api")) || "http://localhost:8000";
  const PRIMARY_COLOR = (currentScript && currentScript.getAttribute("data-color")) || "#3b82f6";

  // Inject Stylesheet
  const style = document.createElement("style");
  style.id = "chawda-widget-styles";
  style.innerHTML = `
    .chawda-widget-container * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .chawda-launcher-btn {
      position: fixed;
      bottom: 24px;
      right: 24px;
      width: 62px;
      height: 62px;
      border-radius: 50%;
      background: linear-gradient(135deg, #2563eb, #7c3aed);
      box-shadow: 0 8px 24px rgba(37, 99, 235, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      z-index: 999999;
      transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
      border: 2px solid rgba(255, 255, 255, 0.2);
    }
    .chawda-launcher-btn:hover {
      transform: scale(1.08) translateY(-2px);
      box-shadow: 0 12px 30px rgba(124, 58, 237, 0.5);
    }
    .chawda-launcher-icon {
      width: 32px;
      height: 32px;
      fill: #ffffff;
      transition: transform 0.3s ease;
    }
    .chawda-badge {
      position: absolute;
      top: -2px;
      right: -2px;
      background: #10b981;
      border: 2px solid #ffffff;
      width: 14px;
      height: 14px;
      border-radius: 50%;
    }
    .chawda-chat-window {
      position: fixed;
      bottom: 100px;
      right: 24px;
      width: 390px;
      height: 620px;
      max-width: calc(100vw - 32px);
      max-height: calc(100vh - 120px);
      background: #0f172a;
      border-radius: 20px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      z-index: 999999;
      opacity: 0;
      transform: translateY(20px) scale(0.95);
      pointer-events: none;
      transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .chawda-chat-window.open {
      opacity: 1;
      transform: translateY(0) scale(1);
      pointer-events: auto;
    }
    .chawda-header {
      background: linear-gradient(135deg, #1e293b, #0f172a);
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .chawda-header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .chawda-avatar {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: linear-gradient(135deg, #3b82f6, #8b5cf6);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      color: white;
      font-size: 14px;
      box-shadow: 0 2px 8px rgba(59, 130, 246, 0.4);
    }
    .chawda-title {
      font-size: 15px;
      font-weight: 700;
      color: #f8fafc;
      margin: 0;
    }
    .chawda-subtitle {
      font-size: 11px;
      color: #94a3b8;
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 2px;
    }
    .chawda-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #10b981;
    }
    .chawda-header-actions button {
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      padding: 6px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .chawda-header-actions button:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
    }
    .chawda-messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: #090e17;
    }
    .chawda-msg {
      max-width: 86%;
      padding: 11px 15px;
      border-radius: 14px;
      font-size: 13.5px;
      line-height: 1.5;
      word-break: break-word;
    }
    .chawda-msg-bot {
      align-self: flex-start;
      background: #1e293b;
      color: #f1f5f9;
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-bottom-left-radius: 4px;
    }
    .chawda-msg-user {
      align-self: flex-end;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #ffffff;
      border-bottom-right-radius: 4px;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
    }
    .chawda-citations {
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .chawda-citation-tag {
      font-size: 10px;
      background: rgba(59, 130, 246, 0.15);
      color: #60a5fa;
      border: 1px solid rgba(59, 130, 246, 0.3);
      padding: 2px 7px;
      border-radius: 6px;
      text-decoration: none;
    }
    .chawda-doc-status {
      font-size: 11px;
      padding: 6px 12px;
      background: rgba(30, 41, 59, 0.7);
      border-top: 1px solid rgba(255, 255, 255, 0.05);
      color: #94a3b8;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .chawda-input-area {
      padding: 12px;
      background: #0f172a;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .chawda-input {
      flex: 1;
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 10px;
      padding: 10px 14px;
      color: #ffffff;
      font-size: 13.5px;
      outline: none;
      transition: border 0.2s;
    }
    .chawda-input:focus {
      border-color: #3b82f6;
    }
    .chawda-btn-icon {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #94a3b8;
      width: 38px;
      height: 38px;
      border-radius: 10px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }
    .chawda-btn-icon:hover {
      background: #334155;
      color: #ffffff;
    }
    .chawda-btn-send {
      background: linear-gradient(135deg, #2563eb, #7c3aed);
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
    .chawda-btn-send:hover {
      opacity: 0.9;
      transform: scale(1.05);
    }
    .chawda-typing {
      display: inline-block;
      width: 6px;
      height: 6px;
      background: #38bdf8;
      border-radius: 50%;
      animation: chawda-pulse 1s infinite;
      margin-left: 4px;
    }
    @keyframes chawda-pulse {
      0%, 100% { opacity: 0.2; transform: scale(0.8); }
      50% { opacity: 1; transform: scale(1.2); }
    }
  `;
  document.head.appendChild(style);

  // Widget Container Element
  const container = document.createElement("div");
  container.className = "chawda-widget-container";
  container.innerHTML = `
    <div class="chawda-chat-window" id="chawda-window">
      <div class="chawda-header">
        <div class="chawda-header-left">
          <div class="chawda-avatar">C</div>
          <div>
            <div class="chawda-title">CHAWDA AI</div>
            <div class="chawda-subtitle">
              <span class="chawda-status-dot"></span>
              Universal AI & Documents
            </div>
          </div>
        </div>
        <div class="chawda-header-actions">
          <button id="chawda-close-btn" title="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="chawda-messages" id="chawda-messages">
        <div class="chawda-msg chawda-msg-bot">
          👋 Hello! I am <strong>CHAWDA</strong>. I can answer any question and analyze PDFs, Word docs, code, and text files. Ask me anything or attach a file!
        </div>
      </div>

      <div class="chawda-doc-status" id="chawda-doc-status">
        <span id="chawda-doc-info">📄 No documents loaded</span>
        <label style="cursor: pointer; color: #60a5fa;" title="Upload PDF or Doc">
          + Upload File
          <input type="file" id="chawda-file-input" style="display: none;" multiple accept=".pdf,.docx,.txt,.md,.csv,.py,.js,.json" />
        </label>
      </div>

      <div class="chawda-input-area">
        <input type="text" class="chawda-input" id="chawda-user-input" placeholder="Ask CHAWDA anything..." />
        <button class="chawda-btn-send" id="chawda-send-btn" title="Send message">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>
    </div>

    <div class="chawda-launcher-btn" id="chawda-launcher">
      <span class="chawda-badge"></span>
      <svg class="chawda-launcher-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
    </div>
  `;
  document.body.appendChild(container);

  // Widget Logic & State
  const launcher = document.getElementById("chawda-launcher");
  const win = document.getElementById("chawda-window");
  const closeBtn = document.getElementById("chawda-close-btn");
  const input = document.getElementById("chawda-user-input");
  const sendBtn = document.getElementById("chawda-send-btn");
  const messagesBox = document.getElementById("chawda-messages");
  const fileInput = document.getElementById("chawda-file-input");
  const docInfo = document.getElementById("chawda-doc-info");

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

  // Sync document count
  async function refreshDocs() {
    try {
      const res = await fetch(`${API_BASE}/api/documents`);
      if (res.ok) {
        const data = await res.json();
        const count = data.document_count || 0;
        docInfo.innerText = count > 0 ? `📁 ${count} document${count > 1 ? "s" : ""} active` : "📄 No documents loaded";
      }
    } catch (e) {
      // Backend may be starting or offline
    }
  }
  refreshDocs();

  // File Upload
  fileInput.addEventListener("change", async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    docInfo.innerText = "⏳ Ingesting documents...";
    try {
      const res = await fetch(`${API_BASE}/api/upload`, {
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        refreshDocs();
        appendMessage("bot", `✅ Successfully ingested **${data.uploaded.length}** document(s). You can now ask questions about them!`);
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
    msg.className = `chawda-msg chawda-msg-${sender}`;

    // Basic markdown conversion for bold and links
    let formatted = text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/`(.*?)`/g, "<code style='background:rgba(255,255,255,0.1);padding:1px 4px;border-radius:3px;'>$1</code>")
      .replace(/\n/g, "<br/>");

    msg.innerHTML = formatted;

    if (citations && citations.length > 0) {
      const citWrap = document.createElement("div");
      citWrap.className = "chawda-citations";
      citations.forEach((c) => {
        const tag = document.createElement("span");
        tag.className = "chawda-citation-tag";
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

    // Bot placeholder message
    isGenerating = true;
    const botMsg = appendMessage("bot", "");
    botMsg.innerHTML = "Thinking... <span class=\"chawda-typing\"></span>";

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: chatHistory,
          stream: true,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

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

      // Append citations if any
      if (citations.length > 0) {
        const citWrap = document.createElement("div");
        citWrap.className = "chawda-citations";
        citations.forEach((c) => {
          const tag = document.createElement("span");
          tag.className = "chawda-citation-tag";
          tag.innerText = `📄 ${c.filename}${c.page_number ? " p." + c.page_number : ""}`;
          citWrap.appendChild(tag);
        });
        botMsg.appendChild(citWrap);
      }

      chatHistory.push({ role: "assistant", content: fullReply });
    } catch (err) {
      botMsg.innerText = `Error connecting to CHAWDA: ${err.message}. Ensure backend is running.`;
    } finally {
      isGenerating = false;
    }
  }

  sendBtn.addEventListener("click", handleSend);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSend();
  });

  // Expose Global API for programmatic control
  window.ChawdaBot = {
    open: () => toggleChat(true),
    close: () => toggleChat(false),
    toggle: () => toggleChat(),
    sendMessage: (msg) => {
      input.value = msg;
      handleSend();
    },
    refreshDocuments: refreshDocs,
  };
})();
