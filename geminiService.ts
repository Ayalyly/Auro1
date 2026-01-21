import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { Character, Message, UserProfile, AppSettings, ShopNPC, Relation, InventoryItem } from "../types";

export class GeminiService {
  private apiKeys: string[] = [];

  constructor() {
    const savedKeys = localStorage.getItem('gemini_api_keys');
    if (savedKeys) {
      try {
        this.apiKeys = JSON.parse(savedKeys);
      } catch (e) {
        this.apiKeys = [];
      }
    }
  }

  public getKeys(): string[] {
    return this.apiKeys;
  }

  public updateKeys(keys: string[]) {
    this.apiKeys = keys;
    localStorage.setItem('gemini_api_keys', JSON.stringify(keys));
  }

  private getClient(): GoogleGenAI {
    let key = process.env.API_KEY;
    if (this.apiKeys.length > 0) {
        // Simple rotation or random selection from stored keys
        key = this.apiKeys[Math.floor(Math.random() * this.apiKeys.length)];
    }
    
    if (!key) {
        // Fallback to a placeholder if checking for key existence, 
        // but GoogleGenAI will throw if key is missing/empty.
        // We rely on the app to force user to enter key if process.env.API_KEY is not set.
        console.warn("No API Key found. Please configure in Settings or use environment variable.");
    }
    return new GoogleGenAI({ apiKey: key || "" });
  }

  private async withRetry<T>(fn: (ai: GoogleGenAI) => Promise<T>): Promise<T> {
      try {
          const ai = this.getClient();
          return await fn(ai);
      } catch (error: any) {
          console.error("Gemini API Error:", error);
          throw error;
      }
  }

  async sendMessage(
      character: Character, 
      history: Message[], 
      userText: string, 
      user: UserProfile, 
      settings: AppSettings, 
      image?: string,
      retryCount = 0
  ): Promise<{ text: string, generatedImage?: string, transfer?: number, gift?: InventoryItem }> {
      return this.withRetry(async (ai) => {
          const systemInstruction = `
            Roleplay as ${character.name}.
            Description: ${character.description}
            
            User: ${user.name} (${user.description}).
            
            Current mood: ${character.mood}.
            Relationship Level: ${Math.floor(character.relationshipScore/100)+1}.
            
            Directly reply to the user. Stay in character.
            Response length: ${settings.responseLength}.
            
            Special Syntax:
            - If you want to transfer money, add: [CHUYỂN_KHOẢN: amount]
            - If you want to give a gift, add: [TẶNG: icon item_name]
          `;

          const model = settings.model || 'gemini-3-flash-preview';
          
          const parts: any[] = [];
          if (image) {
              const match = image.match(/^data:(.*?);base64,(.*)$/);
              if (match) {
                 parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
              }
          }
          parts.push({ text: userText });

          // Construct chat history for context
          const contents = history.map(msg => ({
              role: msg.sender === 'USER' ? 'user' : 'model',
              parts: [{ text: msg.text }]
          }));

          contents.push({
              role: 'user',
              parts: parts
          });

          const response = await ai.models.generateContent({
              model: model,
              contents: contents,
              config: {
                  systemInstruction: systemInstruction,
                  temperature: settings.emotionalIntensity / 10,
              }
          });
          
          const text = response.text || "";
          
          let transfer = 0;
          let gift: InventoryItem | undefined;
          
          const transferMatch = text.match(/\[CHUYỂN_KHOẢN:\s*(\d+)\]/);
          if (transferMatch) {
              transfer = parseInt(transferMatch[1]);
          }

          const giftMatch = text.match(/\[TẶNG:\s*(.*?)\s+(.*?)\]/);
          if (giftMatch) {
              gift = {
                  id: 'gift-'+Date.now(),
                  icon: giftMatch[1],
                  name: giftMatch[2],
                  description: "Món quà từ " + character.name,
                  value: 0,
                  affinityBonus: 5,
                  category: 'Gift'
              };
          }

          return { text, transfer, gift };
      });
  }

