const pianoList = document.querySelector(".piano-keys");
const pianoKeys = document.querySelectorAll(".piano-keys .key");
const volumeSlider = document.querySelector(".volume-slider input");
const keysCheckbox = document.querySelector(".keys-checkbox input");

const modeBtns = document.querySelectorAll(".mode-btn");
const lessonList = document.getElementById("lessonList");
const lessonTitle = document.getElementById("lessonTitle");
const lessonDesc = document.getElementById("lessonDesc");
const lessonMsg = document.getElementById("lessonMsg");
const progressWrap = document.getElementById("progressWrap");
const progressBar = document.getElementById("progressBar");
const listenBtn = document.getElementById("listenBtn");
const hintBtn = document.getElementById("hintBtn");
const restartBtn = document.getElementById("restartBtn");

let audioCtx;
let masterGain;
const keyLookup = {};  
const keyByNote = {}; 

let mode = "lesson";
let currentLesson = null;
let stepIndex = 0;
const heldNotes = new Set();
let mistakes = 0;
let demoTimers = [];

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
let quizTarget = "";
let quizScore = 0;
let quizTries = 0;
let quizStreak = 0;
let quizBest = 0;
let hintTimer;

function getVolume() {
  return Number(volumeSlider.value) / Number(volumeSlider.max || 100);
}

function startAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = getVolume();
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playTone(midi, duration = 1.2) {
  startAudio();

  const frequency = 440 * Math.pow(2, (midi - 69) / 12);
  const now = audioCtx.currentTime;

  const envelope = audioCtx.createGain();
  envelope.connect(masterGain);
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.5, now + 0.01);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);

  [["triangle", 1, 1], ["sine", 2, 0.25]].forEach(function (layer) {
    const osc = audioCtx.createOscillator();
    const level = audioCtx.createGain();
    osc.type = layer[0];
    osc.frequency.value = frequency * layer[1];
    level.gain.value = layer[2];
    osc.connect(level);
    level.connect(envelope);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  });
}

function setMessage(text, type) {
  lessonMsg.textContent = text;
  lessonMsg.className = type || "";
}

function clearTargets() {
  pianoKeys.forEach(function (key) {
    key.classList.remove("target");
  });
}

function flash(key, className) {
  key.classList.add(className);
  setTimeout(function () {
    key.classList.remove(className);
  }, 250);
}

function noteName(note) {
  return note.replace(/\d/g, "");
}

function pretty(name) {
  return name.replace("#", "♯");
}

function parseSteps(text) {
  return text.split(" ").map(function (step) {
    return step.split("+");
  });
}

const lessons = [
  {
    title: "1. Meet the keys",
    desc: "White keys repeat in a pattern. C sits just left of the group of two black keys. Play each glowing key.",
    steps: parseSteps("C4 D4 E4 F4 G4 A4 B4 C5")
  },
  {
    title: "2. Twinkle, Twinkle",
    desc: "Your first melody. Watch the jumps: C to G, then G to A.",
    steps: parseSteps("C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4")
  },
  {
    title: "3. Ode to Joy",
    desc: "Beethoven's famous theme. It mostly moves by step, which makes it great finger practice.",
    steps: parseSteps("E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4")
  },
  {
    title: "4. Three chords",
    desc: "A chord is several notes at once. Press all the glowing keys: C major, F major, then G major.",
    steps: parseSteps("C4+E4+G4 F4+A4+C5 G4+B4+D5 C4+E4+G4")
  },
  {
    title: "5. Sharps",
    desc: "Black keys are sharps (♯). Each one is just right of the white key with the same letter.",
    steps: parseSteps("C#4 D#4 F#4 G#4 A#4 C#5")
  }
];

function updateProgress() {
  const total = currentLesson ? currentLesson.steps.length : 1;
  const done = currentLesson ? stepIndex : 0;
  progressBar.style.width = (done / total * 100) + "%";
}

