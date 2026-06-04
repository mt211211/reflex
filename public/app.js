const STORAGE_KEY = "reflex-workspace-v1";
const CLIENT_ID_KEY = "reflex-client-id";
const MAX_AI_ITEMS = 16;

let state = loadState();
let clientId = getClientId();
let activeTab = "dashboard";
let statusTimer;

const el = (id) => document.getElementById(id);

el("newProject").addEventListener("click", createProject);
el("deleteProject").addEventListener("click", deleteCurrentProject);
el("saveDescription").addEventListener("click", saveDescription);
el("addNote").addEventListener("click", addNote);
el("addTask").addEventListener("click", addTask);
el("addDecision").addEventListener("click", addDecision);
el("chatForm").addEventListener("submit", askReflex);
el("scanImprovements").addEventListener("click", scanImprovements);
el("exportData").addEventListener("click", exportData);
el("importData").addEventListener("change", importData);
el("healthCheck").addEventListener("click", checkBackend);

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => setTab(button.dataset.tab));
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => {
    el("chatInput").value = button.dataset.prompt;
    el("chatInput").focus();
  });
});

render();
checkBackend(false);

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeState(JSON.parse(saved));
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  const project = newProject("Capstone project");
  project.description = "Use Reflex to organize a project, ask AI questions, and turn repeated friction into approved improvements.";
  project.notes.push({
    id: id(),
    title: "Welcome",
    body: "Add notes, tasks, decisions, and feedback. Reflex uses that context to suggest better rules and workflows.",
    createdAt: now()
  });
  project.tasks.push({ id: id(), title: "Ask Reflex what to do next", status: "todo", createdAt: now() });
  return { activeProjectId: project.id, projects: [project] };
}

function normalizeState(value) {
  const projects = Array.isArray(value?.projects) && value.projects.length ? value.projects.map(normalizeProject) : [newProject("Capstone project")];
  const activeProjectId = projects.some((project) => project.id === value?.activeProjectId) ? value.activeProjectId : projects[0].id;
  return { activeProjectId, projects };
}

