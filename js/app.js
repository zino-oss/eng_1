/* --- globals --- */
const SHEET_LINKS = {
    dict: "data/dict.csv",
    blanks: "data/blanks.csv",
    const: "data/const.csv"
};

let RAW_DATA = { dict: [], blanks: [], const: [] };
let currentMode = 'dict';
let currentIndex = 0;
let dragX = 0, dragY = 0;
let builtArr = [];

let failedWords = [];
let roundProgress = { dict: 1, blanks: 1, const: 1 };
let userPermissions = ['dict', 'blanks', 'const', 'scenarios', 'practice'];

// --- Local Authentication System ---
const VALID_USERS = {
    'admin': 'admin123',
    'lera': '1234',
    'zhenya': '1234',
    'guest': 'guest'
};

let currentUser = null;

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById('login-overlay').style.display = 'flex';
});

function loginEmail() {
    const u = document.getElementById('login-email').value.toLowerCase().trim();
    const p = document.getElementById('login-pass').value.trim();

    if (VALID_USERS[u] && VALID_USERS[u] === p) {
        currentUser = { uid: u };
        document.getElementById('login-overlay').style.display = 'none';
        if (document.getElementById('auth-error-msg')) document.getElementById('auth-error-msg').innerText = '';

        let localProg = {
            dict: parseInt(localStorage.getItem(`${u}_round_dict`)) || 1,
            blanks: parseInt(localStorage.getItem(`${u}_round_blanks`)) || 1,
            const: parseInt(localStorage.getItem(`${u}_round_const`)) || 1
        };
        let localFailed = JSON.parse(localStorage.getItem(`${u}_failed_srs`) || '[]');

        roundProgress = localProg;
        failedWords = localFailed;

        initApp();
    } else {
        if (document.getElementById('auth-error-msg')) {
            document.getElementById('auth-error-msg').innerText = "שם משתמש או סיסמה שגויים.";
        }
    }
}

function logout() {
    currentUser = null;
    location.reload();
}

function syncCloud() {
    if (currentUser) {
        const u = currentUser.uid;
        localStorage.setItem(`${u}_round_dict`, roundProgress.dict);
        localStorage.setItem(`${u}_round_blanks`, roundProgress.blanks);
        localStorage.setItem(`${u}_round_const`, roundProgress.const);
        localStorage.setItem(`${u}_failed_srs`, JSON.stringify(failedWords));
    }
}

function saveSRS() { syncCloud(); }

/* --- Dark Mode Logic --- */
function toggleTheme() {
    const body = document.body;
    const currentTheme = body.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    body.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    document.getElementById('theme-toggle').innerText = newTheme === 'dark' ? '☀️' : '🌙';
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.body.setAttribute('data-theme', savedTheme);
    document.getElementById('theme-toggle').innerText = savedTheme === 'dark' ? '☀️' : '🌙';
}

