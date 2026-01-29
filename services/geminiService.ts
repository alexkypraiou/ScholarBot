
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Source, GroundingChunk } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

export const performAcademicResearch = async (topic: string): Promise<{
  text: string;
  sources: Source[];
  imagePrompt: string;
}> => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `Analyze the following topic in depth for a student. Act as a high-level academic professor. 
    Focus on finding scholarly sources (Google Scholar, journals, academic repositories).
    Explain the topic, present solutions, and ideas. 
    Provide a specific prompt for a visual diagram/illustration that would help explain this topic.
    Topic: ${topic}`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          analysis: { type: Type.STRING, description: "Detailed academic analysis in Greek" },
          imagePrompt: { type: Type.STRING, description: "Detailed prompt to generate an educational illustration" },
        },
        required: ["analysis", "imagePrompt"]
      }
    }
  });

  const rawJson = JSON.parse(response.text || '{}');
  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  
  const sources: Source[] = groundingChunks
    .filter((chunk: any) => chunk.web)
    .map((chunk: any) => ({
      title: chunk.web.title,
      uri: chunk.web.uri
    }));

  return {
    text: rawJson.analysis,
    sources,
    imagePrompt: rawJson.imagePrompt
  };
};

export const generateEducationalImage = async (prompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `High quality academic infographic or educational illustration about: ${prompt}` }]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Image generation failed", error);
    return null;
  }
};
