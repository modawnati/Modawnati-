import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function summarizeArticle(content: string) {
  if (!process.env.GEMINI_API_KEY) return "AI Summary not available (API Key missing)";
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `قم بتلخيص المقال التالي في ثلاث جمل قصيرة وجذابة باللغة العربية:\n\n${content}`,
    });
    return response.text || "لم يتم العثور على ملخص.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "فشل في إنشاء ملخص.";
  }
}

export async function suggestTags(content: string) {
  if (!process.env.GEMINI_API_KEY) return [];
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `اقترح 5 كلمات دلالية (tags) للمقال التالي، افصل بينها بفاصلة:\n\n${content}`,
    });
    const tags = response.text?.split(',').map(t => t.trim()) || [];
    return tags;
  } catch (error) {
    console.error("Gemini Error:", error);
    return [];
  }
}