function escAttr(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function showError(msg) {
    const banner = document.getElementById('error-banner');
    banner.textContent = msg;
    banner.style.display = 'block';
    setTimeout(() => banner.style.display = 'none', 5000);
}

async function initApp() {
    initTheme();
    try {
        for (let mode in SHEET_LINKS) {
            const response = await fetch(SHEET_LINKS[mode] + '?t=' + Date.now());
            if (!response.ok) {
                console.warn(`File ${SHEET_LINKS[mode]} not found, bypassing.`);
                RAW_DATA[mode] = [];
                continue;
            }
            const csvText = await response.text();
            const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
            RAW_DATA[mode] = parsed.data;
        }
        document.getElementById('loader').style.display = 'none';
        renderStep();
    } catch (e) {
        showError(`Ошибка загрузки: ${e.message}.`);
        document.getElementById('loader').style.display = 'none';
        renderStep();
    }
}

function getActiveData() {
    const r = roundProgress[currentMode];
    if (RAW_DATA[currentMode]) {
        let active = RAW_DATA[currentMode].filter(item => parseInt(item.round) === r);
        if (currentMode === 'dict' && failedWords.length > 0) {
            const activeWords = active.map(i => i.word);
            const extra = failedWords.filter(fw => !activeWords.includes(fw.word)).slice(0, 2);
            active = active.concat(extra);
        }
        return active;
    }
    return [];
}

let chatHistory = [];
const GEMINI_API_KEY = "AIzaSyCY8ZGrAqlPHLzWXPM8z_MC0saPGSsT5Is";
let aiConfig = {
    location: '',
    myChar: '',
    botChar: ''
};

let voiceOnlyMode = false;
function toggleVoiceOnly() {
    voiceOnlyMode = !voiceOnlyMode;
    renderScenarios();
}

function renderScenarios() {
    const area = document.getElementById('game-area');
    document.getElementById('round-title').innerText = 'Симуляция';
    document.getElementById('step-counter').innerText = '🤖';

    if (chatHistory.length === 0 && !aiConfig.location) {
        area.innerHTML = `
            <div style="width:100%; max-width:320px; display:flex; flex-direction:column; gap:12px; align-items:center;">
                <div style="color:var(--text-main); font-weight:800; font-size:1.1rem; text-align:center;">Настройки ИИ сценария</div>
                
                <input type="text" id="ai-location" placeholder="Локация (например, аэропорт)" value="Аэропорт в Израиле"
                    style="width:100%; padding:12px; border-radius:15px; border:none; box-shadow:var(--inner-shadow); background:var(--bg-color); color:var(--text-main); font-family:inherit;">
                
                <input type="text" id="ai-mychar" placeholder="Я (например, Габриэль турист)" value="Габриэль, турист из Коста-Рики"
                    style="width:100%; padding:12px; border-radius:15px; border:none; box-shadow:var(--inner-shadow); background:var(--bg-color); color:var(--text-main); font-family:inherit;">
                
                <input type="text" id="ai-botchar" placeholder="Бот (например, таксист)" value="Ёси, нервный таксист"
                    style="width:100%; padding:12px; border-radius:15px; border:none; box-shadow:var(--inner-shadow); background:var(--bg-color); color:var(--text-main); font-family:inherit;">
                    
                <button class="word-chip" style="margin-top:10px; width:100%; background:var(--accent-blue); color:white;" onclick="startAIScenario()">Начать разговор</button>
            </div>
        `;
    } else {
        area.innerHTML = `
            <div style="width:100%; max-width:340px; display:flex; flex-direction:column; height: 100%;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <span style="font-weight:700; color:var(--text-main); font-size:0.8rem;">📍 ${aiConfig.location}</span>
                    <div style="display:flex; gap:10px; align-items:center;">
                        <button onclick="toggleVoiceOnly()" style="background:var(--bg-color); border:none; box-shadow:var(--soft-shadow); padding:5px 10px; border-radius:10px; color:var(--accent-blue); font-weight:800; font-size:0.75rem; cursor:pointer;" title="Toggle Voice-Only Mode">${voiceOnlyMode ? '🙈 Voice Only: ON' : '👀 Voice Only: OFF'}</button>
                        <button onclick="resetAIScenario()" style="background:none; border:none; color:var(--wrong); font-weight:700; cursor:pointer;">Завершить ✖</button>
                    </div>
                </div>
                
                <div id="chat-box" style="flex:1; overflow-y:auto; display:flex; max-height:280px; flex-direction:column; gap:10px; padding:10px; background:var(--bg-color); box-shadow:var(--inner-shadow); border-radius:20px; margin-bottom:10px;">
                    ${chatHistory.map(msg => `
                        <div style="align-self:${msg.role === 'user' ? 'flex-end' : 'flex-start'}; background:${msg.role === 'user' ? 'var(--accent-blue)' : 'var(--bg-color)'}; color:${msg.role === 'user' ? 'white' : 'var(--text-main)'}; padding:10px 14px; border-radius:15px; box-shadow:var(--soft-shadow); max-width:85%; word-wrap:break-word; font-size:0.9rem; filter:${voiceOnlyMode ? 'blur(6px)' : 'none'}; transition:0.3s; user-select:${voiceOnlyMode ? 'none' : 'auto'};">
                            <b>${msg.role === 'user' ? '👤 You' : '🤖 ' + aiConfig.botChar.split(',')[0]}:</b><br>${voiceOnlyMode && msg.role === 'user' ? '<i>Voice message...</i>' : msg.content}
                        </div>
                    `).join('')}
                    <div id="typing-indicator" style="display:none; color:var(--text-main); font-size:0.8rem; align-self:flex-start; margin-left:10px; filter:${voiceOnlyMode ? 'blur(6px)' : 'none'};">Печатает...</div>
                </div>
                
                <div style="display:flex; gap:8px; align-items:center;">
                    <input type="text" id="chat-input" placeholder="Type message or record..." onkeypress="if(event.key === 'Enter') sendChatMessage()"
                        style="flex:1; padding:12px; min-width:0; border-radius:20px; border:none; box-shadow:var(--inner-shadow); background:var(--bg-color); color:var(--text-main); font-family:inherit;">
                    <button id="chat-mic-btn" onclick="toggleChatDictation()" style="width:40px; height:40px; flex-shrink:0; border-radius:50%; border:none; background:var(--bg-color); color:var(--text-main); font-size:1.2rem; cursor:pointer; box-shadow:var(--soft-shadow); display:flex; align-items:center; justify-content:center; transition:0.3s;" title="Click to record">🎙️</button>
                    <button onclick="sendChatMessage()" style="width:40px; height:40px; flex-shrink:0; border-radius:50%; border:none; background:var(--accent-blue); color:white; font-size:1.2rem; cursor:pointer; box-shadow:var(--soft-shadow); display:flex; align-items:center; justify-content:center;">➤</button>
                </div>
            </div>
        `;
        setTimeout(() => {
            const chatBox = document.getElementById('chat-box');
            if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
            const input = document.getElementById('chat-input');
            if (input) input.focus();
        }, 50);
    }
}

function startAIScenario() {
    aiConfig.location = document.getElementById('ai-location').value;
    aiConfig.myChar = document.getElementById('ai-mychar').value;
    aiConfig.botChar = document.getElementById('ai-botchar').value;

    chatHistory = [];
    renderScenarios();
    generateAIResponse("System: The user just arrived. Start the conversation as the bot.");
}

function resetAIScenario() {
    chatHistory = [];
    aiConfig.location = '';
    renderScenarios();
}

async function sendChatMessage() {
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (!msg) return;

    chatHistory.push({ role: 'user', content: msg });
    input.value = '';
    renderScenarios();

    await generateAIResponse(msg);
}

async function generateAIResponse(userMsg) {
    document.getElementById('typing-indicator').style.display = 'block';

    const contextPrompt = `You are playing a roleplay game. Location: ${aiConfig.location}. You are ${aiConfig.botChar}. The user is playing the character: ${aiConfig.myChar}. Keep your responses strictly in character, natural, highly conversational, short, and strictly in English. Do not break character. Do not use asterisks for actions like *smiles*. CRITICAL INSTRUCTION: If the user made any grammatical, vocabulary, or spelling errors in their English message, you MUST append a "[Teacher Note: ...]" at the very end of your response, gently explaining the correction in English. If their English is perfect, do not append a note. Start the conversation with a greeting appropriate for your character towards the user if it's the first message.`;

    const contents = [{
        role: 'user',
        parts: [{ text: contextPrompt }]
    }, {
        role: 'model',
        parts: [{ text: "Understood. I am ready to start the roleplay in English." }]
    }];

    chatHistory.forEach(msg => {
        contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        });
    });

    if (userMsg.startsWith("System:")) {
        contents.push({
            role: 'user',
            parts: [{ text: "Start the conversation." }]
        });
    }

    try {
        const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=' + GEMINI_API_KEY, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: contents })
        });

        const data = await response.json();
        if (data.error) throw new Error(data.error.message);

        const botReply = data.candidates[0].content.parts[0].text;
        chatHistory.push({ role: 'bot', content: botReply });
        renderScenarios();
        playTTS(botReply);
    } catch (e) {
        alert("API Error: " + e.message);
        document.getElementById('typing-indicator').style.display = 'none';
        chatHistory.pop(); // remove user message if failed
    }
}

