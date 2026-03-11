// Manages User State, Memory, Levels, and Badges using LocalStorage

const STATE_KEY = 'lumiere_state';

const DEFAULT_STATE = {
    level: 1,
    xp: 0,
    memories: [],
    unlockedBadges: [],
    history: []
};

const LEVELS = {
    1: { name: "Débutant (Beginner)", desc: "Focuses on basic greetings, introductions, and core vocabulary.", threshold: 0 },
    2: { name: "Intermédiaire (Intermediate)", desc: "Focuses on forming sentences, present tense, and daily routines.", threshold: 100 },
    3: { name: "Avancé (Advanced)", desc: "Focuses on past/future tenses, expressing opinions, and natural conversation.", threshold: 300 },
    4: { name: "Courant (Fluent)", desc: "Focuses on idioms, complex grammar, and cultural nuances. 100% French.", threshold: 600 }
};

const BADGES = {
    'level1': { id: 'level1', name: 'Le Début', icon: 'badge_level1.png', desc: 'Started learning French!' },
    'level2': { id: 'level2', name: 'En Marche', icon: 'badge_level2.png', desc: 'Reached Intermediate level.' },
    'level3': { id: 'level3', name: 'Bavard', icon: 'badge_level3.png', desc: 'Reached Advanced level.' },
    'level4': { id: 'level4', name: 'Maître', icon: 'badge_level4.png', desc: 'Reached Fluent level.' },
    'perfect_match': { id: 'perfect_match', name: 'Sans Faute', icon: 'badge_perfect.png', desc: 'Got a perfect score in a mini-game.' },
    'first_memory': { id: 'first_memory', name: 'Inoubliable', icon: 'badge_perfect.png', desc: 'Agent remembered something about you.' }
};

class StateManager {
    constructor() {
        this.load();
        if(!this.hasBadge('level1')) this.awardBadge('level1');
    }

    load() {
        const stored = localStorage.getItem(STATE_KEY);
        if (stored) {
            this.state = { ...DEFAULT_STATE, ...JSON.parse(stored) };
        } else {
            this.state = { ...DEFAULT_STATE };
            this.save();
        }
    }

    save() {
        localStorage.setItem(STATE_KEY, JSON.stringify(this.state));
        this.notifyUpdate();
    }

    notifyUpdate() {
        window.dispatchEvent(new CustomEvent('stateUpdated', { detail: this.state }));
    }

    // Memory
    addMemory(fact) {
        if (!this.state.memories.includes(fact)) {
            this.state.memories.push(fact);
            this.save();
            if(!this.hasBadge('first_memory')) this.awardBadge('first_memory');
            return true;
        }
        return false;
    }

    getMemories() {
        return this.state.memories;
    }

    // Progression
    addXP(amount) {
        this.state.xp += amount;
        this.checkLevelUp();
        this.save();
    }

    checkLevelUp() {
        const currentLevel = this.state.level;
        let newLevel = currentLevel;

        for (const [lvl, data] of Object.entries(LEVELS)) {
            if (this.state.xp >= data.threshold) {
                newLevel = parseInt(lvl);
            }
        }

        if (newLevel > currentLevel && newLevel <= 4) {
            this.state.level = newLevel;
            this.awardBadge(`level${newLevel}`);
            window.dispatchEvent(new CustomEvent('levelUp', { detail: newLevel }));
        }
    }

    getLevelInfo() {
        return {
            level: this.state.level,
            ...LEVELS[this.state.level]
        };
    }

    // Badges
    hasBadge(badgeId) {
        return this.state.unlockedBadges.includes(badgeId);
    }

    awardBadge(badgeId) {
        if (!this.hasBadge(badgeId) && BADGES[badgeId]) {
            this.state.unlockedBadges.push(badgeId);
            this.save();
            window.dispatchEvent(new CustomEvent('badgeAwarded', { detail: BADGES[badgeId] }));
            return true;
        }
        return false;
    }

    getAllBadges() {
        return Object.values(BADGES).map(b => ({
            ...b,
            unlocked: this.hasBadge(b.id)
        }));
    }

    // History
    addHistoryMessage(role, content) {
        this.state.history.push({ role, content });
        // Keep last 20 messages to avoid huge localstorage
        if(this.state.history.length > 20) this.state.history.shift();
        this.save();
    }
    
    getHistory() {
        return this.state.history;
    }
    
    clearHistory() {
        this.state.history = [];
        this.save();
    }
}

export const state = new StateManager();