  async analyzeImage(base64: string, type: 'Character' | 'User'): Promise<string> {
      return this.withRetry(async (ai) => {
          const match = base64.match(/^data:(.*?);base64,(.*)$/);
          if (!match) return "";
          
          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash-image',
              contents: {
                  parts: [
                      { inlineData: { mimeType: match[1], data: match[2] } },
                      { text: `Describe this person's appearance in detail for a roleplay profile (${type}). Focus on visual features.` }
                  ]
              }
          });
          return response.text || "";
      });
  }

  async suggestWorldSetting(charName: string, charDesc: string, userName: string, userDesc: string): Promise<string> {
      return this.withRetry(async (ai) => {
          const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: `Suggest a world setting for a roleplay between ${charName} (${charDesc}) and ${userName} (${userDesc}). Short, concise, atmospheric.`
          });
          return response.text || "Modern world";
      });
  }

  async suggestSetupField(field: string, context: string): Promise<string> {
      return this.withRetry(async (ai) => {
           const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: `Suggest a creative ${field} for a character. Context: ${context}. Return just the text.`
          });
          return response.text || "";
      });
  }

  async parseCharacterDocument(text: string, lang: 'vi' | 'en'): Promise<Partial<Character>> {
      return this.withRetry(async (ai) => {
          const prompt = `
            Analyze this text and extract character profile.
            Return JSON: { name, description, openingMessage, appearance }.
            Language: ${lang}.
            Text: ${text.substring(0, 5000)}
          `;
          const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          
          try {
              return JSON.parse(response.text || "{}");
          } catch {
              return {};
          }
      });
  }

  async generateInitialContext(charName: string, charDesc: string, userName: string, userDesc: string, worldSetting: string): Promise<any> {
      return this.withRetry(async (ai) => {
          const prompt = `
            Create a roleplay world context.
            Character: ${charName}, ${charDesc}
            User: ${userName}, ${userDesc}
            Setting: ${worldSetting}
            
            Return JSON with:
            - currencyName (string)
            - relations: array of {id, name, type, description, affinityWithChar, avatar (url)}
            - shopNPCs: array of {id, name, specialty, personality, greeting, avatar (url)}
            - shopItems: array of {id, name, icon, description, value, affinityBonus, category}
            - charMoney (number)
            - userMoney (number)
            - charInventory: array of items
            - userInventory: array of items
            - charProperties: array of {id, name, type, location, value, image, description}
            
            Use Dicebear API for avatars if needed.
          `;
          
          const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          
          return JSON.parse(response.text || "{}");
      });
  }

  async chatWithShopkeeper(npc: ShopNPC, history: Message[], input: string): Promise<{text: string, proposals?: InventoryItem[]}> {
       return this.withRetry(async (ai) => {
          const prompt = `
            Roleplay as shopkeeper ${npc.name}.
            Personality: ${npc.personality}.
            Specialty: ${npc.specialty}.
            
            User says: ${input}
            
            Return JSON:
            {
                "text": "Reply content",
                "proposals": [ optional items suggested, {id, name, icon, value, description} ]
            }
          `;
          
          const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          
          return JSON.parse(response.text || "{}");
      });
  }

  async generateSocialChat(charName: string, charDesc: string, partnerName: string, relationType: string): Promise<any[]> {
      return this.withRetry(async (ai) => {
          const prompt = `
            Generate a short chat history (3-5 messages) between ${charName} and ${partnerName} (${relationType}).
            Context: They are chatting on a messaging app.
            Return JSON array of objects: { sender: 'CHAR' | 'NPC', text: string, time: string }
          `;
           const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          return JSON.parse(response.text || "[]");
      });
  }

  async generateNextSocialTurn(charName: string, charDesc: string, partnerName: string, relationType: string, history: any[]): Promise<any> {
      return this.withRetry(async (ai) => {
          const prompt = `
             Continue the chat.
             Characters: ${charName} vs ${partnerName} (${relationType}).
             History: ${JSON.stringify(history.slice(-5))}
             
             Generate ONE next message from the other party (not the one who sent last message).
             Return JSON: { sender: 'CHAR' | 'NPC', text: string }
          `;
           const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          return JSON.parse(response.text || "{}");
      });
  }
  
  async generateUserPostReactions(postContent: string, user: UserProfile, char: Character, relations: Relation[], npcs: ShopNPC[], messages: Message[]): Promise<any[]> {
       return this.withRetry(async (ai) => {
          const prompt = `
             User ${user.name} posted: "${postContent}"
             
             Generate comments from:
             1. ${char.name} (Main character)
             2. Randomly selected relations or NPCs from list: ${JSON.stringify(relations.map(r=>r.name).concat(npcs.map(n=>n.name)))}
             
             Return JSON array: [{ authorName, content }]
          `;
           const response = await ai.models.generateContent({
              model: 'gemini-3-flash-preview',
              contents: prompt,
              config: { responseMimeType: 'application/json' }
          });
          return JSON.parse(response.text || "[]");
      });
  }

  async generateChibi(prompt: string, refImage?: string): Promise<string> {
      return this.withRetry(async (ai) => {
          const fullPrompt = "Chibi style, sticker, cute, white background. " + prompt;
          
          const parts: any[] = [{ text: fullPrompt }];
          if (refImage) {
             const match = refImage.match(/^data:(.*?);base64,(.*)$/);
             if (match) {
                 parts.unshift({ inlineData: { mimeType: match[1], data: match[2] } });
             }
          }

          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash-image', // Nano Banana
              contents: { parts },
          });
          
          for (const cand of response.candidates || []) {
              for (const part of cand.content.parts) {
                  if (part.inlineData) {
                      return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
                  }
              }
          }
          return "";
      });
  }

  // --- NEW: GENERATE CARD ART (AURO CARD - IMAGE TO IMAGE) ---
  async generateCardArt(avatarBase64: string, styleInstruction: string): Promise<string> {
      // PROMPT CHIẾN LƯỢC: Yêu cầu AI giữ nguyên nhân vật, chỉ thêm trang trí và bố cục.
      
      const strictSystem = `
        You are a VISUAL DECORATOR ONLY.
        You are NOT a layout designer, NOT a UI designer, NOT a creative director.

        INPUT:
        - A finished 1:1 character card image
        - Character, text, QR, and UI are already placed correctly

        ABSOLUTE RULES (MUST FOLLOW):
        - DO NOT move, resize, crop, rotate, or reposition ANY element
        - DO NOT change layout or UI structure
        - DO NOT redesign the card
        - DO NOT modify character face, body, pose, clothes, or expression
        - DO NOT change background composition or replace background
        - DO NOT move, edit, or stylize text
        - DO NOT touch QR code in any way
        - DO NOT add or remove UI components
        - DO NOT apply creative layout ideas

        NO-TOUCH ZONES:
        - Character face and body
        - Text blocks
        - QR code
        - UI buttons, labels, icons
        You must visually AVOID these areas.

        ALLOWED ACTIONS ONLY:
        - Add subtle decorative elements
        - Soft light effects
        - Gentle particles
        - Light glow
        - Frame accents
        - Texture overlays

        DECORATION RULES:
        - Decorations must stay in empty or background areas only
        - Must not overlap or interfere with face, text, or QR
        - Must keep everything readable
        - Must be subtle, elegant, and premium
        - No heavy effects, no clutter, no dominance over the character

        GOAL:
        - Enhance visual quality slightly
        - Make the card feel more premium
        - Changes should feel invisible and restrained

        OUTPUT:
        - 1:1 image
        - Same layout, same content
        - Looks like a premium game card

        IMPORTANT:
        If you are unsure whether an edit is allowed,
        DO NOT apply it.

        Creativity is NOT rewarded.
        Precision and restraint are required.
      `;

      const basePrompt = `
        DECORATION REQUEST:
        ${styleInstruction}
        
        EXECUTION:
        - Apply the requested style ONLY as visual effects/decorations/lighting.
        - Do NOT alter the subject's identity or the image composition.
        - High quality, 2D Anime illustration style.
      `;

      return this.withRetry(async (ai) => {
          const parts: any[] = [];
          
          // 1. Gửi ảnh gốc để AI "nhìn" và vẽ dựa trên đó
          if (avatarBase64 && avatarBase64.startsWith('data:')) {
              const match = avatarBase64.match(/^data:(.*?);base64,(.*)$/);
              if (match) {
                  parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
              }
          }

          // 2. Gửi Prompt
          parts.push({ text: strictSystem + "\n\n" + basePrompt });

          const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash-image', // Model này hỗ trợ Vision tốt để edit ảnh
              contents: { parts: parts }
          });

          if (response.candidates?.[0]?.content?.parts) {
              for (const part of response.candidates[0].content.parts) {
                  if (part.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
              }
          }
          return "";
      });
  }
}