function playTTS(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const msg = new SpeechSynthesisUtterance(text);
        msg.lang = 'en-US';
        msg.rate = 0.9;
        window.speechSynthesis.speak(msg);
    }
}

let chatRecognition = null;
function toggleChatDictation() {
    const btn = document.getElementById('chat-mic-btn');
    const input = document.getElementById('chat-input');

    if (chatRecognition) {
        chatRecognition.stop();
        return;
    }

    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert("הדפדפן שלך אינו תומך בזיהוי קול. אנא נסה ב-Chrome.");
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    chatRecognition = new SpeechRecognition();
    chatRecognition.lang = 'en-US';
    chatRecognition.interimResults = false;

    chatRecognition.onstart = function () {
        btn.style.boxShadow = 'var(--inner-shadow)';
        btn.style.color = 'var(--wrong)';
        input.placeholder = "Listening...";
    };

    chatRecognition.onresult = function (event) {
        const transcript = event.results[0][0].transcript;
        input.value = (input.value + ' ' + transcript).trim();
    };

    chatRecognition.onend = function () {
        btn.style.boxShadow = 'var(--soft-shadow)';
        btn.style.color = 'var(--text-main)';
        input.placeholder = "Type message or record...";
        chatRecognition = null;
    };

    chatRecognition.onerror = function (event) {
        btn.style.boxShadow = 'var(--soft-shadow)';
        btn.style.color = 'var(--text-main)';
        input.placeholder = "Error: " + event.error;
        chatRecognition = null;
    };

    chatRecognition.start();
}


