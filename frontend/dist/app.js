/**
 * QUASER AI - Professional ChatGPT/Claude/Cursor-grade Frontend Controller
 * Features:
 * - Multi-session chat history with persistence & switching
 * - Collapsible ChatGPT-style sidebar with Chats and Knowledge tabs
 * - Floating bottom input capsule with attached-files preview tray
 * - Document RAG ingestion (PDF, Word, Code, CSV, Markdown)
 * - Server-Sent Events (SSE) streaming with live Markdown & code highlighting
 * - Speech-to-Text (Microphone) & Speech-Synthesis (TTS)
 * - Citation inspector modal & document previewer
 * - Embed modal with 1-line integration snippets
 */

// -------------------------------------------------------------
// Global Application State
// -------------------------------------------------------------
const state = {
  sessions: [],
  currentSessionId: null,
  chatHistory: [],
  documents: [],
  attachedFiles: [],
  isStreaming: false,
  activeSpeechUtterance: null,
  activeSpeechIndex: null,
  speechRecognition: null,
  isListening: false,
  developerUnlocked: false,
  adminPin: sessionStorage.getItem("quaser_admin_pin") || "",
  settings: {
    provider: "gemini",
    model_name: "gemini-3.8-flash",
    temperature: 0.7,
    has_gemini_key: false,
    has_openai_key: false,
    system_prompt: ""
  }
};

// -------------------------------------------------------------
// DOM Elements Map
// -------------------------------------------------------------
const elements = {
  // Sidebar & Layout
  sidebar: document.getElementById("sidebar"),
  btnCollapseSidebar: document.getElementById("btn-collapse-sidebar"),
  btnExpandSidebar: document.getElementById("btn-expand-sidebar"),
  btnSidebarNewChat: document.getElementById("btn-sidebar-new-chat"),
  tabBtnChats: document.getElementById("tab-btn-chats"),
  tabBtnDocs: document.getElementById("tab-btn-docs"),
  chatsPane: document.getElementById("chats-pane"),
  docsPane: document.getElementById("docs-pane"),
  chatHistoryList: document.getElementById("chat-history-list"),
  sidebarDropzone: document.getElementById("sidebar-dropzone"),
  sidebarFileInput: document.getElementById("sidebar-file-input"),
  sidebarDocList: document.getElementById("doc-list"),
  sidebarModelStatus: document.getElementById("sidebar-model-status"),
  sidebarDocCount: document.getElementById("sidebar-doc-count"),
  
  // Top Navbar
  modelPill: document.getElementById("model-pill"),
  modelNameText: document.getElementById("model-name-text"),
  docCountBadge: document.getElementById("doc-count-badge"),
  btnToggleDrawer: document.getElementById("btn-toggle-drawer"),
  btnTopEmbed: document.getElementById("btn-top-embed"),
  btnOpenEmbed: document.getElementById("btn-open-embed"),
  btnExportChat: document.getElementById("btn-export-chat"),
  btnTopSettings: document.getElementById("btn-top-settings"),
  btnOpenSettings: document.getElementById("btn-open-settings"),
  btnThemeToggle: document.getElementById("btn-theme-toggle"),

  // Feed & Messages
  messagesScroll: document.getElementById("messages-scroll"),
  messagesContainer: document.getElementById("messages-container"),
  heroEmpty: document.getElementById("hero-empty"),

  // Floating Input Capsule
  chatTextarea: document.getElementById("chat-textarea"),
  btnSend: document.getElementById("btn-send"),
  btnMic: document.getElementById("btn-mic"),
  btnAttach: document.getElementById("btn-attach"),
  fileInput: document.getElementById("file-input"),
  attachedFilesBar: document.getElementById("attached-files-bar"),

  // Slide-out Drawer
  docDrawer: document.getElementById("doc-drawer"),
  btnCloseDrawer: document.getElementById("btn-close-drawer"),
  drawerDocList: document.getElementById("drawer-doc-list"),
  btnDrawerClearDocs: document.getElementById("btn-drawer-clear-docs"),
  btnClearDocs: document.getElementById("btn-clear-docs"),
  dropzone: document.getElementById("dropzone"),
  dropzoneInput: document.getElementById("dropzone-input"),

  // Modals
  settingsModal: document.getElementById("settings-modal"),
  btnCloseSettings: document.getElementById("btn-close-settings"),
  btnSaveSettings: document.getElementById("btn-save-settings"),
  embedModal: document.getElementById("embed-modal"),
  btnCloseEmbed: document.getElementById("btn-close-embed"),
  citationModal: document.getElementById("citation-modal"),
  btnCloseCitation: document.getElementById("btn-close-citation"),
  previewModal: document.getElementById("preview-modal"),
  btnClosePreview: document.getElementById("btn-close-preview"),
  toastContainer: document.getElementById("toast-container")
};

// -------------------------------------------------------------
// Markdown & Highlight Configuration
// -------------------------------------------------------------
if (window.marked) {
  window.marked.setOptions({
    gfm: true,
    breaks: true,
    highlight: function (code, lang) {
      if (window.hljs && lang && window.hljs.getLanguage(lang)) {
        try {
          return window.hljs.highlight(code, { language: lang }).value;
        } catch (e) {}
      }
      return code;
    }
  });
}

