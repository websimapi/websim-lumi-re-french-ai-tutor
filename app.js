// Main application controller handling UI and events
import { state } from './state.js';
import { speech } from './speech.js';
import { agent } from './agent.js';

// Initialize Icons
lucide.createIcons();

// DOM Elements
const chatHistory = document.getElementById('chat-history');
const btnMic = document.getElementById('btn-mic');
const btnToggleInput = document.getElementById('btn-toggle-input');
const inputModeVoice = document.getElementById('input-mode-voice');
const inputModeText = document.getElementById('input-mode-text');
const textInput = document.getElementById('text-input');
const btnSendText = document.getElementById('btn-send-text');
const speechFeedback = document.getElementById('speech-feedback');
const avatar = document.querySelector('.avatar-pulse');

const profilePanel = document.getElementById('profile-panel');
const btnProfile = document.getElementById('btn-profile');
const btnCloseProfile = document.getElementById('btn-close-profile');

// App State
let isTextInputMode = false;
let isHoldingMic = false;

// --- Initialization ---
function init() {
    updateUIFromState(state.state);
    
    // Welcome message if history is empty
    if(state.getHistory().length === 0) {
        addMessageToUI('agent', "Bonjour ! I am Lumière, your AI French tutor. Hold the microphone to speak, or tap the keyboard icon to type. Comment allez-vous ?");
        // Optional: Speak welcome
        // speech.speak("Bonjour! I am Lumière.", false); 
    } else {
        // Load history visually
        const history = state.getHistory();
        if(history.length > 0) {
            document.getElementById('empty-state').style.display = 'none';
        }
        history.forEach(msg => {
            if(msg.role === 'user') addMessageToUI('user', msg.content, false);
            if(msg.role === 'assistant') {
                try {
                    const parsed = JSON.parse(msg.content);
                    if(parsed.response_fr) {
                        addMessageToUI('agent', parsed.response_fr, false, parsed.response_en, parsed.teaching_note);
                    }
                } catch(e) {
                    addMessageToUI('agent', "...", false);
                }
            }
        });
        scrollToBottom();
    }
}

// --- UI Updaters ---
function updateUIFromState(s) {
    // Top Bar
    document.getElementById('ui-level').textContent = s.level;
    
    // Profile Panel
    const levelInfo = state.getLevelInfo();
    document.getElementById('profile-level-num').textContent = s.level;
    document.getElementById('profile-level-name').textContent = levelInfo.name;
    document.getElementById('profile-level-desc').textContent = levelInfo.desc;

    // Badges
    const badgesContainer = document.getElementById('badges-container');
    badgesContainer.innerHTML = '';
    state.getAllBadges().forEach(b => {
        const div = document.createElement('div');
        div.className = `flex flex-col items-center p-2 rounded-lg bg-white border border-slate-100 ${b.unlocked ? 'badge-unlocked' : 'badge-locked'}`;
        div.innerHTML = `
            <img src="${b.icon}" class="w-12 h-12 mb-2" alt="${b.name}">
            <span class="text-[10px] font-bold text-center text-slate-700 leading-tight">${b.name}</span>
        `;
        if(b.unlocked) {
            div.title = b.desc; // simple tooltip
        }
        badgesContainer.appendChild(div);
    });

    // Memory
    const memoryList = document.getElementById('memory-list');
    memoryList.innerHTML = '';
    const memories = state.getMemories();
    if(memories.length === 0) {
        memoryList.innerHTML = '<li class="text-slate-400 italic">I don\'t know much about you yet!</li>';
    } else {
        memories.forEach(m => {
            memoryList.innerHTML += `<li class="flex items-start gap-2"><i data-lucide="brain" class="w-4 h-4 text-indigo-400 shrink-0 mt-0.5"></i> <span>${m}</span></li>`;
        });
        lucide.createIcons();
    }
}

function scrollToBottom() {
    chatHistory.scrollTo({
        top: chatHistory.scrollHeight,
        behavior: 'smooth'
    });
}

function addMessageToUI(sender, text, animate = true, subtitle = null, note = null) {
    document.getElementById('empty-state').style.display = 'none';
    
    const wrapper = document.createElement('div');
    wrapper.className = `flex w-full ${sender === 'user' ? 'justify-end' : 'justify-start'} ${animate ? 'message-enter' : ''}`;
    
    const bubble = document.createElement('div');
    bubble.className = `max-w-[85%] rounded-2xl p-4 shadow-sm ${
        sender === 'user' 
        ? 'bg-indigo-600 text-white rounded-tr-sm' 
        : 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm'
    }`;

    // Main text
    const textEl = document.createElement('p');
    textEl.className = sender === 'user' ? 'text-base' : 'text-lg font-medium';
    textEl.textContent = text;
    bubble.appendChild(textEl);

    // Subtitle (English translation)
    if (subtitle && subtitle.trim() !== '') {
        const subEl = document.createElement('p');
        subEl.className = `text-sm mt-1 pt-1 border-t ${sender === 'user' ? 'border-indigo-500 text-indigo-100' : 'border-slate-100 text-slate-500'}`;
        subEl.textContent = subtitle;
        bubble.appendChild(subEl);
    }

    // Teaching Note
    if (note && note.trim() !== '') {
        const noteEl = document.createElement('div');
        noteEl.className = "mt-2 bg-amber-50 text-amber-800 p-2 rounded-lg text-xs flex items-start gap-2 border border-amber-200";
        noteEl.innerHTML = `<i data-lucide="lightbulb" class="w-4 h-4 shrink-0"></i> <span>${note}</span>`;
        bubble.appendChild(noteEl);
    }

    wrapper.appendChild(bubble);
    chatHistory.appendChild(wrapper);
    
    if(note) lucide.createIcons();
    scrollToBottom();
}