let PRACTICE_ITEMS = [
    "Hello my friend", "How are you today", "I love dogs", "The cat is on the table", "Good morning everyone",
    "Where is the airport", "I would like a coffee", "It is nice to meet you", "See you tomorrow", "This is very beautiful",
    "What is your name", "I live in Israel", "The weather is nice", "I need some help", "How much does it cost",
    "I am very happy", "Are you hungry", "Let us go home", "I have a question", "Can you repeat that",
    "I do not understand", "Excuse me please", "Where is the bathroom", "I am looking for a hotel", "Do you speak English",
    "Nice to see you again", "I am tired", "Have a good day", "What time is it", "I want to sleep",
    "Where is the train station", "Can I pay with credit card", "I will be right back", "This is delicious", "Let us take a walk",
    "I am from another country", "Do you like music", "I read a good book", "What do you think", "I am ready to go",
    "Please open the window", "Close the door", "I forgot my keys", "Are you okay", "Call me later",
    "I need a doctor", "Where can I buy food", "That is a great idea", "I am busy right now", "Thank you very much"
];
let currentPractice = 0;

function renderPractice() {
    const area = document.getElementById('game-area');
    document.getElementById('round-title').innerText = 'Произношение';
    document.getElementById('step-counter').innerText = '🎤';

    if (currentPractice >= PRACTICE_ITEMS.length) currentPractice = 0;

    const phrase = PRACTICE_ITEMS[currentPractice];

    area.innerHTML = `
        <div style="width:100%; max-width:320px; display:flex; flex-direction:column; gap:30px; align-items:center;">
            <div style="color:var(--text-main); font-weight:800; font-size:1.4rem;">Say this out loud:</div>
            <div style="font-size:2rem; font-weight:800; color:var(--accent-blue); text-align:center;">${phrase}</div>
            
            <div style="display:flex; gap: 20px;">
                <button style="width:70px; height:70px; border-radius:50%; background:var(--bg-color); box-shadow:var(--soft-shadow); border:none; font-size:1.8rem; cursor:pointer; display:flex; justify-content:center; align-items:center; transition:0.3s;" onclick="playTTS('${escAttr(phrase)}')" title="Listen to pronunciation">
                    🔊
                </button>
                <button id="mic-btn" style="width:70px; height:70px; border-radius:50%; background:var(--accent-blue); color:white; box-shadow:var(--soft-shadow); border:none; font-size:1.8rem; cursor:pointer; display:flex; justify-content:center; align-items:center; transition:0.3s;" onclick="startDictation('${escAttr(phrase)}')" title="Speak now">
                    🎙️
                </button>
            </div>
            
            <div id="speech-result" style="color:var(--text-main); opacity:0.8; font-weight:700; text-align:center; min-height: 20px;"></div>
        </div>
    `;
}