// -------------------------------------------------------------
// Toast Notifications
// -------------------------------------------------------------
function showToast(message, type = "info") {
  if (!elements.toastContainer) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  const icon = type === "success" ? "✅" : type === "error" ? "⚠️" : "💡";
  toast.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;
  elements.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

// -------------------------------------------------------------
// Application Initialization
// -------------------------------------------------------------
async function initApp() {
  // Purge any stored keys from client storage to prevent leakage
  try {
    localStorage.removeItem("quaser_gemini_key");
    localStorage.removeItem("quaser_openai_key");
    localStorage.removeItem("chawda_gemini_key");
    localStorage.removeItem("chawda_openai_key");
  } catch (e) {}

  loadTheme();
  setupEventListeners();
  setupSpeechRecognition();
  loadSessions();
  await fetchSettings();
  await fetchDocuments();
}

// -------------------------------------------------------------
// Session Management (ChatGPT / Claude Style Multi-Chat)
// -------------------------------------------------------------
function loadSessions() {
  try {
    const raw = localStorage.getItem("quaser_chat_sessions") || localStorage.getItem("chawda_chat_sessions");
    state.sessions = raw ? JSON.parse(raw) : [];
  } catch (e) {
    state.sessions = [];
  }

  // Restore sidebar collapse state
  const isCollapsed = localStorage.getItem("quaser_sidebar_collapsed") === "true";
  if (isCollapsed && elements.sidebar) {
    elements.sidebar.classList.add("collapsed");
    if (elements.btnExpandSidebar) elements.btnExpandSidebar.style.display = "inline-flex";
  }

  if (state.sessions.length > 0) {
    switchToSession(state.sessions[0].id);
  } else {
    createNewSession(false);
  }
}

function saveSessions() {
  localStorage.setItem("quaser_chat_sessions", JSON.stringify(state.sessions));
  renderChatHistoryList();
}

function createNewSession(switchToIt = true) {
  const newSession = {
    id: "sess_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7),
    title: "New chat",
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: []
  };

  state.sessions.unshift(newSession);
  saveSessions();

  if (switchToIt) {
    switchToSession(newSession.id);
  }
  return newSession;
}

function switchToSession(sessionId) {
  const session = state.sessions.find(s => s.id === sessionId);
  if (!session) return;

  state.currentSessionId = session.id;
  state.chatHistory = session.messages || [];

  renderChatHistoryList();
  renderCurrentChatMessages();
}

function deleteSession(sessionId, e) {
  if (e) e.stopPropagation();
  state.sessions = state.sessions.filter(s => s.id !== sessionId);

  if (state.sessions.length === 0) {
    createNewSession(true);
  } else if (state.currentSessionId === sessionId) {
    switchToSession(state.sessions[0].id);
  } else {
    saveSessions();
  }
  showToast("Chat session deleted", "info");
}

function renderChatHistoryList() {
  if (!elements.chatHistoryList) return;
  elements.chatHistoryList.innerHTML = "";

  if (state.sessions.length === 0) {
    elements.chatHistoryList.innerHTML = `
      <div style="text-align: center; padding: 20px 8px; color: var(--text-dim); font-size: 12px;">
        No previous chats. Start a new conversation!
      </div>
    `;
    return;
  }

  state.sessions.forEach((s) => {
    const item = document.createElement("div");
    item.className = "chat-history-item" + (s.id === state.currentSessionId ? " active" : "");
    item.title = s.title || "New chat";

    item.innerHTML = `
      <svg class="chat-history-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <span class="chat-history-title">${escapeHtml(s.title || "New chat")}</span>
      <div class="chat-history-actions">
        <button class="chat-action-btn" title="Delete chat" onclick="deleteSession('${s.id}', event)">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
          </svg>
        </button>
      </div>
    `;

    item.addEventListener("click", () => switchToSession(s.id));
    elements.chatHistoryList.appendChild(item);
  });
}

function renderCurrentChatMessages() {
  if (!elements.messagesContainer) return;
  elements.messagesContainer.innerHTML = "";

  if (!state.chatHistory || state.chatHistory.length === 0) {
    if (elements.heroEmpty) elements.heroEmpty.style.display = "flex";
    return;
  }

  if (elements.heroEmpty) elements.heroEmpty.style.display = "none";

  state.chatHistory.forEach((msg) => {
    if (msg.role === "user") {
      appendUserMessage(msg.content, false);
    } else {
      appendStaticBotMessage(msg.content, msg.citations || []);
    }
  });

  scrollToBottom();
}

// -------------------------------------------------------------
// Event Listeners Setup
// -------------------------------------------------------------
function setupEventListeners() {
  // Sidebar Collapse / Expand
  if (elements.btnCollapseSidebar) {
    elements.btnCollapseSidebar.addEventListener("click", () => {
      elements.sidebar.classList.add("collapsed");
      if (elements.btnExpandSidebar) elements.btnExpandSidebar.style.display = "inline-flex";
      localStorage.setItem("quaser_sidebar_collapsed", "true");
    });
  }

  if (elements.btnExpandSidebar) {
    elements.btnExpandSidebar.addEventListener("click", () => {
      elements.sidebar.classList.remove("collapsed");
      elements.btnExpandSidebar.style.display = "none";
      localStorage.setItem("quaser_sidebar_collapsed", "false");
    });
  }

  // Sidebar Tabs (Chats vs Knowledge)
  if (elements.tabBtnChats && elements.tabBtnDocs) {
    elements.tabBtnChats.addEventListener("click", () => {
      elements.tabBtnChats.classList.add("active");
      elements.tabBtnDocs.classList.remove("active");
      if (elements.chatsPane) elements.chatsPane.style.display = "block";
      if (elements.docsPane) elements.docsPane.style.display = "none";
    });

    elements.tabBtnDocs.addEventListener("click", () => {
      elements.tabBtnDocs.classList.add("active");
      elements.tabBtnChats.classList.remove("active");
      if (elements.chatsPane) elements.chatsPane.style.display = "none";
      if (elements.docsPane) elements.docsPane.style.display = "block";
    });
  }

  // New Chat Buttons
  if (elements.btnSidebarNewChat) {
    elements.btnSidebarNewChat.addEventListener("click", () => handleNewChat());
  }

  // Keyboard shortcut Ctrl+K or Cmd+K for New Chat
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      handleNewChat();
    }
  });

  // Textarea input & Enter key
  if (elements.chatTextarea) {
    elements.chatTextarea.addEventListener("input", autoResizeTextarea);
    elements.chatTextarea.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });
  }

  if (elements.btnSend) {
    elements.btnSend.addEventListener("click", handleSendMessage);
  }

  // Attachment Buttons & File Inputs
  if (elements.btnAttach && elements.fileInput) {
    elements.btnAttach.addEventListener("click", () => elements.fileInput.click());
    elements.fileInput.addEventListener("change", (e) => handleFilesSelected(e.target.files));
  }

  if (elements.sidebarDropzone && elements.sidebarFileInput) {
    elements.sidebarDropzone.addEventListener("click", () => elements.sidebarFileInput.click());
    elements.sidebarFileInput.addEventListener("change", (e) => handleFileUpload(e.target.files));
    setupDropzone(elements.sidebarDropzone);
  }

  if (elements.dropzone && elements.dropzoneInput) {
    elements.dropzone.addEventListener("click", () => elements.dropzoneInput.click());
    elements.dropzoneInput.addEventListener("change", (e) => handleFileUpload(e.target.files));
    setupDropzone(elements.dropzone);
  }

  // Drawer Toggles
  if (elements.btnToggleDrawer) {
    elements.btnToggleDrawer.addEventListener("click", toggleDrawer);
  }
  if (elements.btnCloseDrawer) {
    elements.btnCloseDrawer.addEventListener("click", toggleDrawer);
  }

  // Clear Docs
  if (elements.btnClearDocs) {
    elements.btnClearDocs.addEventListener("click", handleClearAllDocs);
  }
  if (elements.btnDrawerClearDocs) {
    elements.btnDrawerClearDocs.addEventListener("click", handleClearAllDocs);
  }

  // Export Chat
  if (elements.btnExportChat) {
    elements.btnExportChat.addEventListener("click", handleExportChat);
  }

  // Theme Toggle
  if (elements.btnThemeToggle) {
    elements.btnThemeToggle.addEventListener("click", toggleTheme);
  }

  // Settings Modal Triggers
  const openSettings = () => {
    openModal(elements.settingsModal);
    updateSettingsUI();
  };
  if (elements.btnTopSettings) elements.btnTopSettings.addEventListener("click", openSettings);
  if (elements.btnOpenSettings) elements.btnOpenSettings.addEventListener("click", openSettings);
  if (elements.modelPill) elements.modelPill.addEventListener("click", openSettings);
  if (elements.btnCloseSettings) elements.btnCloseSettings.addEventListener("click", () => closeModal(elements.settingsModal));
  if (elements.btnSaveSettings) elements.btnSaveSettings.addEventListener("click", handleSaveSettings);

  // Embed Modal Triggers
  const openEmbed = () => openModal(elements.embedModal);
  if (elements.btnTopEmbed) elements.btnTopEmbed.addEventListener("click", openEmbed);
  if (elements.btnOpenEmbed) elements.btnOpenEmbed.addEventListener("click", openEmbed);
  if (elements.btnCloseEmbed) elements.btnCloseEmbed.addEventListener("click", () => closeModal(elements.embedModal));

  // Citation & Preview Modal Close
  if (elements.btnCloseCitation) elements.btnCloseCitation.addEventListener("click", () => closeModal(elements.citationModal));
  if (elements.btnClosePreview) elements.btnClosePreview.addEventListener("click", () => closeModal(elements.previewModal));

  // Embed Modal Tab Switching
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => (c.style.display = "none"));
      btn.classList.add("active");
      const targetId = btn.getAttribute("data-tab");
      const targetContent = document.getElementById(targetId);
      if (targetContent) targetContent.style.display = "block";
    });
  });

  // Prompt Cards in Hero Empty State
  document.querySelectorAll(".prompt-card[data-prompt]").forEach((card) => {
    card.addEventListener("click", () => {
      const prompt = card.getAttribute("data-prompt");
      if (elements.chatTextarea) {
        elements.chatTextarea.value = prompt;
        autoResizeTextarea();
        handleSendMessage();
      }
    });
  });

  // Developer Authentication Gate
  const btnUnlock = document.getElementById("btn-unlock-developer");
  if (btnUnlock) {
    btnUnlock.addEventListener("click", handleUnlockDeveloper);
  }
  const pinInput = document.getElementById("admin-pin-input");
  if (pinInput) {
    pinInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleUnlockDeveloper();
    });
  }
  const btnLock = document.getElementById("btn-lock-developer");
  if (btnLock) {
    btnLock.addEventListener("click", handleLockDeveloper);
  }

  // Test Key and Visibility Toggles in Settings
  const btnTestGemini = document.getElementById("btn-test-gemini");
  if (btnTestGemini) {
    btnTestGemini.addEventListener("click", () => runKeyTest("gemini"));
  }
  const btnTestOpenai = document.getElementById("btn-test-openai");
  if (btnTestOpenai) {
    btnTestOpenai.addEventListener("click", () => runKeyTest("openai"));
  }

  const btnTogGem = document.getElementById("btn-toggle-gemini-vis");
  if (btnTogGem) {
    btnTogGem.addEventListener("click", () => {
      const inp = document.getElementById("setting-gemini-key");
      inp.type = inp.type === "password" ? "text" : "password";
    });
  }
  const btnTogOai = document.getElementById("btn-toggle-openai-vis");
  if (btnTogOai) {
    btnTogOai.addEventListener("click", () => {
      const inp = document.getElementById("setting-openai-key");
      inp.type = inp.type === "password" ? "text" : "password";
    });
  }

  // Close modals when clicking on background backdrop
  [elements.settingsModal, elements.embedModal, elements.citationModal, elements.previewModal].forEach((modal) => {
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeModal(modal);
      });
    }
  });
}

