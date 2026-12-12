const $ = (id) => document.getElementById(id);
const script = $("script");
const language = $("language");
const voiceType = $("voice-type");
const deviceVoice = $("voice-select");
const aiVoice = $("ai-voice");
const speed = $("speed");
const pitch = $("pitch");
const toastEl = $("toast");
let toastTimer;
let audioUrl = null;
let generatedBlob = null;
let historyItems = safeRead("voxora-history", []);
let availableVoices = [];

function safeRead(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
function saveHistory() {
  try { localStorage.setItem("voxora-history", JSON.stringify(historyItems.slice(0, 20))); }
  catch { showToast("Device storage is full. Older history may not be saved."); }
}
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
}
function updateCounts() {
  const value = script.value;
  $("char-count").textContent = `${value.length.toLocaleString()} / 5,000 characters`;
  $("word-count").textContent = `${value.trim() ? value.trim().split(/\s+/).length : 0} words`;
}
function populateDeviceVoices() {
  if (!("speechSynthesis" in window)) {
    deviceVoice.innerHTML = '<option value="">Speech preview unavailable in this browser</option>';
    $("preview-btn").disabled = true;
    return;
  }
  availableVoices = speechSynthesis.getVoices();
  const langPrefix = language.value.split("-")[0].toLowerCase();
  const matching = availableVoices.filter(v => v.lang.toLowerCase().startsWith(langPrefix));
  const choices = matching.length ? matching : availableVoices;
  const previous = deviceVoice.value;
  deviceVoice.innerHTML = '<option value="">Default available voice</option>' + choices.map((v, i) =>
    `<option value="${escapeAttr(v.name)}">${escapeHtml(v.name)} · ${escapeHtml(v.lang)}</option>`).join("");
  if (choices.some(v => v.name === previous)) deviceVoice.value = previous;
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function escapeAttr(value) { return escapeHtml(value); }
function addHistory(text, kind) {
  historyItems.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), text: text.slice(0, 180), kind, createdAt: new Date().toISOString() });
  historyItems = historyItems.slice(0, 20); saveHistory(); renderHistory();
}
function renderHistory() {
  $("history-count").textContent = String(historyItems.length);
  const host = $("history-list");
  if (!historyItems.length) {
    host.innerHTML = '<div class="empty-state"><span>◷</span><strong>Your workspace is waiting</strong><small>Preview or generate a voice to see it here.</small></div>';
    return;
  }
  host.innerHTML = historyItems.map(item => `<div class="history-item"><span class="history-symbol">${item.kind === "MP3" ? "♫" : "▶"}</span><div><strong>${escapeHtml(item.text)}</strong><small>${escapeHtml(item.kind)} · ${new Date(item.createdAt).toLocaleString()}</small></div><button type="button" data-reuse="${escapeAttr(item.id)}">Reuse text</button></div>`).join("");
}
function selectedDeviceVoice() {
  return availableVoices.find(v => v.name === deviceVoice.value) || null;
}
function preview() {
  const text = script.value.trim();
  if (!text) return showToast("Please enter some text first.");
  if (!("speechSynthesis" in window)) return showToast("Speech preview is not supported in this browser.");
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language.value;
  utterance.rate = Number(speed.value);
  utterance.pitch = Number(pitch.value);
  const chosen = selectedDeviceVoice();
  if (chosen) utterance.voice = chosen;
  const style = voiceType.value;
  if (!chosen && style === "deep") utterance.pitch = Math.min(1.8, Number(pitch.value) * .78);
  if (!chosen && style === "kids") utterance.pitch = Math.min(1.8, Number(pitch.value) * 1.35);
  utterance.onstart = () => { $("preview-btn").disabled = true; $("preview-btn").innerHTML = "<span>Ⅱ</span> Playing preview"; };
  utterance.onend = utterance.onerror = () => { $("preview-btn").disabled = false; $("preview-btn").innerHTML = "<span>▶</span> Preview voice"; };
  speechSynthesis.speak(utterance);
  addHistory(text, "Preview");
}
async function loadProvider() {
  try {
    const health = await fetch("/api/health").then(r => r.json());
    if (!health.providerConfigured) return;
    $("provider-status").textContent = "AI provider connected";
    $("engine-note").textContent = "AI provider connected. Choose an AI voice to generate downloadable MP3 audio.";
    const response = await fetch("/api/voices");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load AI voices.");
    aiVoice.innerHTML = '<option value="">Choose an AI voice</option>' + data.voices.map(v => `<option value="${escapeAttr(v.id)}">${escapeHtml(v.name)} · ${escapeHtml(v.category)}</option>`).join("");
  } catch (error) { showToast(error.message || "Could not connect to the AI voice service."); }
}
async function generate() {
  const text = script.value.trim();
  if (!text) return showToast("Please enter some text first.");
  if (text.length > 5000) return showToast("Please keep your text under 5,000 characters.");
  const button = $("generate-btn");
  button.disabled = true; button.innerHTML = "<span>◌</span> Generating…";
  try {
    const response = await fetch("/api/speech", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voiceId: aiVoice.value, speed: Number(speed.value), stability: .5 })
    });
    if (!response.ok) {
      let data = {};
      try { data = await response.json(); } catch {}
      throw new Error(data.error || "MP3 generation failed.");
    }
    const blob = await response.blob();
    if (!blob.size || !blob.type.includes("audio")) throw new Error("The provider returned an invalid audio file.");
    generatedBlob = blob;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    audioUrl = URL.createObjectURL(blob);
    $("audio-player").src = audioUrl;
    $("audio-result").classList.remove("hidden");
    addHistory(text, "MP3");
    showToast("Your MP3 is ready to download.");
  } catch (error) { showToast(error.message || "Could not generate audio."); }
  finally { button.disabled = false; button.innerHTML = "<span>✦</span> Generate MP3 <b>↗</b>"; }
}
function downloadAudio() {
  if (!generatedBlob || !audioUrl) return showToast("Generate an MP3 first.");
  const a = document.createElement("a");
  a.href = audioUrl; a.download = `voxora-${new Date().toISOString().replace(/[:.]/g, "-")}.mp3`;
  document.body.appendChild(a); a.click(); a.remove();
}
script.addEventListener("input", updateCounts);
$("preview-btn").addEventListener("click", preview);
$("generate-btn").addEventListener("click", generate);
$("download-btn").addEventListener("click", downloadAudio);
$("clear-history").addEventListener("click", () => { historyItems = []; saveHistory(); renderHistory(); showToast("History cleared from this device."); });
$("history-list").addEventListener("click", e => {
  const button = e.target.closest("[data-reuse]");
  if (!button) return;
  const item = historyItems.find(x => x.id === button.dataset.reuse);
  if (item) { script.value = item.text; updateCounts(); $("studio").scrollIntoView({ behavior: "smooth" }); showToast("Text loaded into the editor."); }
});
$("speed").addEventListener("input", () => $("speed-value").textContent = `${Number(speed.value).toFixed(1)}×`);
$("pitch").addEventListener("input", () => $("pitch-value").textContent = Number(pitch.value).toFixed(1));
language.addEventListener("change", populateDeviceVoices);
voiceType.addEventListener("change", () => {
  document.querySelectorAll(".voice-card").forEach(card => card.classList.toggle("selected", card.dataset.style === voiceType.value));
});
document.querySelectorAll(".voice-card").forEach(card => card.addEventListener("click", () => {
  voiceType.value = card.dataset.style;
  document.querySelectorAll(".voice-card").forEach(x => x.classList.toggle("selected", x === card));
}));
$("menu-btn").addEventListener("click", () => $("sidebar").classList.toggle("open"));
document.querySelectorAll(".nav-item").forEach(link => link.addEventListener("click", () => $("sidebar").classList.remove("open")));
if ("speechSynthesis" in window) {
  populateDeviceVoices();
  speechSynthesis.addEventListener?.("voiceschanged", populateDeviceVoices);
  window.addEventListener("pageshow", populateDeviceVoices);
}
updateCounts(); renderHistory(); loadProvider();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
