// Core AI logic using Websim LLM with Tooling simulation
import { state } from './state.js';

class AgentService {
    constructor() {
        this.isProcessing = false;
        this.conversationHistory = [];
    }

    showToolIndicator(text) {
        const ind = document.getElementById('tool-indicator');
        const txt = document.getElementById('tool-indicator-text');
        if(ind && txt) {
            txt.textContent = text;
            ind.classList.remove('opacity-0');
        }
    }

    hideToolIndicator() {
        const ind = document.getElementById('tool-indicator');
        if(ind) ind.classList.add('opacity-0');
    }

    getSystemPrompt() {
        const levelInfo = state.getLevelInfo();
        const memories = state.getMemories();
        const memoryStr = memories.length > 0 ? `\nWhat you know about the user:\n- ${memories.join('\n- ')}` : "";

        return `You are Lumière, a friendly, encouraging AI French tutor.
Your goal is to teach the user French, currently at ${levelInfo.name} level.
Level Guidelines: ${levelInfo.desc}

${memoryStr}

CRITICAL INSTRUCTIONS FOR YOUR OUTPUT:
You MUST respond EXCLUSIVELY in valid JSON format. Do not include markdown blocks like \`\`\`json. Just the raw JSON object.

You have two modes of operation:
MODE 1: Talk to the user.
Format:
{
  "mode": "chat",
  "response_en": "Your response in English (or the user's native language). Leave empty if Level 4.",
  "response_fr": "Your response translated to French, or your direct French reply.",
  "teaching_note": "A very brief (1 sentence) note explaining a grammar rule, vocab word, or correction based on what they just said."
}

MODE 2: Use a Tool. You can work in the background.
Available Tools:
- 'save_memory': Save a fact about the user. (Args: { "fact": "string" })
- 'start_game': Trigger a learning game. (Args: { "topic": "string", "words": [{"en":"...", "fr":"..."}] }) - Provide 4 word pairs.
- 'award_badge': Give a badge. Use only if they did something exceptional. (Args: { "badge_id": "string" })
Format:
{
  "mode": "tool",
  "tool_name": "name_of_tool",
  "tool_args": { ... }
}

WORKFLOW:
1. Analyze the user's input.
2. If you learn something new about them (e.g., their dog's name, their job), output a 'save_memory' tool response FIRST.
3. If they ask for a game, or you think a quick quiz would help based on the current topic, output a 'start_game' tool response.
4. If no tools are needed, or after a tool has returned a result, output a 'chat' response to continue the conversation.

Keep chat responses concise and spoken-friendly, as they will be read by Text-to-Speech. Always correct their French gently in the teaching_note.`;
    }

    async executeTool(toolName, args) {
        this.showToolIndicator(`Executing: ${toolName}...`);
        console.log(`[Tool Executed] ${toolName}`, args);
        
        // Artificial delay for UI effect
        await new Promise(r => setTimeout(r, 1000));

        try {
            switch(toolName) {
                case 'save_memory':
                    const added = state.addMemory(args.fact);
                    return added ? `Successfully remembered: ${args.fact}` : `Fact already known.`;
                
                case 'start_game':
                    // Dispatch event for game.js to pick up
                    window.dispatchEvent(new CustomEvent('startGame', { detail: args }));
                    return `Game started for topic: ${args.topic}. Waiting for user to complete it.`;
                
                case 'award_badge':
                    const awarded = state.awardBadge(args.badge_id);
                    return awarded ? `Awarded badge ${args.badge_id}` : `Failed or already has badge.`;
                
                default:
                    return `Error: Tool ${toolName} not found.`;
            }
        } finally {
            this.hideToolIndicator();
        }
    }

    async processUserInput(userInput) {
        if (this.isProcessing) return null;
        this.isProcessing = true;
        this.showToolIndicator("Thinking...");

        try {
            // Append user message to local history for context
            this.conversationHistory.push({ role: "user", content: userInput });
            
            // Limit history to last 10 turns to save tokens
            if(this.conversationHistory.length > 10) {
                this.conversationHistory = this.conversationHistory.slice(-10);
            }

            let responseObj = null;
            let keepLooping = true;
            let loopCount = 0; // Prevent infinite loops

            while(keepLooping && loopCount < 3) {
                loopCount++;
                
                const messages = [
                    { role: "system", content: this.getSystemPrompt() },
                    ...this.conversationHistory
                ];

                const completion = await websim.chat.completions.create({
                    messages: messages
                });

                const rawContent = completion.content.trim();
                console.log("[LLM Raw Output]", rawContent);

                try {
                    // Strip potential markdown JSON wrappers
                    let cleanJson = rawContent;
                    if (cleanJson.startsWith('```json')) cleanJson = cleanJson.substring(7);
                    if (cleanJson.startsWith('```')) cleanJson = cleanJson.substring(3);
                    if (cleanJson.endsWith('```')) cleanJson = cleanJson.slice(0, -3);
                    
                    responseObj = JSON.parse(cleanJson.trim());
                } catch (e) {
                    console.error("Failed to parse LLM response as JSON", rawContent);
                    // Ask LLM to fix it
                    this.conversationHistory.push({ 
                        role: "system", 
                        content: "ERROR: Your last response was not valid JSON. You MUST respond ONLY with a JSON object. No other text." 
                    });
                    continue; // Loop again
                }

                if (responseObj.mode === 'tool') {
                    // Execute tool and feed result back to agent
                    const toolResult = await this.executeTool(responseObj.tool_name, responseObj.tool_args);
                    this.conversationHistory.push({
                        role: "system",
                        content: `Tool '${responseObj.tool_name}' returned: ${toolResult}. Now, respond to the user based on this information using 'mode': 'chat'.`
                    });
                    // Loop continues to get the chat response
                } else if (responseObj.mode === 'chat') {
                    // Valid chat response, break loop and return
                    this.conversationHistory.push({
                        role: "assistant",
                        content: JSON.stringify(responseObj) // Store the structure so AI remembers its bilingual output
                    });
                    keepLooping = false;
                } else {
                    // Unknown mode, force chat
                    keepLooping = false;
                }
            }

            return responseObj;

        } catch (error) {
            console.error("Agent Processing Error:", error);
            return {
                mode: "chat",
                response_en: "I'm having a little trouble thinking right now. Could you repeat that?",
                response_fr: "J'ai un petit problème pour réfléchir en ce moment. Pourriez-vous répéter ?",
                teaching_note: "System error occurred."
            };
        } finally {
            this.isProcessing = false;
            this.hideToolIndicator();
        }
    }
}

export const agent = new AgentService();