function setupDropzone(dropzoneEl) {
  if (!dropzoneEl) return;
  ["dragenter", "dragover"].forEach((evt) => {
    dropzoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzoneEl.style.borderColor = "var(--accent-primary)";
      dropzoneEl.style.background = "var(--bg-glass-heavy)";
    });
  });
  ["dragleave", "drop"].forEach((evt) => {
    dropzoneEl.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzoneEl.style.borderColor = "";
      dropzoneEl.style.background = "";
    });
  });
  dropzoneEl.addEventListener("drop", (e) => {
    if (e.dataTransfer && e.dataTransfer.files) {
      handleFileUpload(e.dataTransfer.files);
    }
  });
}

function autoResizeTextarea() {
  const ta = elements.chatTextarea;
  if (!ta) return;
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight, 180) + "px";
}

function toggleDrawer() {
  if (elements.docDrawer) {
    elements.docDrawer.classList.toggle("open");
  }
}

function openModal(modal) {
  if (modal) modal.classList.add("active");
}

function closeModal(modal) {
  if (modal) modal.classList.remove("active");
}

// -------------------------------------------------------------
// Attached Files Preview Bar (Input Capsule)
// -------------------------------------------------------------
function handleFilesSelected(files) {
  if (!files || files.length === 0) return;
  // Automatically upload the selected files to the RAG knowledge index
  handleFileUpload(files);
}

