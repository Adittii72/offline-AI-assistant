(function () {
  // Elements
  const root = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');

  // Reminders
  const reminderForm = document.getElementById('reminderForm');
  const timerInputs = document.getElementById('timerInputs');
  const alarmInputs = document.getElementById('alarmInputs');
  const remindersList = document.getElementById('remindersList');
  const stopAllBtn = document.getElementById('stopAll');

  // Voice
  const micButton = document.getElementById('micButton');
  const sttTranscript = document.getElementById('sttTranscript');
  const speakButton = document.getElementById('speakButton');
  const ttsText = document.getElementById('ttsText');

  // GK
  const gkForm = document.getElementById('gkForm');
  const gkQuestion = document.getElementById('gkQuestion');
  const gkAnswer = document.getElementById('gkAnswer');

  // Log
  const logView = document.getElementById('log');

  // State
  const state = {
    theme: loadTheme(),
    reminders: [],
    nextId: 1,
    stt: { listening: false, recognition: null }
  };

  // -------------------------------
  // Theme
  // -------------------------------
  applyTheme(state.theme);
  themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme(state.theme);
    saveTheme(state.theme);
  });

  function applyTheme(mode) {
    root.classList.toggle('light', mode === 'light');
  }
  function saveTheme(mode) {
    try { localStorage.setItem('theme', mode); } catch {}
  }
  function loadTheme() {
    try { return localStorage.getItem('theme') || 'dark'; } catch { return 'dark'; }
  }

  // -------------------------------
  // Reminder form
  // -------------------------------
  reminderForm.addEventListener('change', (e) => {
    if (e.target.name === 'mode') {
      timerInputs.classList.toggle('hidden', e.target.value !== 'timer');
      alarmInputs.classList.toggle('hidden', e.target.value !== 'alarm');
    }
  });

  reminderForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData(reminderForm);
    const mode = form.get('mode') || 'timer';
    const message = String(form.get('message') || '').trim();

    if (!message) {
      notify('Please enter a reminder message.', 'warn');
      return;
    }

    if (mode === 'timer') {
      const minutes = Number(form.get('minutes') || 0);
      const seconds = Number(form.get('seconds') || 0);
      const totalMs = (minutes * 60 + seconds) * 1000;
      if (totalMs <= 0) {
        notify('Please set a valid timer duration.', 'warn');
        return;
      }
      addTimerReminder({ message, totalMs });
      apiSetReminder({ type: 'timer', message, duration_ms: totalMs });
    } else {
      const timeStr = form.get('alarmTime');
      if (!timeStr) {
        notify('Please select a valid alarm time.', 'warn');
        return;
      }
      addAlarmReminder({ message, timeStr });
      apiSetReminder({ type: 'alarm', message, time: timeStr });
    }

    reminderForm.reset();
    reminderForm.querySelector('input[name="mode"][value="timer"]').checked = true;
    timerInputs.classList.remove('hidden');
    alarmInputs.classList.add('hidden');
  });

  function addTimerReminder({ message, totalMs }) {
    const id = state.nextId++;
    const eta = new Date(Date.now() + totalMs);
    const etaText = eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const timeoutId = setTimeout(() => {
      notify(`⏰ Reminder: ${message}`);
      removeReminder(id);
    }, totalMs);

    const cancel = () => {
      clearTimeout(timeoutId);
      removeReminder(id);
      notify('Timer canceled.');
      apiCancelReminder({ id });
    };

    state.reminders.push({ id, mode: 'timer', message, etaText, cancel });
    renderReminders();
    notify(`Timer set for ${humanizeMs(totalMs)} (at ${etaText}).`);
  }

  function addAlarmReminder({ message, timeStr }) {
    const id = state.nextId++;
    const now = new Date();
    const [hh, mm] = timeStr.split(':').map(Number);
    const alarm = new Date(now);
    alarm.setHours(hh, mm, 0, 0);

    let delta = alarm.getTime() - now.getTime();
    if (delta <= 0) {
      delta += 24 * 60 * 60 * 1000;
      alarm.setDate(alarm.getDate() + 1);
    }

    const etaText = alarm.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const timeoutId = setTimeout(() => {
      notify(`⏰ Alarm: ${message}`);
      removeReminder(id);
    }, delta);

    const cancel = () => {
      clearTimeout(timeoutId);
      removeReminder(id);
      notify('Alarm canceled.');
      apiCancelReminder({ id });
    };

    state.reminders.push({ id, mode: 'alarm', message, etaText, cancel });
    renderReminders();
    notify(`Alarm set for ${etaText}.`);
  }

  function removeReminder(id) {
    state.reminders = state.reminders.filter(r => r.id !== id);
    renderReminders();
  }

  function renderReminders() {
    remindersList.innerHTML = '';
    state.reminders.forEach(rem => {
      const li = document.createElement('li');
      li.className = 'reminder-item';
      li.innerHTML = `
        <div class="reminder-meta">
          <p class="reminder-title">${rem.message}</p>
          <span class="reminder-sub">
            ${rem.mode === 'timer' ? `Timer • due at ${rem.etaText}` : `Alarm • at ${rem.etaText}`}
          </span>
        </div>
        <button type="button" class="secondary-button">Cancel</button>
      `;
      li.querySelector('button').addEventListener('click', rem.cancel);
      remindersList.appendChild(li);
    });

    stopAllBtn.disabled = state.reminders.length === 0;
  }

  stopAllBtn.addEventListener('click', () => {
    [...state.reminders].forEach(r => r.cancel());
    apiCancelAllReminders();
    notify('All reminders stopped.');
  });

  // -------------------------------
  // STT
  // -------------------------------
  micButton.addEventListener('click', async () => {
    if (!state.stt.recognition) {
      const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (Rec) {
        const rec = new Rec();
        rec.lang = 'en-US';
        rec.interimResults = true;
        rec.continuous = false;

        rec.onstart = () => {
          state.stt.listening = true;
          micButton.textContent = '🛑 Stop Listening';
          notify('Listening...');
        };
        rec.onresult = (e) => {
          let text = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            text += e.results[i][0].transcript;
          }
          sttTranscript.value = text.trim();
        };
        rec.onerror = () => notify('STT error.', 'warn');
        rec.onend = () => {
          state.stt.listening = false;
          micButton.textContent = '🎤 Start Listening';
          const text = sttTranscript.value.trim();
          if (text) apiSpeechToText({ transcript: text });
        };

        state.stt.recognition = rec;
      } else {
        notify('Browser does not support STT. Using placeholder.', 'warn');
        sttTranscript.value = 'Example transcription';
        apiSpeechToText({ transcript: 'Example transcription', simulated: true });
        return;
      }
    }

    state.stt.listening ? state.stt.recognition.stop() : state.stt.recognition.start();
  });

  // -------------------------------
  // TTS
  // -------------------------------
  speakButton.addEventListener('click', () => {
    const text = ttsText.value.trim();
    if (!text) return notify('Enter text first.', 'warn');

    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.onstart = () => notify('Speaking...');
      utter.onend = () => notify('Done.');
      speechSynthesis.speak(utter);
    } else {
      notify('TTS not supported in this browser.', 'warn');
    }

    apiTextToSpeech({ text });
  });

  // -------------------------------
  // GK
  // -------------------------------
  gkForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = gkQuestion.value.trim();
    if (!q) return;
    gkAnswer.textContent = 'Thinking...';
    apiGeneralKnowledge({ question: q });
  });

  // -------------------------------
  // Utils
  // -------------------------------
  function notify(text, level = 'info') {
    const div = document.createElement('div');
    div.className = 'log-entry';
    div.textContent = text;
    logView.prepend(div);
  }
  function humanizeMs(ms) {
    const totalSeconds = Math.round(ms / 1000);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return m ? `${m}m ${s}s` : `${s}s`;
  }

  // -------------------------------
  // Backend API calls
  // -------------------------------
  function apiSetReminder(payload) {
    fetch('http://127.0.0.1:5000/api/set_reminder', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => res.json())
      .then(data => notify(`Reminder set (ID: ${data.reminder_id})`))
      .catch(() => notify('Error setting reminder', 'warn'));
  }

  function apiCancelReminder(payload) {
    fetch('http://127.0.0.1:5000/api/cancel_reminder', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => res.json())
      .then(data => notify(data.message))
      .catch(() => notify('Error cancelling reminder', 'warn'));
  }

  function apiCancelAllReminders() {
    fetch('http://127.0.0.1:5000/api/cancel_all', { method: 'POST' })
      .then(res => res.json())
      .then(data => notify(data.message))
      .catch(() => notify('Error cancelling all reminders', 'warn'));
  }

  function apiSpeechToText(payload) {
    fetch('http://127.0.0.1:5000/api/speech_to_text', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => res.json())
      .then(data => notify(`Backend STT: ${data.text}`))
      .catch(() => notify('STT backend error', 'warn'));
  }

  function apiTextToSpeech(payload) {
    fetch('http://127.0.0.1:5000/api/text_to_speech', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => res.json())
      .then(data => notify(data.message || 'TTS done'))
      .catch(() => notify('TTS backend error', 'warn'));
  }

  function apiGeneralKnowledge(payload) {
    fetch('http://127.0.0.1:5000/api/gk', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(res => res.json())
      .then(data => {
        gkAnswer.textContent = data.answer;
        notify(`GK Answer: ${data.answer}`);
      })
      .catch(() => {
        gkAnswer.textContent = 'Error fetching answer.';
        notify('GK backend error', 'warn');
      });
  }
})();