function showTargets() {
  clearTargets();
  if (!currentLesson || stepIndex >= currentLesson.steps.length) return;
  currentLesson.steps[stepIndex].forEach(function (note) {
    keyByNote[note].classList.add("target");
  });
}

function stopDemo() {
  demoTimers.forEach(clearTimeout);
  demoTimers = [];
}

function startLesson(index) {
  stopDemo();
  currentLesson = lessons[index];
  stepIndex = 0;
  mistakes = 0;
  heldNotes.clear();

  lessonTitle.textContent = currentLesson.title;
  lessonDesc.textContent = currentLesson.desc;
  setMessage("Press the glowing key to begin.");

  lessonList.querySelectorAll(".lesson-btn").forEach(function (btn, i) {
    btn.classList.toggle("on", i === index);   
  });

  updateProgress();
  showTargets();
}

function showLessonHome() {
  if (currentLesson) {
    lessonTitle.textContent = currentLesson.title;
    lessonDesc.textContent = currentLesson.desc;
    setMessage("Welcome back. Keep going!");
    updateProgress();
    showTargets();
  } else {
    lessonTitle.textContent = "Pick a lesson";
    lessonDesc.textContent = "Choose a lesson above. The key you need to press will glow orange.";
    setMessage("");
    updateProgress();
  }
}

function checkLessonPress(note) {
  if (!currentLesson || stepIndex >= currentLesson.steps.length) return;

  const target = currentLesson.steps[stepIndex];
  const key = keyByNote[note];

  if (target.includes(note)) {
    heldNotes.add(note);
    flash(key, "ok");

    if (heldNotes.size === target.length) {
      heldNotes.clear();
      stepIndex++;
      updateProgress();
      showTargets();

      if (stepIndex >= currentLesson.steps.length) {
        const total = currentLesson.steps.length;
        const accuracy = Math.round(total / (total + mistakes) * 100);
        setMessage("🎉 Lesson complete! Accuracy: " + accuracy + "% (" + mistakes + " wrong presses)", "good");
      } else {
        const left = currentLesson.steps.length - stepIndex;
        setMessage("Nice! " + left + " to go.", "good");
      }
    } else {
      setMessage("Good! Now add the rest of the chord.", "good");
    }
  } else if (!heldNotes.has(note)) {
    mistakes++;
    flash(key, "shake");
    setMessage("That was " + note + ". Look for the glowing key.", "bad");
  }
}

function showQuizStats() {
  lessonDesc.textContent =
    "Score: " + quizScore + "/" + quizTries +
    "   ·   Streak: " + quizStreak +
    "   ·   Best streak: " + quizBest;
}

function pickQuestion() {
  let name;
  do {
    name = NOTE_NAMES[Math.floor(Math.random() * NOTE_NAMES.length)];
  } while (name === quizTarget);

  quizTarget = name;
  lessonTitle.textContent = "Find any " + pretty(name);
  showQuizStats();
}

function startQuiz() {
  quizScore = 0;
  quizTries = 0;
  quizStreak = 0;
  quizBest = 0;
  quizTarget = "";
  clearTimeout(hintTimer);
  clearTargets();
  pickQuestion();
  setMessage("The letters are hidden. Tip: C is just left of the group of two black keys.");
}

function checkQuizPress(note) {
  const key = keyByNote[note];
  quizTries++;

  if (noteName(note) === quizTarget) {
    quizScore++;
    quizStreak++;
    if (quizStreak > quizBest) quizBest = quizStreak;
    clearTimeout(hintTimer);
    clearTargets();
    flash(key, "ok");
    setMessage("Correct! That's " + pretty(quizTarget) + ".", "good");
    pickQuestion();
  } else {
    quizStreak = 0;
    flash(key, "shake");
    setMessage("That was " + pretty(noteName(note)) + ". Try again.", "bad");
    showQuizStats();
  }
}