function renderAttachedFiles() {
  if (!elements.attachedFilesBar) return;
  if (state.attachedFiles.length === 0) {
    elements.attachedFilesBar.style.display = "none";
    elements.attachedFilesBar.innerHTML = "";
    return;
  }

  elements.attachedFilesBar.style.display = "flex";
  elements.attachedFilesBar.innerHTML = "";

  state.attachedFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "attached-file-chip";
    const sizeKb = (file.size / 1024).toFixed(1);
    chip.innerHTML = `
      <span class="chip-icon">📄</span>
      <span class="chip-name" title="${file.name}">${file.name} (${sizeKb} KB)</span>
      <button class="chip-remove" onclick="removeAttachedFile(${index})">✕</button>
    `;
    elements.attachedFilesBar.appendChild(chip);
  });
}

window.removeAttachedFile = function (index) {
  state.attachedFiles.splice(index, 1);
  renderAttachedFiles();
};

// -------------------------------------------------------------
// Document Ingestion & RAG Management
// -------------------------------------------------------------
async function fetchDocuments() {
  try {
    const res = await fetch("/api/documents");
    if (!res.ok) return;
    const data = await res.json();
    state.documents = data.documents || [];
    renderDocumentsList();
  } catch (err) {
    console.error("Failed to fetch documents:", err);
  }
}

