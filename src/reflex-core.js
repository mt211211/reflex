export const AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

export function compactProject(project = {}) {
  return {
    name: text(project.name, 80) || "Untitled project",
    description: text(project.description, 500),
    rules: array(project.rules).slice(-8).map((item) => text(item.text || item, 220)),
    workflows: array(project.workflows).slice(-8).map((item) => ({
      name: text(item.name || item.title, 80),
      steps: text(item.steps || item.text || "", 500)
    })),
    notes: array(project.notes).slice(-12).map((item) => ({
      title: text(item.title, 80),
      body: text(item.body, 700)
    })),
    tasks: array(project.tasks).slice(-20).map((item) => ({
      title: text(item.title, 120),
      status: text(item.status || "todo", 30)
    })),
    decisions: array(project.decisions).slice(-12).map((item) => text(item.text || item, 300)),
    activity: array(project.activity).slice(-30).map((item) => ({
      type: text(item.type, 40),
      text: text(item.text, 260),
      at: text(item.at, 40)
    }))
  };
}

export function buildChatMessages(project, question) {
  const compact = compactProject(project);
  return [
    {
      role: "system",
      content: [
        "You are Reflex, a local-first self-evolving AI workspace assistant.",
        "Help the user manage this project using only the provided project context.",
        "Be concise, practical, and action-oriented.",
        "If the user asks for improvements, propose changes that require human approval.",
        "Do not claim to have changed files or settings unless the UI explicitly applies an approved improvement."
      ].join(" ")
    },
    {
      role: "user",
      content: `Project context:\n${JSON.stringify(compact, null, 2)}\n\nQuestion:\n${text(question, 1000)}`
    }
  ];
}

export function buildImprovementMessages(project) {
  const compact = compactProject(project);
  return [
    {
      role: "system",
      content: [
        "You are Reflex's improvement analyst.",
        "Find repeated friction, missing workflows, weak prompts, and project-management gaps.",
        "Return strict JSON only: an array of 3 to 6 objects.",
        "Each object must have: title, type, rationale, change, applyTo.",
        "type must be one of: rule, workflow, task, note.",
        "applyTo must match the type."
      ].join(" ")
    },
    {
      role: "user",
      content: `Analyze this workspace and suggest approved-by-human improvements:\n${JSON.stringify(compact, null, 2)}`
    }
  ];
}

export function parseImprovementJson(value) {
  const raw = String(value || "").trim();
  const candidates = [
    raw,
    raw.match(/\[[\s\S]*\]/)?.[0],
    raw.match(/\{[\s\S]*\}/)?.[0]
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      const suggestions = Array.isArray(parsed) ? parsed : parsed.suggestions || parsed.improvements || parsed.items;
      const sanitized = sanitizeSuggestions(suggestions);
      if (sanitized.length) return sanitized;
    } catch {
      // Try the next likely JSON fragment.
    }
  }
  return [];
}

export function sanitizeSuggestions(items) {
  const validTypes = new Set(["rule", "workflow", "task", "note"]);
  return array(items).slice(0, 6).map((item, index) => {
    const type = validTypes.has(item.type) ? item.type : "note";
    return {
      id: text(item.id, 80) || `suggestion-${Date.now()}-${index}`,
      title: text(item.title, 90) || "Workspace improvement",
      type,
      applyTo: validTypes.has(item.applyTo) ? item.applyTo : type,
      rationale: text(item.rationale, 420) || "Reflex found a recurring workspace pattern.",
      change: text(item.change, 900) || "Add a clearer workspace instruction."
    };
  });
}

export function fallbackSuggestions(project = {}) {
  const activity = array(project.activity);
  const friction = activity.filter((item) => item.type === "friction").length;
  return sanitizeSuggestions([
    {
      title: "Add a project style rule",
      type: "rule",
      applyTo: "rule",
      rationale: "Project answers become more consistent when Reflex knows the preferred style.",
      change: "Answer with a short summary first, then list next actions."
    },
    {
      title: "Create a weekly review workflow",
      type: "workflow",
      applyTo: "workflow",
      rationale: "A repeated review rhythm helps convert notes and tasks into progress.",
      change: "1. Summarize open tasks. 2. Identify blocked work. 3. Pick three next actions. 4. Record one decision."
    },
    {
      title: friction ? "Review recent friction" : "Capture the next decision",
      type: friction ? "task" : "note",
      applyTo: friction ? "task" : "note",
      rationale: friction ? "Recent feedback suggests an answer or workflow needs attention." : "Projects evolve faster when decisions are recorded.",
      change: friction ? "Review recent low-rated AI answers and turn the pattern into a rule." : "Add a decision note explaining the next important project choice."
    }
  ]);
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function text(value, max) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}