function startDictation(targetPhrase) {
    const btn = document.getElementById('mic-btn');
    const res = document.getElementById('speech-result');

    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        res.innerHTML = "הדפדפן שלך אינו תומך בזיהוי קול. אנא נסה ב-Chrome.";
        return;
    }

    btn.style.boxShadow = 'var(--inner-shadow)';
    btn.style.color = 'var(--wrong)';
    res.innerHTML = "Listening...";

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.start();

    recognition.onresult = function (event) {
        const rawSpeech = event.results[0][0].transcript.toLowerCase();

        const cleanTarget = targetPhrase.toLowerCase().replace(/[.,!?]/g, '').trim();
        const cleanSpeech = rawSpeech.replace(/[.,!?]/g, '').trim();

        const targetWords = cleanTarget.split(/\s+/).filter(w => w.length > 0);
        const speechWords = cleanSpeech.split(/\s+/).filter(w => w.length > 0);

        let matches = 0;
        let tempSpeechWords = [...speechWords];
        targetWords.forEach(w => {
            const idx = tempSpeechWords.indexOf(w);
            if (idx > -1) {
                matches++;
                tempSpeechWords.splice(idx, 1);
            }
        });

        const accuracy = matches / targetWords.length;
        const wordCountDiff = Math.abs(speechWords.length - targetWords.length);
        const lengthPenalty = wordCountDiff * 0.1;

        const finalScore = accuracy - lengthPenalty;
        const passingScore = targetWords.length <= 2 ? 0.99 : 0.65;

        btn.style.boxShadow = 'var(--soft-shadow)';
        btn.style.color = '';

        if (finalScore >= passingScore) {
            res.innerHTML = `You said: "${cleanSpeech}" ✅`;
            confetti({ particleCount: 30, spread: 40, origin: { y: 0.8 } });
            setTimeout(() => { currentPractice++; renderPractice(); }, 2000);
        } else {
            res.innerHTML = `You said: "${cleanSpeech}" ❌<br><span style="font-size:0.8rem">Try again!</span>`;
        }
    };

    recognition.onerror = function (event) {
        btn.style.boxShadow = 'var(--soft-shadow)';
        btn.style.color = '';
        res.innerHTML = "Error: " + event.error;
    };
}


function setMode(mode) {
    currentMode = mode;
    currentIndex = 0;
    builtArr = [];
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('nav-' + mode).classList.add('active');

    if (mode === 'scenarios') {
        renderScenarios();
    } else if (mode === 'practice') {
        renderPractice();
    } else {
        renderStep();
    }
}

function openProfile() {
    currentMode = 'profile';
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById('nav-profile').classList.add('active');

    const area = document.getElementById('game-area');
    document.getElementById('round-title').innerText = 'Профиль | Прогресс';
    document.getElementById('progress-fill').style.width = '100%';
    document.getElementById('progress-percent').innerText = '';
    document.getElementById('step-counter').innerText = '🏆';

    area.innerHTML = `
        <div style="width:100%; max-width:300px; display:flex; flex-direction:column; gap:15px; align-items:center;">
            <div style="font-size:3rem;">👑</div>
            <h2 style="color:var(--text-main); font-family:'Comfortaa'; margin:0;">Мой прогресс</h2>
            <div style="background:var(--bg-color); box-shadow:var(--inner-shadow); width:100%; border-radius:20px; padding:20px; box-sizing:border-box; color:var(--text-main);">
                <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                    <b>Словарик:</b> <span>Раунд ${roundProgress['dict']}</span>
                </div>
                <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
                    <b>Пропуски:</b> <span>Раунд ${roundProgress['blanks']}</span>
                </div>
                <div style="display:flex; justify-content:space-between;">
                    <b>Сборка:</b> <span>Раунд ${roundProgress['const']}</span>
                </div>
            </div>
            
            <button class="word-chip" style="margin-top:10px;" onclick="resetApp()">Сбросить прогресс ⚠️</button>
            <button class="word-chip" style="margin-top:10px; background:var(--bg-color);" onclick="logout()">התנתק מהחשבון (Log out)</button>
        </div>
    `;
}