function renderDocumentsList() {
  const count = state.documents.length;
  const countLabel = count === 1 ? "1 Document" : `${count} Documents`;

  if (elements.docCountBadge) elements.docCountBadge.innerText = countLabel;
  if (elements.sidebarDocCount) elements.sidebarDocCount.innerText = `${count} docs`;

  const renderTarget = (containerEl) => {
    if (!containerEl) return;
    if (count === 0) {
      containerEl.innerHTML = `
        <div style="text-align: center; padding: 20px 8px; color: var(--text-dim); font-size: 12px; line-height: 1.5;">
          📄 No documents indexed yet.<br/>Upload PDFs, Word docs, code or datasets to ground QUASER's answers.
        </div>
      `;
      return;
    }

    containerEl.innerHTML = "";
    state.documents.forEach((doc) => {
      const card = document.createElement("div");
      card.className = "chat-history-item";
      card.style.flexDirection = "column";
      card.style.alignItems = "flex-start";
      card.style.gap = "4px";
      card.style.padding = "10px 12px";

      let badgeColor = "#38bdf8";
      if (doc.file_type === "PDF") badgeColor = "#f43f5e";
      else if (doc.file_type === "DOCX" || doc.file_type === "DOC") badgeColor = "#6366f1";
      else if (["PY", "JS", "TS", "JSON"].includes(doc.file_type)) badgeColor = "#10b981";

      const sizeKb = (doc.size_bytes / 1024).toFixed(1);

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
          <div style="display: flex; align-items: center; gap: 6px; overflow: hidden;">
            <span style="font-size: 9.5px; font-weight: 700; padding: 2px 5px; border-radius: 4px; background: rgba(255,255,255,0.08); color: ${badgeColor};">${doc.file_type}</span>
            <span style="font-size: 13px; font-weight: 500; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px;" title="${doc.filename}">${doc.filename}</span>
          </div>
          <div style="display: flex; align-items: center; gap: 4px;">
            <button class="chat-action-btn" title="Preview document" onclick="openDocPreview('${doc.doc_id}')" style="opacity: 0.8;">👁️</button>
            <button class="chat-action-btn" title="Delete document" onclick="deleteDocument('${doc.doc_id}')" style="opacity: 0.8;">🗑️</button>
          </div>
        </div>
        <div style="font-size: 11px; color: var(--text-tertiary); display: flex; gap: 8px;">
          <span>${sizeKb} KB</span>
          <span>•</span>
          <span>${doc.chunk_count} chunks</span>
          ${doc.page_count > 1 ? `<span>• ${doc.page_count} pgs</span>` : ""}
        </div>
      `;
      containerEl.appendChild(card);
    });
  };

  renderTarget(elements.sidebarDocList);
  renderTarget(elements.drawerDocList);
}

async function handleFileUpload(files) {
  if (!files || files.length === 0) return;

  const formData = new FormData();
  for (let i = 0; i < files.length; i++) {
    formData.append("files", files[i]);
  }

  showToast(`Uploading ${files.length} document(s)...`, "info");

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.detail || "Upload failed");
    }

    const data = await res.json();
    showToast(`Successfully indexed ${data.uploaded.length} document(s)!`, "success");
    await fetchDocuments();

    // Switch to Knowledge tab to highlight the new files
    if (elements.tabBtnDocs) {
      elements.tabBtnDocs.click();
    }
  } catch (err) {
    showToast(`Upload failed: ${err.message}`, "error");
  } finally {
    if (elements.fileInput) elements.fileInput.value = "";
    if (elements.sidebarFileInput) elements.sidebarFileInput.value = "";
    if (elements.dropzoneInput) elements.dropzoneInput.value = "";
  }
}

window.deleteDocument = async function (docId) {
  if (!confirm("Remove this document from QUASER's knowledge index?")) return;
  try {
    const res = await fetch(`/api/documents/${docId}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Document removed", "info");
      await fetchDocuments();
    }
  } catch (err) {
    showToast("Error deleting document", "error");
  }
};

async function handleClearAllDocs() {
  if (state.documents.length === 0) return;
  if (!confirm("Clear all documents from QUASER?")) return;

  try {
    const res = await fetch("/api/documents", { method: "DELETE" });
    if (res.ok) {
      showToast("All documents cleared", "info");
      await fetchDocuments();
    }
  } catch (err) {
    showToast("Error clearing documents", "error");
  }
}

window.openDocPreview = function (docId) {
  const doc = state.documents.find((d) => d.doc_id === docId);
  if (!doc) return;

  const titleEl = document.getElementById("preview-doc-title");
  const contentEl = document.getElementById("preview-doc-content");
  if (titleEl) titleEl.innerText = `Preview: ${doc.filename}`;
  if (contentEl) contentEl.innerText = doc.raw_preview || "[No text preview available]";
  openModal(elements.previewModal);
};

// -------------------------------------------------------------
// Engine Settings Management (Developer Protected)
// -------------------------------------------------------------
async function fetchSettings() {
  try {
    const headers = {};
    if (state.adminPin) {
      headers["X-Admin-Pin"] = state.adminPin;
    }
    const res = await fetch("/api/settings", { headers });
    if (!res.ok) return;
    const data = await res.json();
    state.settings = data;
    state.developerUnlocked = Boolean(data.is_admin);
    updateSettingsUI();
  } catch (err) {
    console.error("Failed to fetch settings:", err);
  }
}

function updateSettingsUI() {
  const s = state.settings;
  const lockedPane = document.getElementById("developer-locked-pane");
  const unlockedPane = document.getElementById("developer-unlocked-pane");
  const titleEl = document.getElementById("settings-modal-title");

  if (state.developerUnlocked) {
    if (lockedPane) lockedPane.style.display = "none";
    if (unlockedPane) unlockedPane.style.display = "block";
    if (titleEl) titleEl.innerText = "⚙️ QUASER Developer Console";

    const provSelect = document.getElementById("setting-provider");
    if (provSelect) provSelect.value = s.provider || "gemini";

    const modelSelect = document.getElementById("setting-model");
    if (modelSelect) modelSelect.value = s.model_name || "gemini-3.8-flash";

    const tempInput = document.getElementById("setting-temp");
    if (tempInput) tempInput.value = s.temperature ?? 0.7;

    const tempVal = document.getElementById("setting-temp-val");
    if (tempVal) tempVal.innerText = s.temperature ?? 0.7;

    const sysPrompt = document.getElementById("setting-system-prompt");
    if (sysPrompt) sysPrompt.value = s.system_prompt || "";

    const keyStatus = document.getElementById("gemini-key-status");
    if (keyStatus) {
      keyStatus.innerText = s.has_gemini_key ? `✓ Server Protected (${s.masked_gemini_key || "Active"})` : "No key configured";
      keyStatus.style.color = s.has_gemini_key ? "#34d399" : "#fbbf24";
    }

    const oaiStatus = document.getElementById("openai-key-status");
    if (oaiStatus) {
      oaiStatus.innerText = s.has_openai_key ? `✓ Server Protected (${s.masked_openai_key || "Active"})` : "";
      oaiStatus.style.color = "#34d399";
    }
  } else {
    if (lockedPane) lockedPane.style.display = "block";
    if (unlockedPane) unlockedPane.style.display = "none";
    if (titleEl) titleEl.innerText = "🛡️ QUASER Developer Gate";
    const pinInp = document.getElementById("admin-pin-input");
    if (pinInp) pinInp.value = "";
    const errEl = document.getElementById("admin-pin-error");
    if (errEl) errEl.style.display = "none";
  }
}

async function handleUnlockDeveloper() {
  const pinInp = document.getElementById("admin-pin-input");
  const errEl = document.getElementById("admin-pin-error");
  const pin = pinInp ? pinInp.value.trim() : "";

  if (!pin) {
    if (errEl) {
      errEl.innerText = "Please enter the Developer PIN";
      errEl.style.display = "block";
    }
    return;
  }

  try {
    const res = await fetch("/api/admin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin })
    });

    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.detail || "Invalid passcode");
    }

    const data = await res.json();
    state.adminPin = pin;
    sessionStorage.setItem("quaser_admin_pin", pin);
    state.developerUnlocked = true;
    state.settings = data.settings;
    updateSettingsUI();
    showToast("Developer Mode Unlocked", "success");
  } catch (err) {
    if (errEl) {
      errEl.innerText = "❌ " + err.message;
      errEl.style.display = "block";
    }
  }
}