function giveHint() {
  if (mode !== "quiz") return;
  quizStreak = 0;
  clearTimeout(hintTimer);
  clearTargets();

  pianoKeys.forEach(function (key) {
    if (noteName(key.dataset.note) === quizTarget) {
      key.classList.add("target");
    }
  });

  hintTimer = setTimeout(clearTargets, 1500);
  setMessage("Hint used (streak reset). Notice where that key sits next to the black keys.");
  showQuizStats();
}

function setMode(newMode) {
  mode = newMode;
  stopDemo();
  clearTimeout(hintTimer);
  clearTargets();
  heldNotes.clear();

  modeBtns.forEach(function (btn) {
    btn.classList.toggle("on", btn.dataset.mode === mode);   // FIX: toggle
  });

  lessonList.hidden = mode !== "lesson";
  listenBtn.hidden = mode !== "lesson";
  progressWrap.hidden = mode !== "lesson";
  hintBtn.hidden = mode !== "quiz";
  restartBtn.hidden = mode === "free";
  pianoList.classList.toggle("quiz-hide", mode === "quiz");

  if (mode === "lesson") {
    showLessonHome();
  } else if (mode === "quiz") {
    startQuiz();
  } else {
    lessonTitle.textContent = "Free play";
    lessonDesc.textContent = "Experiment, make up melodies, and learn where the notes live.";
    setMessage("");
  }
}

modeBtns.forEach(function (btn) {
  btn.addEventListener("click", function () {
    setMode(btn.dataset.mode);
  });
});

function pressKey(key) {
  playTone(Number(key.dataset.midi));
  key.classList.add("active");

  if (mode === "lesson") checkLessonPress(key.dataset.note);
  else if (mode === "quiz") checkQuizPress(key.dataset.note);
}

function releaseKey(key) {
  key.classList.remove("active");
}

pianoKeys.forEach(function (key, index) {
  key.dataset.midi = 60 + index;
  keyLookup[key.dataset.key] = key;
  keyByNote[key.dataset.note] = key;   

  key.addEventListener("pointerdown", function () { pressKey(key); });
  key.addEventListener("pointerup", function () { releaseKey(key); });
  key.addEventListener("pointerleave", function () { releaseKey(key); });
  key.addEventListener("pointercancel", function () { releaseKey(key); });
});

function pressedKey(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = keyLookup[e.key.toLowerCase()];
  if (key) {
    e.preventDefault();
    pressKey(key);
  }
}

function releasedKey(e) {
  const key = keyLookup[e.key.toLowerCase()];
  if (key) releaseKey(key);
}

document.addEventListener("keydown", pressedKey);
document.addEventListener("keyup", releasedKey);

function handleVolume() {
  if (masterGain) masterGain.gain.value = getVolume();
}
volumeSlider.addEventListener("input", handleVolume);

function showHideKeys() {
  const labels = document.querySelectorAll(".piano-keys .key span");
  labels.forEach(function (label) {
    label.style.display = keysCheckbox.checked ? "block" : "none";
  });
}
keysCheckbox.addEventListener("change", showHideKeys);

lessons.forEach(function (lesson, index) {
  const btn = document.createElement("button");
  btn.className = "lesson-btn";
  btn.textContent = lesson.title;
  btn.addEventListener("click", function () { startLesson(index); });
  lessonList.appendChild(btn);
});

function playDemo() {
  if (!currentLesson) {
    setMessage("Choose a lesson first.", "bad");
    return;
  }
  stopDemo();
  currentLesson.steps.forEach(function (step, i) {
    const timer = setTimeout(function () {
      step.forEach(function (note) {
        const key = keyByNote[note];
        playTone(Number(key.dataset.midi), 0.9);
        key.classList.add("active");
        setTimeout(function () { key.classList.remove("active"); }, 300);
      });
    }, i * 550);
    demoTimers.push(timer);
  });
}

listenBtn.addEventListener("click", playDemo);
hintBtn.addEventListener("click", giveHint);

restartBtn.addEventListener("click", function () {
  if (mode === "lesson" && currentLesson) startLesson(lessons.indexOf(currentLesson));
  else if (mode === "quiz") startQuiz();
});