// --- Interaction Logic ---

async function handleUserInput(text) {
    if(!text || text.trim() === '') return;
    
    addMessageToUI('user', text);
    state.addHistoryMessage('user', text);
    
    // Show typing indicator
    document.getElementById('status-indicator').textContent = 'Typing...';

    const response = await agent.processUserInput(text);
    
    document.getElementById('status-indicator').innerHTML = `Online - Level <span id="ui-level">${state.state.level}</span>`;
    
    if (response && response.mode === 'chat') {
        const frText = response.response_fr || '';
        const enText = response.response_en || '';
        const note = response.teaching_note || '';

        addMessageToUI('agent', frText, true, enText, note);
        
        // Save to state history to persist across reloads
        state.addHistoryMessage('assistant', JSON.stringify(response));

        // Speak the French part, fallback to English if missing
        if(frText) {
            await speech.speak(frText, true);
        } else if (enText) {
            await speech.speak(enText, false);
        }
    }
}

// --- Event Listeners ---

// Toggle Input Modes
btnToggleInput.addEventListener('click', () => {
    isTextInputMode = !isTextInputMode;
    if (isTextInputMode) {
        inputModeVoice.classList.add('hidden');
        inputModeText.classList.remove('hidden');
        btnSendText.classList.remove('hidden');
        btnToggleInput.innerHTML = '<i data-lucide="mic" class="w-5 h-5"></i>';
        textInput.focus();
    } else {
        inputModeVoice.classList.remove('hidden');
        inputModeText.classList.add('hidden');
        btnSendText.classList.add('hidden');
        btnToggleInput.innerHTML = '<i data-lucide="keyboard" class="w-5 h-5"></i>';
    }
    lucide.createIcons();
});

// Text Sending
const sendText = () => {
    const text = textInput.value;
    textInput.value = '';
    handleUserInput(text);
};

btnSendText.addEventListener('click', sendText);
textInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendText();
});

// Voice Sending (Hold to speak)
const startListening = () => {
    if (isHoldingMic || isTextInputMode) return;
    isHoldingMic = true;
    btnMic.classList.add('mic-active');
    btnMic.querySelector('span').textContent = 'Listening...';
    speechFeedback.classList.remove('hidden');
    speechFeedback.textContent = 'Listening...';

    // Stop agent if it's currently speaking
    speech.synth.cancel();

    speech.listen(
        (final, interim) => {
            // Can update UI with interim results here if desired
            if(interim) speechFeedback.textContent = `"${interim}"`;
        },
        (finalResult) => {
            resetMicUI();
            if (finalResult && finalResult.trim() !== '') {
                handleUserInput(finalResult);
            } else {
                speechFeedback.textContent = "Didn't catch that.";
                setTimeout(() => speechFeedback.classList.add('hidden'), 2000);
            }
        },
        (error) => {
            resetMicUI();
            console.error("Mic error:", error);
            speechFeedback.textContent = `Mic error: ${error}`;
            setTimeout(() => speechFeedback.classList.add('hidden'), 2000);
        }
    );
};

const stopListening = () => {
    if (!isHoldingMic) return;
    speech.stopListening();
    resetMicUI();
};

const resetMicUI = () => {
    isHoldingMic = false;
    btnMic.classList.remove('mic-active');
    btnMic.querySelector('span').textContent = 'Hold to Speak';
    speechFeedback.classList.add('hidden');
};

// Touch/Mouse events for Mic button
btnMic.addEventListener('mousedown', startListening);
btnMic.addEventListener('touchstart', (e) => { e.preventDefault(); startListening(); });

window.addEventListener('mouseup', stopListening);
window.addEventListener('touchend', stopListening);


// Avatar Animation based on speaking state
window.addEventListener('agentStartedSpeaking', () => {
    avatar.classList.add('speaking');
});
window.addEventListener('agentStoppedSpeaking', () => {
    avatar.classList.remove('speaking');
});

// State Updates
window.addEventListener('stateUpdated', (e) => {
    updateUIFromState(e.detail);
});

window.addEventListener('badgeAwarded', (e) => {
    // Small toast or visual feedback could go here
    console.log("Badge awarded!", e.detail.name);
});

window.addEventListener('levelUp', (e) => {
    addMessageToUI('agent', `Félicitations ! You have reached Level ${e.detail}!`, true, "Congratulations! You leveled up.", "Your hard work is paying off. Expect slightly more challenging conversations.");
    import('canvas-confetti').then(module => {
        module.default({ particleCount: 150, spread: 100 });
    });
});

// Internal System Messages from Game back to Agent
window.addEventListener('agentSystemMessage', async (e) => {
    agent.conversationHistory.push({role: 'system', content: e.detail});
    // Trigger agent to say something about it
    const response = await agent.processUserInput("I finished the game.");
    if(response && response.mode === 'chat') {
        addMessageToUI('agent', response.response_fr, true, response.response_en);
        speech.speak(response.response_fr, true);
    }
});

// Profile Sidebar Toggle
btnProfile.addEventListener('click', () => {
    profilePanel.classList.remove('translate-x-full');
});
btnCloseProfile.addEventListener('click', () => {
    profilePanel.classList.add('translate-x-full');
});

// Run Init
document.addEventListener('DOMContentLoaded', init);