function handleLockDeveloper() {
  state.adminPin = "";
  sessionStorage.removeItem("quaser_admin_pin");
  state.developerUnlocked = false;
  updateSettingsUI();
  showToast("Developer Mode Locked", "info");
}

async function runKeyTest(provider) {
  if (!state.developerUnlocked || !state.adminPin) {
    showToast("Developer authentication required", "error");
    return;
  }

  const keyInput = provider === "gemini" 
    ? document.getElementById("setting-gemini-key") 
    : document.getElementById("setting-openai-key");
  const resultDiv = provider === "gemini"
    ? document.getElementById("gemini-test-result")
    : document.getElementById("openai-test-result");
  const testBtn = provider === "gemini"
    ? document.getElementById("btn-test-gemini")
    : document.getElementById("btn-test-openai");

  if (!keyInput || !resultDiv || !testBtn) return;
  const keyVal = keyInput.value.trim();

  if (!keyVal) {
    resultDiv.style.display = "block";
    resultDiv.innerHTML = "<span style='color: #f43f5e;'>⚠️ Please paste an API key to test</span>";
    return;
  }

  resultDiv.style.display = "block";
  resultDiv.innerHTML = "<span style='color: #38bdf8;'>⏳ Contacting " + (provider === 'gemini' ? 'Google Gemini' : 'OpenAI') + " API...</span>";
  testBtn.disabled = true;

  try {
    const res = await fetch("/api/test-key", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": state.adminPin
      },
      body: JSON.stringify({
        provider: provider,
        api_key: keyVal,
        model_name: document.getElementById("setting-model").value
      })
    });
    const data = await res.json();
    if (data.success) {
      resultDiv.innerHTML = `<span style='color: #34d399;'>✅ ${escapeHtml(data.message)}</span>`;
      showToast("API Key Verified Successfully!", "success");
    } else {
      resultDiv.innerHTML = `<span style='color: #f43f5e;'>❌ ${escapeHtml(data.message)}</span>`;
    }
  } catch (err) {
    resultDiv.innerHTML = `<span style='color: #f43f5e;'>⚠️ Connection error: ${escapeHtml(err.message)}</span>`;
  } finally {
    testBtn.disabled = false;
  }
}

async function handleSaveSettings() {
  if (!state.developerUnlocked || !state.adminPin) {
    showToast("Developer authentication required to save settings", "error");
    return;
  }

  const geminiKey = document.getElementById("setting-gemini-key")?.value.trim() || "";
  const openaiKey = document.getElementById("setting-openai-key")?.value.trim() || "";
  const newPin = document.getElementById("setting-new-pin")?.value.trim() || "";

  const payload = {
    provider: document.getElementById("setting-provider")?.value || "gemini",
    model_name: document.getElementById("setting-model")?.value || "gemini-3.8-flash",
    temperature: parseFloat(document.getElementById("setting-temp")?.value || "0.7"),
    gemini_api_key: geminiKey || undefined,
    openai_api_key: openaiKey || undefined,
    system_prompt: document.getElementById("setting-system-prompt")?.value || "",
    new_admin_pin: newPin || undefined
  };

  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Admin-Pin": state.adminPin
      },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const data = await res.json();
      state.settings = data.settings;
      if (newPin) {
        state.adminPin = newPin;
        sessionStorage.setItem("quaser_admin_pin", newPin);
        const pinInp = document.getElementById("setting-new-pin");
        if (pinInp) pinInp.value = "";
      }
      const gemInp = document.getElementById("setting-gemini-key");
      if (gemInp) gemInp.value = "";
      const oaiInp = document.getElementById("setting-openai-key");
      if (oaiInp) oaiInp.value = "";
      updateSettingsUI();
      closeModal(elements.settingsModal);
      showToast("Server settings & API keys securely saved!", "success");
    } else {
      const errData = await res.json();
      showToast(errData.detail || "Failed to save settings", "error");
    }
  } catch (err) {
    showToast("Failed to save settings", "error");
  }
}

// -------------------------------------------------------------
// Chat & Streaming Generation
// -------------------------------------------------------------
async function handleSendMessage() {
  const text = elements.chatTextarea ? elements.chatTextarea.value.trim() : "";
  if (!text || state.isStreaming) return;

  // Clear input
  elements.chatTextarea.value = "";
  autoResizeTextarea();

  // Hide empty state hero
  if (elements.heroEmpty) elements.heroEmpty.style.display = "none";

  // Ensure an active session exists
  let activeSession = state.sessions.find(s => s.id === state.currentSessionId);
  if (!activeSession) {
    activeSession = createNewSession(true);
  }

  // Update session title if first message
  if (activeSession.messages.length === 0) {
    activeSession.title = text.length > 36 ? text.substring(0, 34) + "…" : text;
  }
  activeSession.updatedAt = Date.now();

  // Append user message to DOM & state
  appendUserMessage(text, true);
  state.chatHistory.push({ role: "user", content: text });
  activeSession.messages = state.chatHistory;
  saveSessions();

  // Start bot streaming placeholder
  state.isStreaming = true;
  if (elements.btnSend) elements.btnSend.disabled = true;

  const botMsgObj = appendBotMessagePlaceholder();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: state.chatHistory.slice(-8),
        stream: true,
        top_k: 4
      })
    });

    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullReply = "";
    let citations = [];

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
            const citObj = JSON.parse(dataStr);
            citations = citObj.citations || [];
            botMsgObj.renderCitations(citations);
          } catch (e) {}
        } else if (eventType === "token" && dataStr) {
          try {
            const tokObj = JSON.parse(dataStr);
            fullReply += tokObj.token || "";
            botMsgObj.updateContent(fullReply);
          } catch (e) {}
        }
      }
    }

    botMsgObj.finalize(fullReply, citations);
    state.chatHistory.push({ role: "assistant", content: fullReply, citations });
    activeSession.messages = state.chatHistory;
    saveSessions();
  } catch (err) {
    botMsgObj.setError(`Error communicating with QUASER: ${err.message}. Please check your connection or backend.`);
  } finally {
    state.isStreaming = false;
    if (elements.btnSend) elements.btnSend.disabled = false;
  }
}

