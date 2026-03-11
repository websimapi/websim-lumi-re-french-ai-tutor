// Handles interactive mini-games
import { state } from './state.js';
import confetti from 'canvas-confetti';

class GameManager {
    constructor() {
        this.overlay = document.getElementById('game-overlay');
        this.content = document.getElementById('game-content');
        this.closeBtn = document.getElementById('btn-close-game');
        
        this.closeBtn.addEventListener('click', () => this.closeGame());
        
        window.addEventListener('startGame', (e) => this.initVocabMatch(e.detail));
    }

    openGame() {
        this.overlay.classList.remove('translate-y-full');
    }

    closeGame() {
        this.overlay.classList.add('translate-y-full');
        setTimeout(() => {
            this.content.innerHTML = '';
        }, 500);
        
        // Tell AI game was closed/finished
        window.dispatchEvent(new CustomEvent('agentSystemMessage', { 
            detail: "User finished or closed the mini-game." 
        }));
    }

    initVocabMatch(data) {
        // data.words = [{en: 'apple', fr: 'pomme'}, ...]
        this.openGame();
        
        let pairs = data.words || [];
        if(pairs.length === 0) {
            pairs = [
                {en: 'Hello', fr: 'Bonjour'},
                {en: 'Goodbye', fr: 'Au revoir'},
                {en: 'Please', fr: 'S\'il vous plaît'},
                {en: 'Thank you', fr: 'Merci'}
            ];
        }

        // Create cards
        let englishCards = pairs.map((p, i) => ({ text: p.en, id: i, lang: 'en' }));
        let frenchCards = pairs.map((p, i) => ({ text: p.fr, id: i, lang: 'fr' }));
        
        // Shuffle
        const shuffle = (array) => array.sort(() => Math.random() - 0.5);
        englishCards = shuffle(englishCards);
        frenchCards = shuffle(frenchCards);

        let selectedEn = null;
        let selectedFr = null;
        let matchesFound = 0;
        let mistakes = 0;

        const render = () => {
            this.content.innerHTML = `
                <div class="text-center mb-6 w-full max-w-md">
                    <h3 class="text-2xl font-bold text-indigo-900 mb-2">${data.topic || 'Vocabulary Match'}</h3>
                    <p class="text-slate-500">Match the English words to their French translations.</p>
                </div>
                
                <div class="flex gap-8 w-full max-w-2xl justify-center">
                    <!-- English Column -->
                    <div class="flex flex-col gap-3 flex-1" id="col-en"></div>
                    <!-- French Column -->
                    <div class="flex flex-col gap-3 flex-1" id="col-fr"></div>
                </div>
            `;

            const colEn = document.getElementById('col-en');
            const colFr = document.getElementById('col-fr');

            const createCard = (cardData, isSelected, onClick) => {
                const btn = document.createElement('button');
                btn.className = `game-card p-4 rounded-xl border-2 text-center font-medium shadow-sm w-full
                    ${isSelected ? 'selected' : 'border-slate-200 bg-white hover:border-indigo-300'}
                    ${cardData.matched ? 'opacity-0 pointer-events-none' : ''}`;
                btn.textContent = cardData.text;
                btn.onclick = onClick;
                return btn;
            };

            englishCards.forEach(c => {
                colEn.appendChild(createCard(c, selectedEn && selectedEn.id === c.id, () => {
                    if(c.matched) return;
                    selectedEn = c;
                    checkMatch();
                }));
            });

            frenchCards.forEach(c => {
                colFr.appendChild(createCard(c, selectedFr && selectedFr.id === c.id, () => {
                    if(c.matched) return;
                    selectedFr = c;
                    checkMatch();
                }));
            });
        };

        const checkMatch = () => {
            if (selectedEn && selectedFr) {
                // Find the DOM elements to apply animation classes
                const enBtns = document.getElementById('col-en').children;
                const frBtns = document.getElementById('col-fr').children;
                
                const enIdx = englishCards.findIndex(c => c.id === selectedEn.id);
                const frIdx = frenchCards.findIndex(c => c.id === selectedFr.id);

                if (selectedEn.id === selectedFr.id) {
                    // Match
                    enBtns[enIdx].classList.add('correct');
                    frBtns[frIdx].classList.add('correct');
                    
                    setTimeout(() => {
                        englishCards[enIdx].matched = true;
                        frenchCards[frIdx].matched = true;
                        matchesFound++;
                        selectedEn = null;
                        selectedFr = null;
                        
                        if (matchesFound === pairs.length) {
                            endGame();
                        } else {
                            render();
                        }
                    }, 600);
                } else {
                    // No Match
                    mistakes++;
                    enBtns[enIdx].classList.add('incorrect');
                    frBtns[frIdx].classList.add('incorrect');
                    
                    setTimeout(() => {
                        selectedEn = null;
                        selectedFr = null;
                        render();
                    }, 500);
                }
            } else {
                render();
            }
        };

        const endGame = () => {
            confetti({
                particleCount: 100,
                spread: 70,
                origin: { y: 0.6 }
            });
            
            let xpEarned = 20 - (mistakes * 2);
            if (xpEarned < 5) xpEarned = 5;
            
            state.addXP(xpEarned);
            if (mistakes === 0) {
                state.awardBadge('perfect_match');
            }

            this.content.innerHTML = `
                <div class="text-center flex flex-col items-center">
                    <div class="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center text-green-500 mb-4 shadow-inner">
                        <i data-lucide="check" class="w-10 h-10"></i>
                    </div>
                    <h3 class="text-3xl font-bold text-slate-800 mb-2">Magnifique !</h3>
                    <p class="text-slate-600 mb-6">You earned +${xpEarned} XP</p>
                    <button id="btn-done-game" class="bg-indigo-600 text-white px-8 py-3 rounded-full font-bold shadow-md hover:bg-indigo-700 transition-colors">
                        Continue Learning
                    </button>
                </div>
            `;
            lucide.createIcons();
            
            document.getElementById('btn-done-game').addEventListener('click', () => {
                this.closeGame();
            });
        };

        render();
    }
}

export const game = new GameManager();