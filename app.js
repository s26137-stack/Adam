const STORAGE_KEYS = {
  profile: "skillswap.profile.v1",
  swaps: "skillswap.swaps.v1"
};

const sampleUsers = [
  { id: "maya", name: "Maya Chen", neighborhood: "Alberta Arts", teach: "Watercolor basics", teachDescription: "Make a tiny landscape and learn to mix colors.", learn: "Sourdough baking", initials: "MC", color: "avatar-peach" },
  { id: "leo", name: "Leo Martinez", neighborhood: "Kenton", teach: "Bike repair", teachDescription: "Fix a flat and get your brakes feeling right.", learn: "Sourdough baking", initials: "LM", color: "avatar-blue" },
  { id: "priya", name: "Priya Shah", neighborhood: "Woodlawn", teach: "Sourdough baking", teachDescription: "Start a starter and shape your first loaf.", learn: "Basic bike repair", initials: "PS", color: "avatar-green" },
  { id: "sam", name: "Sam Rivera", neighborhood: "Concordia", teach: "Guitar for beginners", teachDescription: "A few friendly chords and an easy song.", learn: "Container gardening", initials: "SR", color: "avatar-lilac" },
  { id: "nora", name: "Nora Williams", neighborhood: "Beaumont", teach: "Container gardening", teachDescription: "Plan a balcony garden that actually thrives.", learn: "Guitar", initials: "NW", color: "avatar-peach" },
  { id: "eli", name: "Eli Thompson", neighborhood: "King", teach: "Phone photography", teachDescription: "Find good light and take portraits you love.", learn: "Spanish conversation", initials: "ET", color: "avatar-blue" },
  { id: "ana", name: "Ana Flores", neighborhood: "Cully", teach: "Spanish conversation", teachDescription: "Practice everyday phrases over a cup of tea.", learn: "Phone photography", initials: "AF", color: "avatar-green" },
  { id: "ben", name: "Ben Okafor", neighborhood: "Roseway", teach: "Knife skills", teachDescription: "Get comfortable with chopping and prep.", learn: "Sourdough", initials: "BO", color: "avatar-lilac" },
  { id: "jules", name: "Jules Park", neighborhood: "Hollywood", teach: "Houseplant care", teachDescription: "Repot, prune, and rescue a droopy plant.", learn: "Watercolor basics", initials: "JP", color: "avatar-peach" }
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
let profile = load(STORAGE_KEYS.profile, null);
let swaps = load(STORAGE_KEYS.swaps, []);
let activeSwapId = null;
let activeSwapTab = "upcoming";
let toastTimer;

function load(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch (error) {
    console.error(`Unable to read ${key} from localStorage`, error);
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Unable to save ${key} to localStorage`, error);
    showToast("Couldn't save that just now. Check your browser storage and try again.");
  }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3200);
}

function navigate(page) {
  if (page === "matches" && !profile) page = "profile";
  if (page === "swaps" && !profile) page = "profile";
  $$(".page").forEach(section => {
    const active = section.id === `${page}-page`;
    section.classList.toggle("active", active);
    section.hidden = !active;
  });
  $$(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.page === page));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (page === "matches") renderMatches();
  if (page === "swaps") renderSwaps();
  if (page === "profile") populateProfileForm();
}

function normalize(value) {
  return value.trim().toLocaleLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ");
}

function relatedSkill(first, second) {
  const a = normalize(first);
  const b = normalize(second);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function currentUserId() {
  return "local-profile";
}

function populateProfileForm() {
  const form = $("#profile-form");
  if (!profile) return;
  for (const field of ["name", "neighborhood", "teach", "teachDescription", "learn"]) {
    form.elements[field].value = profile[field] || "";
  }
}

function updateHeader() {
  $("#header-name").textContent = profile ? profile.name.split(" ")[0] : "Join the neighborhood";
  $("#header-profile .avatar").textContent = profile ? profile.name.trim().charAt(0).toUpperCase() : "+";
  $("#header-profile").setAttribute("aria-label", profile ? "Edit your profile" : "Set up your profile");
  const pending = swaps.filter(swap => swap.status === "pending" && swap.recipientId === currentUserId()).length;
  $("#pending-count").textContent = pending;
  $("#pending-count").hidden = !pending;
}

function getMatches() {
  if (!profile) return [];
  return sampleUsers.map(user => ({
    ...user,
    twoWay: relatedSkill(user.teach, profile.learn) && relatedSkill(user.learn, profile.teach)
  })).sort((a, b) => Number(b.twoWay) - Number(a.twoWay) || a.name.localeCompare(b.name));
}

function renderMatches() {
  const people = getMatches();
  $("#matches-subtitle").textContent = `Showing friendly neighbors near ${profile.neighborhood}.`;
  $("#match-count").textContent = `${people.length} neighbors`;
  $("#matches-list").innerHTML = people.map(user => `
    <article class="match-card">
      <div class="match-top">
        <span class="avatar match-avatar ${user.color}" aria-hidden="true">${escapeHtml(user.initials)}</span>
        <div class="match-identity"><h2>${escapeHtml(user.name)}</h2><span class="match-location">⌖ ${escapeHtml(user.neighborhood)}</span></div>
        <span class="match-badge ${user.twoWay ? "" : "nearby"}">${user.twoWay ? "Two-way match ✦" : "Nearby match"}</span>
      </div>
      <div class="skill-pair">
        <div class="skill-box"><span class="skill-label">Can teach</span><div class="skill-name">${escapeHtml(user.teach)}</div><div class="skill-description">${escapeHtml(user.teachDescription)}</div></div>
        <div class="skill-box wants"><span class="skill-label">Wants to learn</span><div class="skill-name">${escapeHtml(user.learn)}</div></div>
      </div>
      <button class="button button-primary" data-propose="${escapeHtml(user.id)}">Propose a swap <span aria-hidden="true">↗</span></button>
      <button class="report-button" data-report="${escapeHtml(user.name)}">Report user</button>
    </article>`).join("");
  $("#matches-list").querySelectorAll("[data-propose]").forEach(button => button.addEventListener("click", () => openRequest(button.dataset.propose)));
  $("#matches-list").querySelectorAll("[data-report]").forEach(button => button.addEventListener("click", () => reportUser(button.dataset.report)));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function openRequest(userId) {
  const person = sampleUsers.find(item => item.id === userId);
  if (!person) return;
  activeSwapId = userId;
  $("#request-person").innerHTML = `<span class="avatar ${person.color}" aria-hidden="true">${escapeHtml(person.initials)}</span><div><strong>${escapeHtml(person.name)} · ${escapeHtml(person.neighborhood)}</strong><span>They can teach ${escapeHtml(person.teach)}; they want to learn ${escapeHtml(person.learn)}.</span></div>`;
  const form = $("#request-form");
  form.reset();
  form.elements.message.value = `Hi ${person.name.split(" ")[0]}! I'd love to swap skills. I can show you ${profile.teach}, and I'd be excited to learn ${person.teach}.`;
  const suggested = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  suggested.setHours(17, 0, 0, 0);
  form.elements.time.value = new Date(suggested.getTime() - suggested.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  navigate("request");
}

function renderSwaps() {
  const list = $("#swaps-list");
  const filtered = swaps.filter(swap => swap.status === activeSwapTab);
  $$(".swap-tab").forEach(tab => {
    const active = tab.dataset.status === activeSwapTab;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  if (!filtered.length) {
    const copy = {
      upcoming: ["No swaps on the calendar yet.", "Once a proposal is accepted, your upcoming swaps will show up here."],
      pending: ["Nothing waiting on you.", "Swap proposals will appear here so you can accept or decline."],
      completed: ["Your first swap is waiting.", "After a lovely skill-share, you can leave a thumbs-up and a kind note."]
    }[activeSwapTab];
    list.innerHTML = `<div class="empty-state"><div class="empty-icon" aria-hidden="true">✦</div><h2>${copy[0]}</h2><p>${copy[1]}</p><button class="button button-primary" data-page="matches">Find a neighbor <span aria-hidden="true">↗</span></button></div>`;
    $("[data-page='matches']", list).addEventListener("click", () => navigate("matches"));
    return;
  }
  list.innerHTML = filtered.sort((a, b) => new Date(a.time) - new Date(b.time)).map(swap => swapCard(swap)).join("");
  list.querySelectorAll("[data-swap-action]").forEach(button => button.addEventListener("click", () => handleSwapAction(button.dataset.swapAction, button.dataset.swapId)));
}

function swapCard(swap) {
  const personName = swap.personName;
  const date = new Date(swap.time);
  const formattedDate = Number.isNaN(date.getTime()) ? swap.time : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  const statusLabel = { upcoming: "Upcoming", pending: "Awaiting response", completed: "Completed" }[swap.status];
  let actions = "";
  if (swap.status === "pending" && swap.recipientId === currentUserId()) {
    actions = `<button class="button button-primary" data-swap-action="accept" data-swap-id="${escapeHtml(swap.id)}">Accept</button><button class="button button-decline" data-swap-action="decline" data-swap-id="${escapeHtml(swap.id)}">Decline</button>`;
  } else if (swap.status === "pending") {
    actions = `<button class="button button-outline" data-swap-action="cancel" data-swap-id="${escapeHtml(swap.id)}">Cancel proposal</button>`;
  } else if (swap.status === "upcoming") {
    actions = `<button class="button button-outline" data-swap-action="complete" data-swap-id="${escapeHtml(swap.id)}">Mark completed</button>`;
  } else if (swap.status === "completed" && !swap.feedback) {
    actions = `<button class="button button-outline" data-swap-action="feedback" data-swap-id="${escapeHtml(swap.id)}">Leave feedback</button>`;
  }
  return `<article class="swap-card"><div class="swap-content"><span class="status-pill ${swap.status}">${statusLabel}</span><h2>${escapeHtml(personName)}</h2><p class="swap-subtitle">${escapeHtml(swap.summary)}${swap.demo ? " · sample invitation" : ""}</p>${swap.message ? `<p class="swap-subtitle">“${escapeHtml(swap.message)}”</p>` : ""}<div class="swap-details"><span>◷ ${escapeHtml(formattedDate)}</span><span>⌖ ${escapeHtml(swap.place)}</span></div>${swap.feedback ? `<p class="swap-feedback">👍 ${escapeHtml(swap.feedback.comment || "You left a thumbs-up.")}</p>` : ""}</div><div class="swap-actions">${actions}</div></article>`;
}

function handleSwapAction(action, id) {
  const swap = swaps.find(item => item.id === id);
  if (!swap) return;
  if (action === "accept") swap.status = "upcoming";
  if (action === "decline" || action === "cancel") swaps = swaps.filter(item => item.id !== id);
  if (action === "complete") swap.status = "completed";
  if (action === "feedback") {
    activeSwapId = id;
    $("#feedback-dialog").showModal();
    return;
  }
  save(STORAGE_KEYS.swaps, swaps);
  updateHeader();
  renderSwaps();
}

function reportUser(name) {
  const confirmed = window.confirm(`Report ${name} for review? This demo will not send a report to a service.`);
  if (confirmed) showToast("Thanks for looking out for the community. Reporting isn't connected in this demo.");
}

$$("[data-page]").forEach(button => button.addEventListener("click", event => {
  const page = button.dataset.page;
  if (page === "how-it-works") {
    navigate("home");
    window.setTimeout(() => $("#how-it-works").scrollIntoView({ behavior: "smooth" }), 40);
  } else if (page) navigate(page);
}));

$("#header-profile").addEventListener("click", () => navigate("profile"));
$("#profile-form").addEventListener("submit", event => {
  event.preventDefault();
  const form = event.currentTarget;
  const isNewProfile = !profile;
  profile = Object.fromEntries(["name", "neighborhood", "teach", "teachDescription", "learn"].map(key => [key, form.elements[key].value.trim()]));
  if (isNewProfile && swaps.length === 0) {
    const neighbor = sampleUsers.find(person => person.id === "leo");
    const suggested = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    suggested.setHours(17, 0, 0, 0);
    swaps.push({
      id: `sample-invite-${Date.now()}`,
      personId: neighbor.id,
      personName: neighbor.name,
      recipientId: currentUserId(),
      status: "pending",
      summary: `${profile.teach} ↔ ${neighbor.teach}`,
      message: `Hi ${profile.name.split(" ")[0]}! I can show you ${neighbor.teach.toLowerCase()}. Would you teach me ${profile.teach.toLowerCase()}?`,
      time: new Date(suggested.getTime() - suggested.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      place: "Kenton Library",
      createdAt: new Date().toISOString(),
      demo: true
    });
    save(STORAGE_KEYS.swaps, swaps);
  }
  save(STORAGE_KEYS.profile, profile);
  updateHeader();
  navigate("matches");
  showToast("Your profile is ready. Here are some neighbors to meet!");
});

$("#request-form").addEventListener("submit", event => {
  event.preventDefault();
  const person = sampleUsers.find(item => item.id === activeSwapId);
  if (!person) return;
  const form = event.currentTarget;
  const newSwap = {
    id: `swap-${Date.now()}`,
    personId: person.id,
    personName: person.name,
    recipientId: person.id === "local-profile" ? currentUserId() : person.id,
    status: "pending",
    summary: `${profile.teach} ↔ ${person.teach}`,
    message: form.elements.message.value.trim(),
    time: form.elements.time.value,
    place: form.elements.place.value.trim(),
    createdAt: new Date().toISOString()
  };
  swaps.push(newSwap);
  save(STORAGE_KEYS.swaps, swaps);
  updateHeader();
  activeSwapTab = "pending";
  navigate("swaps");
  showToast(`Your proposal to ${person.name.split(" ")[0]} is ready!`);
});

$$(".swap-tab").forEach(tab => tab.addEventListener("click", () => {
  activeSwapTab = tab.dataset.status;
  renderSwaps();
}));

$("#feedback-form").addEventListener("submit", event => {
  event.preventDefault();
  const swap = swaps.find(item => item.id === activeSwapId);
  if (swap) {
    swap.feedback = { rating: $("#feedback-rating").value, comment: $("#feedback-comment").value.trim() };
    save(STORAGE_KEYS.swaps, swaps);
  }
  $("#feedback-dialog").close();
  event.currentTarget.reset();
  renderSwaps();
  showToast("Thanks for sharing a little appreciation!");
});

$(".dialog-close").addEventListener("click", () => $("#feedback-dialog").close());
$("#feedback-dialog").addEventListener("click", event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});
$("#report-general").addEventListener("click", () => reportUser("a community concern"));

if (profile) {
  populateProfileForm();
  updateHeader();
} else {
  // Prefill a local profile so the prototype can be explored immediately; nothing is stored until saved.
  $("#profile-form").elements.name.value = "Jamie Lee";
  $("#profile-form").elements.neighborhood.value = "Alberta Arts, Portland";
  $("#profile-form").elements.teach.value = "Sourdough baking";
  $("#profile-form").elements.teachDescription.value = "Start a starter and shape your first loaf.";
  $("#profile-form").elements.learn.value = "Basic bike repair";
  updateHeader();
}