function appendUserMessage(text, shouldScroll = true) {
  const row = document.createElement("div");
  row.className = "message-row user-row";
  row.innerHTML = `
    <div class="msg-content-wrap">
      <div class="msg-bubble">${escapeHtml(text).replace(/\n/g, "<br/>")}</div>
    </div>
    <div class="msg-avatar user">U</div>
  `;
  elements.messagesContainer.appendChild(row);
  if (shouldScroll) scrollToBottom();
}

function appendStaticBotMessage(content, citations = []) {
  const row = document.createElement("div");
  row.className = "message-row bot-row";
  const msgId = "bot-msg-" + Date.now() + "-" + Math.random().toString(36).substr(2, 4);

  let citationsHtml = "";
  if (citations && citations.length > 0) {
    const pills = citations.map(c => `
      <div class="citation-pill" onclick='openCitationModal(${JSON.stringify(c).replace(/'/g, "&apos;")})'>
        <span>📄</span>
        <span><strong>${escapeHtml(c.filename)}</strong>${c.page_number ? ` • p.${c.page_number}` : ""}</span>
        <span class="citation-match">${c.relevance_pct}% match</span>
      </div>
    `).join("");
    citationsHtml = `<div class="citations-tray">${pills}</div>`;
  }

  const parsedContent = window.marked ? window.marked.parse(content) : escapeHtml(content).replace(/\n/g, "<br/>");

  row.innerHTML = `
    <div class="msg-avatar bot">Q</div>
    <div class="msg-content-wrap">
      <div class="msg-bubble" id="${msgId}">${parsedContent}</div>
      ${citationsHtml}
      <div class="msg-toolbar" style="display: flex;">
        <button class="toolbar-btn" title="Copy response" onclick="copyMessageText('${msgId}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
        <button class="toolbar-btn" title="Speak aloud" onclick="speakMessageText('${msgId}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
          </svg>
        </button>
      </div>
    </div>
  `;

  elements.messagesContainer.appendChild(row);
  const bubble = row.querySelector(".msg-bubble");
  if (bubble) setupCodeCopyButtons(bubble);
}

function appendBotMessagePlaceholder() {
  const row = document.createElement("div");
  row.className = "message-row bot-row";

  const msgId = "bot-msg-" + Date.now();
  row.innerHTML = `
    <div class="msg-avatar bot">Q</div>
    <div class="msg-content-wrap">
      <div class="msg-bubble" id="${msgId}">
        <span class="typing-cursor"></span>
      </div>
      <div class="citations-tray" id="${msgId}-citations"></div>
      <div class="msg-toolbar" id="${msgId}-toolbar" style="display: none;">
        <button class="toolbar-btn" title="Copy response" onclick="copyMessageText('${msgId}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
        </button>
        <button class="toolbar-btn" title="Speak aloud" id="${msgId}-tts" onclick="speakMessageText('${msgId}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path>
          </svg>
        </button>
      </div>
    </div>
  `;
  elements.messagesContainer.appendChild(row);

  const bubbleEl = document.getElementById(msgId);
  const citationsEl = document.getElementById(`${msgId}-citations`);
  const toolbarEl = document.getElementById(`${msgId}-toolbar`);

  let animFrameId = null;
  let latestText = "";

  function scheduleRender() {
    if (animFrameId) return;
    animFrameId = requestAnimationFrame(() => {
      animFrameId = null;
      if (window.marked) {
        bubbleEl.innerHTML = window.marked.parse(latestText) + '<span class="typing-cursor"></span>';
      } else {
        bubbleEl.innerHTML = escapeHtml(latestText).replace(/\n/g, "<br/>") + '<span class="typing-cursor"></span>';
      }
      scrollToBottom();
    });
  }

  return {
    updateContent: (rawMarkdown) => {
      latestText = rawMarkdown;
      scheduleRender();
    },
    renderCitations: (citations) => {
      if (!citationsEl) return;
      citationsEl.innerHTML = "";
      citations.forEach((c) => {
        const pill = document.createElement("div");
        pill.className = "citation-chip";
        const pageStr = c.page_number ? ` • p.${c.page_number}` : "";
        pill.innerHTML = `
          <span>📄</span>
          <span><strong>${escapeHtml(c.filename)}</strong>${pageStr}</span>
          <span class="citation-badge">${c.relevance_pct}% match</span>
        `;
        pill.onclick = () => openCitationModal(c);
        citationsEl.appendChild(pill);
      });
    },
    finalize: (finalText, citations) => {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
      if (window.marked) {
        bubbleEl.innerHTML = window.marked.parse(finalText);
      } else {
        bubbleEl.innerHTML = escapeHtml(finalText).replace(/\n/g, "<br/>");
      }
      // Guarantee no stray cursor elements remain
      const strayCursor = bubbleEl.querySelector(".typing-cursor");
      if (strayCursor) strayCursor.remove();

      if (toolbarEl) toolbarEl.style.display = "flex";
      setupCodeCopyButtons(bubbleEl);
      scrollToBottom();
    },
    setError: (errText) => {
      bubbleEl.innerHTML = `<span style="color: var(--accent-rose);">⚠️ ${escapeHtml(errText)}</span>`;
    }
  };
}