function normalizeProject(project) {
  return {
    id: project.id || id(),
    name: String(project.name || "Untitled project").slice(0, 80),
    description: String(project.description || ""),
    notes: array(project.notes),
    tasks: array(project.tasks),
    decisions: array(project.decisions),
    rules: array(project.rules).length ? array(project.rules) : [{ id: id(), text: "Prefer concise, actionable answers.", createdAt: now() }],
    workflows: array(project.workflows),
    chat: array(project.chat),
    activity: array(project.activity),
    suggestions: array(project.suggestions),
    evolutionLog: array(project.evolutionLog),
    createdAt: project.createdAt || now(),
    updatedAt: project.updatedAt || now()
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getClientId() {
  const saved = localStorage.getItem(CLIENT_ID_KEY);
  if (saved) return saved;
  const value = crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(CLIENT_ID_KEY, value);
  return value;
}

function newProject(name) {
  return {
    id: id(),
    name,
    description: "",
    notes: [],
    tasks: [],
    decisions: [],
    rules: [{ id: id(), text: "Prefer concise, actionable answers.", createdAt: now() }],
    workflows: [],
    chat: [],
    activity: [],
    suggestions: [],
    evolutionLog: [],
    createdAt: now(),
    updatedAt: now()
  };
}

function activeProject() {
  const project = state.projects.find((item) => item.id === state.activeProjectId);
  if (project) return project;
  state.activeProjectId = state.projects[0].id;
  return state.projects[0];
}

function createProject() {
  const name = prompt("Project name", "New project");
  if (!name?.trim()) return;
  const project = newProject(name.trim());
  state.projects.unshift(project);
  state.activeProjectId = project.id;
  saveState();
  setStatus(`Created ${project.name}.`);
  render();
}

function deleteCurrentProject() {
  const project = activeProject();
  if (state.projects.length === 1) {
    setStatus("Create another project before deleting this one.");
    return;
  }
  if (!confirm(`Delete "${project.name}" from this browser? This cannot be undone.`)) return;
  state.projects = state.projects.filter((item) => item.id !== project.id);
  state.activeProjectId = state.projects[0].id;
  saveState();
  setStatus("Project deleted locally.");
  render();
}

function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tab").forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
  document.querySelectorAll(".panel").forEach((panel) => panel.classList.toggle("active", panel.id === tab));
}

function render() {
  const project = activeProject();
  renderProjects(project);
  el("projectTitle").textContent = project.name;
  el("projectDescription").textContent = project.description || "Add a project brief so Reflex has something useful to work with.";
  el("descriptionInput").value = project.description || "";
  el("noteCount").textContent = project.notes.length;
  el("taskCount").textContent = project.tasks.length;
  el("frictionCount").textContent = project.activity.filter((item) => item.type === "friction").length;
  el("improvementCount").textContent = project.evolutionLog.length;
  renderRules(project);
  renderEvolution(project);
  renderActivity(project);
  renderNotes(project);
  renderTasks(project);
  renderDecisions(project);
  renderWorkflows(project);
  renderChat(project);
  renderSuggestions(project);
  setTab(activeTab);
}

function renderProjects(active) {
  el("projectList").replaceChildren(...state.projects.map((project) => {
    const button = document.createElement("button");
    button.className = `project-button${project.id === active.id ? " active" : ""}`;
    button.textContent = project.name;
    button.addEventListener("click", () => {
      state.activeProjectId = project.id;
      saveState();
      render();
    });
    return button;
  }));
}

function renderRules(project) {
  const rules = project.rules.map((rule) => pill(rule.text || rule));
  el("rulesList").replaceChildren(...(rules.length ? rules : [emptyPill("No approved rules yet.")]));
}

function renderEvolution(project) {
  const entries = project.evolutionLog.slice().reverse().map((entry) => item(entry.title, entry.text, entry.at));
  el("evolutionLog").replaceChildren(...(entries.length ? entries : [emptyItem("No approved improvements yet.", "Scan the workspace and approve a useful suggestion to start the log.")]));
}

function renderActivity(project) {
  const entries = project.activity.slice(-20).reverse().map((entry) => item(entry.type, entry.text, entry.at));
  el("activityLog").replaceChildren(...(entries.length ? entries : [emptyItem("No activity yet.", "Add notes, tasks, decisions, or chat with Reflex.")]));
}

function renderNotes(project) {
  const notes = project.notes.slice().reverse().map((note) =>
    item(note.title, note.body, note.createdAt, [["Delete", () => removeById(project.notes, note.id), "danger"]])
  );
  el("notesList").replaceChildren(...(notes.length ? notes : [emptyItem("No notes yet.", "Capture research, rough thinking, or meeting notes.")]));
}

function renderTasks(project) {
  const tasks = project.tasks.slice().reverse().map((task) =>
    item(task.title, task.status, task.createdAt, [
      [task.status === "done" ? "Mark todo" : "Mark done", () => {
        task.status = task.status === "done" ? "todo" : "done";
        log("task", `Updated task: ${task.title}`);
      }],
      ["Delete", () => removeById(project.tasks, task.id), "danger"]
    ])
  );
  el("taskList").replaceChildren(...(tasks.length ? tasks : [emptyItem("No tasks yet.", "Add the next action you want Reflex to track.")]));
}

function renderDecisions(project) {
  const decisions = project.decisions.slice().reverse().map((decision) =>
    item("Decision", decision.text, decision.createdAt, [["Delete", () => removeById(project.decisions, decision.id), "danger"]])
  );
  el("decisionList").replaceChildren(...(decisions.length ? decisions : [emptyItem("No decisions yet.", "Record choices that future-you should not have to rediscover.")]));
}

function renderWorkflows(project) {
  const workflows = project.workflows.slice().reverse().map((workflow) =>
    item(workflow.name || workflow.title || "Workflow", workflow.steps || workflow.text || "", workflow.createdAt)
  );
  el("workflowList").replaceChildren(...(workflows.length ? workflows : [emptyItem("No workflows yet.", "Approve a workflow suggestion from the improvement inbox.")]));
}

function renderChat(project) {
  const container = el("chatMessages");
  const messages = project.chat.length ? project.chat.map(renderMessage) : [emptyItem("Ask Reflex anything about this project.", "Try a quick prompt, or ask your own question.")];
  container.replaceChildren(...messages);
  container.scrollTop = container.scrollHeight;
}

function renderMessage(message) {
  const div = document.createElement("div");
  div.className = `message ${message.role}`;
  div.textContent = message.content;
  if (message.role === "assistant" && message.content !== "Thinking...") {
    const feedback = document.createElement("div");
    feedback.className = "feedback";
    feedback.append(feedbackButton("Useful", () => log("feedback", `Useful answer: ${message.content.slice(0, 120)}`)));
    feedback.append(feedbackButton("Needs work", () => log("friction", `Weak answer: ${message.content.slice(0, 180)}`)));
    div.append(feedback);
  }
  return div;
}

function renderSuggestions(project) {
  const suggestions = project.suggestions.map((suggestion) =>
    item(`${suggestion.title} (${suggestion.type})`, `${suggestion.rationale}\n\nProposed change: ${suggestion.change}`, "", [
      ["Approve", () => approveSuggestion(suggestion.id)],
      ["Reject", () => rejectSuggestion(suggestion.id), "danger"]
    ])
  );
  el("suggestionList").replaceChildren(...(suggestions.length ? suggestions : [emptyItem("No suggestions waiting.", "Run a scan to generate improvements from the current workspace.")]));
}

function pill(text) {
  const span = document.createElement("span");
  span.className = "pill";
  span.textContent = text;
  return span;
}

function emptyPill(text) {
  const span = pill(text);
  span.classList.add("empty");
  return span;
}

function emptyItem(title, body) {
  const card = item(title, body);
  card.classList.add("empty");
  return card;
}

function item(title, body, meta = "", actions = []) {
  const card = document.createElement("article");
  card.className = "item";
  const h = document.createElement("h4");
  h.textContent = title;
  const p = document.createElement("p");
  p.textContent = body || "";
  card.append(h, p);
  if (meta) {
    const small = document.createElement("p");
    small.className = "muted";
    small.textContent = new Date(meta).toLocaleString();
    card.append(small);
  }
  if (actions.length) {
    const row = document.createElement("div");
    row.className = "item-actions";
    actions.forEach(([label, action, danger]) => {
      const button = document.createElement("button");
      button.textContent = label;
      if (danger) button.className = "danger";
      button.addEventListener("click", action);
      row.append(button);
    });
    card.append(row);
  }
  return card;
}

function feedbackButton(label, action) {
  const button = document.createElement("button");
  button.textContent = label;
  button.addEventListener("click", () => {
    action();
    button.textContent = "Logged";
    button.disabled = true;
  });
  return button;
}

function saveDescription() {
  const project = activeProject();
  project.description = el("descriptionInput").value.trim();
  log("brief", "Updated project brief");
  setStatus("Project brief saved.");
}

function addNote() {
  const title = el("noteTitle").value.trim() || "Untitled note";
  const body = el("noteBody").value.trim();
  if (!body) {
    setStatus("Write a note body first.");
    return;
  }
  activeProject().notes.push({ id: id(), title, body, createdAt: now() });
  el("noteTitle").value = "";
  el("noteBody").value = "";
  log("note", `Added note: ${title}`);
  setStatus("Note added.");
}

function addTask() {
  const title = el("taskTitle").value.trim();
  if (!title) {
    setStatus("Write a task first.");
    return;
  }
  activeProject().tasks.push({ id: id(), title, status: "todo", createdAt: now() });
  el("taskTitle").value = "";
  log("task", `Added task: ${title}`);
  setStatus("Task added.");
}

function addDecision() {
  const text = el("decisionText").value.trim();
  if (!text) {
    setStatus("Write a decision first.");
    return;
  }
  activeProject().decisions.push({ id: id(), text, createdAt: now() });
  el("decisionText").value = "";
  log("decision", `Recorded decision: ${text}`);
  setStatus("Decision recorded.");
}

async function askReflex(event) {
  event.preventDefault();
  const input = el("chatInput");
  const question = input.value.trim();
  if (!question) return;
  const project = activeProject();
  project.chat.push({ id: id(), role: "user", content: question, at: now() });
  input.value = "";
  render();

  const placeholder = { id: id(), role: "assistant", content: "Thinking...", at: now() };
  project.chat.push(placeholder);
  render();
  setStatus("Reflex is thinking...");

  try {
    const data = await postJson("/api/chat", { clientId, question, project: projectForAi(project) });
    placeholder.content = data.answer || data.error || "Reflex could not produce an answer.";
    log("chat", `Asked Reflex: ${question}`);
    setStatus(data.ai === false ? "AI fallback returned. Backend is reachable, but model output is disabled." : "Answer ready.");
  } catch (error) {
    placeholder.content = error.message || "Reflex could not reach the AI backend. Try again later.";
    log("friction", "AI backend request failed");
    setStatus("AI request failed.");
  }
  saveState();
  render();
}

async function scanImprovements() {
  const project = activeProject();
  const button = el("scanImprovements");
  button.disabled = true;
  button.textContent = "Scanning...";
  setStatus("Reflex is scanning this workspace...");
  try {
    const data = await postJson("/api/improvements", { clientId, project: projectForAi(project) });
    project.suggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
    log("improvement_scan", `Generated ${project.suggestions.length} suggestions`);
    setStatus(project.suggestions.length ? "Improvement suggestions are ready." : "No suggestions came back this time.");
  } catch (error) {
    log("friction", "Improvement scan failed");
    setStatus(error.message || "Improvement scan failed.");
  }
  button.disabled = false;
  button.textContent = "Scan for improvements";
  saveState();
  render();
}

function approveSuggestion(suggestionId) {
  const project = activeProject();
  const suggestion = project.suggestions.find((item) => item.id === suggestionId);
  if (!suggestion) return;
  if (suggestion.applyTo === "rule") {
    project.rules.push({ id: id(), text: suggestion.change, createdAt: now() });
  } else if (suggestion.applyTo === "workflow") {
    project.workflows.push({ id: id(), name: suggestion.title, steps: suggestion.change, createdAt: now() });
  } else if (suggestion.applyTo === "task") {
    project.tasks.push({ id: id(), title: suggestion.change, status: "todo", createdAt: now() });
  } else {
    project.notes.push({ id: id(), title: suggestion.title, body: suggestion.change, createdAt: now() });
  }
  project.evolutionLog.push({ id: id(), title: suggestion.title, text: suggestion.change, at: now() });
  project.suggestions = project.suggestions.filter((item) => item.id !== suggestionId);
  log("improvement_approved", suggestion.title);
  setStatus("Improvement approved and applied locally.");
}

function rejectSuggestion(suggestionId) {
  const project = activeProject();
  const suggestion = project.suggestions.find((item) => item.id === suggestionId);
  project.suggestions = project.suggestions.filter((item) => item.id !== suggestionId);
  log("improvement_rejected", suggestion?.title || "Rejected improvement");
  setStatus("Suggestion rejected.");
}

function removeById(collection, itemId) {
  const index = collection.findIndex((item) => item.id === itemId);
  if (index >= 0) collection.splice(index, 1);
  log("delete", "Deleted item");
}

function log(type, text) {
  const project = activeProject();
  project.activity.push({ id: id(), type, text, at: now() });
  project.updatedAt = now();
  saveState();
  render();
}

async function checkBackend(showStatus = true) {
  try {
    const response = await fetch("/api/health", { headers: { accept: "application/json" } });
    const data = await response.json();
    if (showStatus) setStatus(data.ok ? "Reflex AI backend is online." : "Backend responded, but health check was not OK.");
  } catch {
    if (showStatus) setStatus("Could not reach the Reflex backend.");
  }
}

async function postJson(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Reflex request failed.");
  return data;
}

function projectForAi(project) {
  return {
    name: limit(project.name, 80),
    description: limit(project.description, 600),
    rules: project.rules.slice(-MAX_AI_ITEMS).map((rule) => ({ text: limit(rule.text || rule, 260) })),
    workflows: project.workflows.slice(-MAX_AI_ITEMS).map((workflow) => ({
      name: limit(workflow.name || workflow.title, 100),
      steps: limit(workflow.steps || workflow.text, 700)
    })),
    notes: project.notes.slice(-MAX_AI_ITEMS).map((note) => ({
      title: limit(note.title, 100),
      body: limit(note.body, 900)
    })),
    tasks: project.tasks.slice(-30).map((task) => ({
      title: limit(task.title, 160),
      status: limit(task.status || "todo", 30)
    })),
    decisions: project.decisions.slice(-MAX_AI_ITEMS).map((decision) => ({ text: limit(decision.text || decision, 320) })),
    activity: project.activity.slice(-40).map((entry) => ({
      type: limit(entry.type, 40),
      text: limit(entry.text, 280),
      at: entry.at
    }))
  };
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "reflex-workspace.json";
  link.click();
  URL.revokeObjectURL(url);
  setStatus("Workspace export created.");
}

async function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const imported = normalizeState(JSON.parse(await file.text()));
    state = imported;
    saveState();
    setStatus("Workspace import complete.");
    render();
  } catch {
    alert("That does not look like a valid Reflex export.");
    setStatus("Import failed.");
  } finally {
    event.target.value = "";
  }
}

function setStatus(message) {
  el("statusLine").textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    el("statusLine").textContent = "";
  }, 5500);
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function limit(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function id() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
}

function now() {
  return new Date().toISOString();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