function renderStep() {
    const area = document.getElementById('game-area');
    const modeData = getActiveData();
    const total = modeData.length;
    const curRound = roundProgress[currentMode];

    document.getElementById('round-title').innerText = `${getModeName(currentMode)} | Раунд ${curRound}`;

    if (total === 0) {
        area.innerHTML = `<div style="text-align:center; color:var(--text-main); padding:20px; font-family:'Comfortaa'">Нет данных для раунда ${curRound} (או שעדיין אין קובץ). 🏆</div>`;
        document.getElementById('progress-fill').style.width = '100%';
        document.getElementById('progress-percent').innerText = '100%';
        document.getElementById('step-counter').innerText = '0/0';
        return;
    }

    if (currentIndex >= total) {
        showFinish();
        return;
    }

    const data = modeData[currentIndex];
    const percent = Math.round((currentIndex / total) * 100);
    document.getElementById('progress-fill').style.width = percent + '%';
    document.getElementById('progress-percent').innerText = percent + '%';
    document.getElementById('step-counter').innerText = (currentIndex + 1) + '/' + total;

    if (currentMode === 'dict') {
        area.innerHTML = `
            <div id="drop-0" class="drop-zone top">${data.opt0 || ''}</div>
            <div id="drop-1" class="drop-zone left">${data.opt1 || ''}</div>
            <div id="drop-2" class="drop-zone right">${data.opt2 || ''}</div>
            <div id="drop-3" class="drop-zone bottom">${data.opt3 || ''}</div>
            <div id="drag-card">
                <span style="font-size:1.4rem; font-weight:800; color:var(--accent-blue); text-align:center; padding: 0 10px">${data.word || ''}</span>
                <span style="color:var(--text-main); opacity:0.8; font-size:0.85rem; margin-top:8px; font-weight:600;">${data.trans || ''}</span>
            </div>
        `;
        const correctIdx = parseInt(data.correct) >= 0 ? parseInt(data.correct) : 0;
        initDragLogic(correctIdx, data);

    } else if (currentMode === 'blanks') {
        const parts = (data.sentence || '').split('___');
        const opts = [data.opt0, data.opt1, data.opt2, data.opt3];
        const correctIdx = parseInt(data.correct) >= 0 ? parseInt(data.correct) : 0;

        area.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; gap:20px; width:100%;">
                <div class="sentence-display">
                    ${parts[0] || ''}<span class="blank-placeholder" id="placeholder">___</span>${parts[1] || ''}
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; width:100%; max-width:280px;">
                    ${opts.map((opt, i) =>
            `<button class="word-chip" onclick="checkBlankChoice(${i}, ${correctIdx}, this)">${opt || ''}</button>`
        ).join('')}
                </div>
            </div>
        `;

    } else if (currentMode === 'const') {
        const chipsRaw = (data.chips || '').split(',').map(w => w.trim()).filter(Boolean);
        const chips = [...chipsRaw].sort(() => Math.random() - 0.5);
        const correct = (data.correct || '').trim();

        area.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; gap:15px; width:100%;">
                <div class="translation-hint">${data.ru || ''}</div>
                <div id="built-sentence" class="sentence-display"
                     style="min-height:40px; border-bottom:2px dashed var(--accent-blue); width:100%; max-width:320px; padding-bottom:8px;">
                    ${builtArr.join(' ')}
                </div>
                <div id="chips-area" style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px;">
                    ${renderChips(chips, correct)}
                </div>
                ${builtArr.length > 0
                ? `<button class="word-chip" style="font-size:0.75rem; color:var(--text-main); opacity:0.8;" onclick="clearBuilt()">↩ Сбросить</button>`
                : ''}
            </div>
        `;
    }
}