function setupCodeCopyButtons(container) {
  const codeBlocks = container.querySelectorAll("pre");
  codeBlocks.forEach((pre) => {
    if (pre.querySelector(".code-header")) return;

    const codeEl = pre.querySelector("code");
    const lang = codeEl ? (codeEl.className.match(/language-([a-z0-9]+)/i) || [])[1] || "code" : "code";
    
    const header = document.createElement("div");
    header.className = "code-header";
    header.innerHTML = `
      <span>${escapeHtml(lang.toUpperCase())}</span>
      <button class="code-copy-btn">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        Copy
      </button>
    `;

    header.querySelector(".code-copy-btn").addEventListener("click", () => {
      const codeToCopy = codeEl ? codeEl.innerText : pre.innerText;
      navigator.clipboard.writeText(codeToCopy);
      showToast("Code copied to clipboard!", "success");
    });

    pre.insertBefore(header, pre.firstChild);
  });
}

function scrollToBottom() {
  if (elements.messagesScroll) {
    elements.messagesScroll.scrollTop = elements.messagesScroll.scrollHeight;
  }
}

function escapeHtml(unsafe) {
  if (!unsafe) return "";
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// -------------------------------------------------------------
// Citation Inspection Modal
// -------------------------------------------------------------
window.openCitationModal = function (citation) {
  const fileEl = document.getElementById("citation-modal-filename");
  const metaEl = document.getElementById("citation-modal-meta");
  const textEl = document.getElementById("citation-modal-text");

  if (fileEl) fileEl.innerText = citation.filename;
  if (metaEl) metaEl.innerText = `${citation.page_number ? "Page " + citation.page_number + " • " : ""}Relevance Score: ${citation.score} (${citation.relevance_pct}%)`;
  if (textEl) textEl.innerText = citation.text;

  openModal(elements.citationModal);
};

// -------------------------------------------------------------
// Speech Recognition (Speech-to-Text)
// -------------------------------------------------------------
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (elements.btnMic) elements.btnMic.style.display = "none";
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onstart = () => {
    state.isListening = true;
    if (elements.btnMic) elements.btnMic.classList.add("recording");
    showToast("Listening... speak your question", "info");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (elements.chatTextarea) {
      elements.chatTextarea.value = (elements.chatTextarea.value + " " + transcript).trim();
      autoResizeTextarea();
    }
  };

  recognition.onerror = () => {
    state.isListening = false;
    if (elements.btnMic) elements.btnMic.classList.remove("recording");
  };

  recognition.onend = () => {
    state.isListening = false;
    if (elements.btnMic) elements.btnMic.classList.remove("recording");
  };

  if (elements.btnMic) {
    elements.btnMic.addEventListener("click", () => {
      if (state.isListening) {
        recognition.stop();
      } else {
        recognition.start();
      }
    });
  }

  state.speechRecognition = recognition;
}

// -------------------------------------------------------------
// Text-to-Speech (Audio Voice Readout)
// -------------------------------------------------------------
window.speakMessageText = function (msgId) {
  if (!("speechSynthesis" in window)) {
    showToast("Text-to-speech is not supported in this browser.", "error");
    return;
  }

  const bubble = document.getElementById(msgId);
  if (!bubble) return;

  const plainText = bubble.innerText;

  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    if (state.activeSpeechIndex === msgId) {
      state.activeSpeechIndex = null;
      return;
    }
  }

  const utterance = new SpeechSynthesisUtterance(plainText);
  utterance.rate = 1.05;
  utterance.pitch = 1.0;

  utterance.onend = () => {
    state.activeSpeechIndex = null;
  };

  state.activeSpeechIndex = msgId;
  window.speechSynthesis.speak(utterance);
  showToast("Reading response aloud...", "info");
};

window.copyMessageText = function (msgId) {
  const bubble = document.getElementById(msgId);
  if (!bubble) return;
  navigator.clipboard.writeText(bubble.innerText);
  showToast("Response copied to clipboard!", "success");
};

// -------------------------------------------------------------
// New Chat & Export
// -------------------------------------------------------------
function handleNewChat() {
  createNewSession(true);
  if (elements.chatTextarea) {
    elements.chatTextarea.value = "";
    elements.chatTextarea.focus();
  }
  showToast("New conversation started", "info");
}

function handleExportChat() {
  if (state.chatHistory.length === 0) {
    showToast("No chat messages to export", "info");
    return;
  }

  let markdown = `# QUASER AI Conversation Export\n*Exported on ${new Date().toLocaleString()}*\n\n---\n\n`;
  state.chatHistory.forEach((msg) => {
    const roleName = msg.role === "user" ? "👤 User" : "🤖 QUASER";
    markdown += `### ${roleName}\n${msg.content}\n\n`;
  });

  const blob = new Blob([markdown], { type: "text/markdown" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `quaser-chat-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Chat exported as Markdown file!", "success");
}

// -------------------------------------------------------------
// Theme Management
// -------------------------------------------------------------
function loadTheme() {
  const saved = localStorage.getItem("quaser_theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("quaser_theme", next);
  showToast(`Switched to ${next} mode`, "info");
}

// Global helper for code snippet copy in embed modal
window.copySnippet = function (elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  navigator.clipboard.writeText(el.innerText);
  showToast("Code snippet copied to clipboard!", "success");
};

// Launch Application on DOM Ready
document.addEventListener("DOMContentLoaded", initApp);
