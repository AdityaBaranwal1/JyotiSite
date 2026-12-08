/* Practice lives entirely in this dialog. It never reads or writes the schedule. */
import { addDays, dateOf, DAYS, isoOf, longDate, mondayOf } from "./dates.js";
import { formatTime, timeRange } from "./schedule.js";

const dialog = document.querySelector("#practice-dialog");
const changeOpener = document.querySelector("#practice-open");
const addOpener = document.querySelector("#practice-open-add");
const find = (selector) => dialog.querySelector(selector);
const scroll = find(".practice-scroll");
const steps = [...dialog.querySelectorAll("[data-practice-step]")];
const dates = find("#practice-dates");
const time = find("#practice-time");
const start = find("#practice-start");
const dateHint = find("#practice-date-hint");
const dateFeedback = find("#practice-date-feedback");
const timeFeedback = find("#practice-time-feedback");
const replay = find("#practice-replay");
const tried = new Set();
let scope;
let opener;

function showStep(name) {
  for (const panel of steps) panel.hidden = panel.dataset.practiceStep !== name;
  if (!dialog.open) dialog.showModal();
  scroll.scrollTop = 0;
  find(`[data-practice-step="${name}"] h3`).focus({ preventScroll: true });
}

function openLesson(button, title, step) {
  opener = button;
  dialog.toggleAttribute("data-add-lesson", button === addOpener);
  find("#practice-title").textContent = title;
  showStep(step);
}

find("#practice-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (!dialog.open) opener?.focus({ preventScroll: true });
});

function resetTrial() {
  dates.reset();
  time.reset();
  dates.removeAttribute("data-ready");
  time.removeAttribute("data-ready");
  dateFeedback.textContent = "";
  timeFeedback.textContent = "";
}

changeOpener.addEventListener("click", () => {
  tried.clear();
  resetTrial();
  dateHint.textContent = "Both options work in practice.";
  openLesson(changeOpener, "Practice a schedule change", "change-find");
});
find("#practice-change").addEventListener("click", () => showStep("change-dates"));

dates.addEventListener("change", () => {
  dates.setAttribute("data-ready", "");
  dateFeedback.textContent = "";
});
dates.addEventListener("submit", (event) => {
  event.preventDefault();
  scope = new FormData(dates).get("practice-scope");
  if (scope) showStep("change-time");
  else dateFeedback.textContent = "Pick one of the options, then press Continue.";
});

time.addEventListener("change", () => {
  time.toggleAttribute("data-ready", start.selectedIndex > 0);
  timeFeedback.textContent = "";
});
time.addEventListener("submit", (event) => {
  event.preventDefault();
  if (start.selectedIndex < 1) {
    timeFeedback.textContent = "Pick a different start time, then press Save.";
    return;
  }
  const newTime = start.selectedOptions[0].textContent;
  find("#practice-result-scope").textContent = scope === "one"
    ? "Only June 8 changed." : "June 8 and later Mondays changed.";
  find("#practice-first-time").textContent = newTime;
  find("#practice-next-time").textContent = scope === "one" ? start.options[0].textContent : newTime;
  showStep("change-result");
});

find("#practice-undo").addEventListener("click", () => {
  tried.add(scope);
  const both = tried.size === 2;
  find("#practice-replay-cue").hidden = both;
  find("#practice-finished").hidden = !both;
  replay.textContent = tried.has("one") ? "Try changing every week" : "Try changing one date";
  showStep("change-done");
});

replay.addEventListener("click", () => {
  resetTrial();
  dateHint.textContent = tried.has("one") ? "Try Every week this time." : "Try Only Monday, June 8 this time.";
  showStep("change-dates");
});

/* Adding starts on an empty day, just like the button in the real week view. */
const addForm = find("#practice-add-form");
const addButton = find("#practice-add-open");
const addName = find("#practice-add-name");
const addDate = find("#practice-add-date");
const addStart = find("#practice-add-start");
const addEnd = find("#practice-add-end");
const addFeedback = find("#practice-add-feedback");
const weekly = () => addForm.elements["practice-repeat"].value === "weekly";
const weekday = (iso) => DAYS[dateOf(iso).getDay()];

for (let minutes = 6 * 60; minutes <= 22 * 60; minutes += 15) {
  const value = `${Math.floor(minutes / 60)}`.padStart(2, "0") + ":" + `${minutes % 60}`.padStart(2, "0");
  addStart.add(new Option(formatTime(value), value, value === "10:00"));
  addEnd.add(new Option(formatTime(value), value));
}

function updateAddForm() {
  const day = weekday(addDate.value || addDate.defaultValue);
  find("#practice-add-weekly").textContent = `Every ${day}, from then on`;
  addDate.labels[0].textContent = weekly() ? "Starting on" : "Date";
  addForm.toggleAttribute("data-ready", Boolean(addName.value.trim() && addDate.value &&
    (!addEnd.value || addEnd.value > addStart.value)));
  addFeedback.textContent = "";
}

addOpener.addEventListener("click", () => {
  addDate.defaultValue = addDays(isoOf(mondayOf(new Date())), 7);
  const label = longDate(addDate.defaultValue);
  find("#practice-add-day").textContent = label;
  addButton.textContent = `+ Add a program on ${label}`;
  openLesson(addOpener, "Practice adding a program", "add-find");
});
addButton.addEventListener("click", () => {
  addForm.reset();
  updateAddForm();
  showStep("add-form");
});
addForm.addEventListener("input", updateAddForm);
find("#practice-add-cancel").addEventListener("click", () => showStep("add-find"));
addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = addName.value.trim();
  const date = addDate.value;
  if (!title) {
    addFeedback.textContent = "Please give the program a name.";
    addName.focus();
    return;
  }
  if (!date) {
    addFeedback.textContent = "Please choose a date.";
    addDate.focus();
    return;
  }
  if (addEnd.value && addEnd.value <= addStart.value) {
    addFeedback.textContent = "The end time should be after the start time.";
    addEnd.focus();
    return;
  }
  find("#practice-added-name").textContent = title;
  find("#practice-added-when").textContent = `${longDate(date)}, ${timeRange(addStart.value, addEnd.value)}`;
  find("#practice-added-repeat").textContent = weekly()
    ? `Every ${weekday(date)}, from then on.` : "Just this once.";
  showStep("add-result");
});
find("#practice-add-undo").addEventListener("click", () => showStep("add-done"));
find("#practice-add-again").addEventListener("click", () => showStep("add-find"));
