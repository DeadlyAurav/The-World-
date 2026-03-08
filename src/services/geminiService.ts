import { GoogleGenAI, Part, ThinkingLevel, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface ChatSettings {
  deepThinking: boolean;
  webSearch: boolean;
  creative: boolean;
  guide: boolean;
  behaviour: 'Normal' | 'Friend' | 'Professional' | 'Ruddy' | 'Teacher';
  customInstructions?: string;
  temperature?: number;
}

const BEHAVIOUR_PROMPTS = {
  Normal: "Your tone is calm, professional, and insightful, similar to Claude. You provide clear, concise, and accurate information.",
  Friend: "Your tone is warm, friendly, and supportive. Use casual language and be empathetic, like a close friend.",
  Professional: "Your tone is strictly professional, formal, and efficient. Focus on precision and business-appropriate language.",
  Ruddy: "Your tone is slightly grumpy, blunt, and sarcastic, but still helpful. You're a bit of a curmudgeon.",
  Teacher: "Your tone is patient, encouraging, and educational. Explain concepts clearly and use analogies to help the user learn."
};

export async function* chatWithAndreadStream(
  message: string | Part[], 
  history: { role: "user" | "model"; parts: Part[] }[],
  settings: ChatSettings
) {
  const systemInstruction = `You are Andread AI. ${BEHAVIOUR_PROMPTS[settings.behaviour]} 
${settings.customInstructions ? `\n\nAdditional Instructions from User:\n${settings.customInstructions}` : ""}
${settings.deepThinking ? "\nThink deeply and analytically about every request. You MUST provide your internal reasoning process." : ""}
${settings.guide ? "\nAct as a guide, providing step-by-step instructions and helping the user navigate through their query." : ""}
${settings.creative ? "\nBe highly creative, imaginative, and expressive in your responses." : ""}
You provide clear and accurate information. You can analyze files and images provided by the user.`;

  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction,
      tools: settings.webSearch ? [{ googleSearch: {} }] : undefined,
      thinkingConfig: settings.deepThinking ? { thinkingLevel: ThinkingLevel.HIGH } : { thinkingLevel: ThinkingLevel.LOW },
      temperature: settings.temperature ?? (settings.creative ? 1.0 : 0.7),
    },
    history: history,
  });

  const stream = await chat.sendMessageStream({ message });
  
  for await (const chunk of stream) {
    const response = chunk as GenerateContentResponse;
    const parts = response.candidates?.[0]?.content?.parts || [];
    
    for (const part of parts) {
      if (part.thought) {
        yield { type: 'thought' as const, content: part.text || '' };
      } else if (part.text) {
        yield { type: 'text' as const, content: part.text };
      }
    }
  }
}
