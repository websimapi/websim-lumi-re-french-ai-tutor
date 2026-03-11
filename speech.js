// Handles Browser native STT (webkitSpeechRecognition) and TTS (SpeechSynthesis)

export class SpeechService {
    constructor() {
        this.synth = window.speechSynthesis;
        this.voices = [];
        this.frenchVoice = null;
        this.englishVoice = null;
        
        // STT setup
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = true;
            // Listen to both but bias towards user's native (assume English for app base)
            this.recognition.lang = 'en-US'; 
        } else {
            console.warn("Speech Recognition API not supported in this browser.");
            this.recognition = null;
        }

        this.populateVoices();
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = () => this.populateVoices();
        }
    }

    populateVoices() {
        this.voices = this.synth.getVoices();
        // Try to find a good French female voice, fallback to any French
        this.frenchVoice = this.voices.find(v => v.lang.startsWith('fr') && v.name.toLowerCase().includes('female')) 
                        || this.voices.find(v => v.lang.startsWith('fr'));
        
        this.englishVoice = this.voices.find(v => v.lang.startsWith('en') && v.name.toLowerCase().includes('female'))
                         || this.voices.find(v => v.lang.startsWith('en'));
    }

    async speak(text, isFrench = false) {
        return new Promise((resolve, reject) => {
            if (this.synth.speaking) {
                this.synth.cancel();
            }

            if (text === '') {
                resolve();
                return;
            }

            const utterThis = new SpeechSynthesisUtterance(text);
            
            utterThis.onend = () => {
                window.dispatchEvent(new Event('agentStoppedSpeaking'));
                resolve();
            };
            
            utterThis.onerror = (event) => {
                console.error('SpeechSynthesisUtterance.onerror', event);
                window.dispatchEvent(new Event('agentStoppedSpeaking'));
                resolve(); // Resolve anyway to continue flow
            };

            const voiceToUse = isFrench ? this.frenchVoice : this.englishVoice;
            if (voiceToUse) {
                utterThis.voice = voiceToUse;
            }
            
            utterThis.rate = isFrench ? 0.85 : 1.0; // Speak French slightly slower for learning
            utterThis.pitch = 1.1;

            window.dispatchEvent(new Event('agentStartedSpeaking'));
            this.synth.speak(utterThis);
        });
    }

    listen(onResult, onEnd, onError) {
        if (!this.recognition) {
            onError("Speech recognition not supported.");
            return;
        }

        let finalTranscript = '';

        this.recognition.onresult = (event) => {
            let interimTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interimTranscript += event.results[i][0].transcript;
                }
            }
            onResult(finalTranscript, interimTranscript);
        };

        this.recognition.onerror = (event) => {
            onError(event.error);
        };

        this.recognition.onend = () => {
            onEnd(finalTranscript);
        };

        try {
            this.recognition.start();
        } catch(e) {
            console.error(e);
            onError("Mic error");
        }
    }

    stopListening() {
        if (this.recognition) {
            this.recognition.stop();
        }
    }
}

export const speech = new SpeechService();