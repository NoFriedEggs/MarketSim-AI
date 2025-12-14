import { GoogleGenAI, Type } from "@google/genai";
import { NewsItem, Candle } from "../types";

const genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_PROMPT = `
你是一个针对波动剧烈的股票/加密货币市场的财经新闻记者。
根据提供的近期价格走势，生成一条简短、有力且吸引眼球的突发新闻标题（使用中文）。
包含情感倾向（POSITIVE/NEGATIVE/NEUTRAL）。
保持在 20 个字以内。
示例:
- "巨鲸大举建仓，突破行情一触即发？"
- "恐慌盘涌出，关键支撑位失守触发熔断。"
- "监管传闻引发市场动荡，成交量骤减。"
`;

export const generateMarketNews = async (lastCandle: Candle, trend: 'UP' | 'DOWN' | 'SIDEWAYS'): Promise<NewsItem | null> => {
  if (!process.env.API_KEY) return null;

  try {
    const prompt = `
      当前市场状态:
      价格趋势: ${trend}
      最新收盘价: $${lastCandle.close.toFixed(2)}
      成交量: ${lastCandle.volume}
      
      请生成一个 JSON 响应，包含 headline (中文标题) 和 sentiment (情感倾向)。
    `;

    const response = await genAI.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            sentiment: { type: Type.STRING, enum: ['POSITIVE', 'NEGATIVE', 'NEUTRAL'] }
          }
        }
      }
    });

    const data = JSON.parse(response.text || '{}');
    
    return {
      id: Date.now().toString(),
      headline: data.headline || "由于市场波动剧烈，数据暂时不可用。",
      sentiment: data.sentiment || "NEUTRAL",
      timestamp: new Date().toLocaleTimeString(),
      source: 'MarketSim AI'
    };

  } catch (error) {
    console.error("Gemini API Error:", error);
    return null;
  }
};