function renderChips(chips, correct) {
    const usedCount = {};
    builtArr.forEach(w => { usedCount[w] = (usedCount[w] || 0) + 1; });

    return chips.map((word, idx) => {
        const used = usedCount[word] || 0;
        const dupIdx = chips.slice(0, idx).filter(w => w === word).length;
        const hidden = dupIdx < used;
        return `<button class="word-chip"
            style="${hidden ? 'visibility:hidden; pointer-events:none;' : ''}"
            onclick="handleConstClick(this, '${escAttr(correct)}', '${escAttr(word)}')"
        >${word}</button>`;
    }).join('');
}

function clearBuilt() {
    builtArr = [];
    renderStep();
}

function getModeName(m) {
    return m === 'dict' ? 'Словарик' : m === 'blanks' ? 'Пропуски' : 'Сборка';
}

function initDragLogic(correctIdx, currentData) {
    dragX = 0; dragY = 0;

    let dropHandled = false;

    interact('#drag-card').draggable({
        listeners: {
            start() { dropHandled = false; },
            move(e) {
                dragX += e.dx; dragY += e.dy;
                e.target.style.transform = `translate(${dragX}px, ${dragY}px) rotate(${dragX / 12}deg)`;
                e.target.style.animation = 'none';
            },
            end(e) {
                dragX = 0; dragY = 0;
                e.target.style.transition = 'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
                e.target.style.transform = 'translate(0,0) rotate(0deg)';
                setTimeout(() => {
                    if (e.target) {
                        e.target.style.transition = '';
                        e.target.style.animation = 'pulse-card 4s infinite ease-in-out';
                    }
                }, 420);
            }
        }
    });

    interact('.drop-zone').dropzone({
        overlap: 0.15,
        ondrop(e) {
            if (dropHandled) return;

            const zoneIdx = parseInt(e.target.id.split('-')[1]);
            if (zoneIdx === correctIdx) {
                dropHandled = true;
                e.target.classList.add('is-correct-bg');
                if (currentMode === 'dict' && currentData) {
                    failedWords = failedWords.filter(w => w.word !== currentData.word);
                    saveSRS();
                }
                confetti({ particleCount: 40, spread: 50, origin: { y: 0.8 }, colors: ['#667eea', '#ff85a2'] });
                setTimeout(() => { currentIndex++; renderStep(); }, 500);
            } else {
                e.target.classList.add('is-wrong-bg');
                if (currentMode === 'dict' && currentData) {
                    if (!failedWords.find(w => w.word === currentData.word)) {
                        failedWords.push(currentData);
                        saveSRS();
                    }
                }
                setTimeout(() => e.target.classList.remove('is-wrong-bg'), 800);
            }
        }
    });
}

function checkBlankChoice(idx, correct, btn) {
    if (idx === correct) {
        btn.classList.add('is-correct-bg');
        confetti({ particleCount: 30, spread: 40, origin: { y: 0.8 } });
        const ph = document.getElementById('placeholder');
        if (ph) ph.innerText = btn.innerText;
        setTimeout(() => { currentIndex++; renderStep(); }, 600);
    } else {
        btn.classList.add('is-wrong-bg');
        setTimeout(() => btn.classList.remove('is-wrong-bg'), 800);
    }
}

function handleConstClick(btn, target, word) {
    builtArr.push(word);
    const built = builtArr.join(' ');
    if (target.startsWith(built)) {
        if (built === target) {
            confetti({ particleCount: 30, spread: 40, origin: { y: 0.8 } });
            currentIndex++; builtArr = []; setTimeout(renderStep, 300);
        } else { renderStep(); }
    } else {
        btn.classList.add('is-wrong-bg');
        setTimeout(() => { builtArr = []; renderStep(); }, 500);
    }
}

function showFinish() {
    document.getElementById('finish-overlay').classList.add('active');
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
}

function nextRound() {
    roundProgress[currentMode]++;
    syncCloud();
    currentIndex = 0;
    document.getElementById('finish-overlay').classList.remove('active');
    renderStep();
}

function resetApp() {
    if (confirm("Сбросить всё и начать с 1 раунда?")) {
        localStorage.clear();
        location.reload();
    }
}

// initApp() is now called by auth state observer instead.
initTheme();
