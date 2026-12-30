
import { GoogleGenAI, Type } from "@google/genai";
import { SPSSData, InsightReport } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeSPSSData(data: SPSSData): Promise<InsightReport> {
  // Extract a representative sample of data for the AI to analyze
  const sampleRows = data.rows.slice(0, 15);
  const metadataSummary = data.variables.map(v => ({
    name: v.name,
    label: v.label,
    type: v.type,
    valueLabels: v.valueLabels
  }));

  const prompt = `
    Analyze the following SPSS dataset metadata and sample rows.
    Dataset Name: ${data.fileName}
    Total Rows: ${data.rowCount}
    Variables: ${JSON.stringify(metadataSummary)}
    Sample Data (First 15 rows): ${JSON.stringify(sampleRows)}

    Please provide a comprehensive data analysis report. 
    Focus on understanding what the data represents, identifying potential trends, and recommending visualizations.
    Return the response as a valid JSON object.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          keyFindings: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                importance: { type: Type.STRING }
              },
              required: ['title', 'description', 'importance']
            }
          },
          suggestedCharts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                variables: { type: Type.ARRAY, items: { type: Type.STRING } },
                reason: { type: Type.STRING }
              },
              required: ['type', 'variables', 'reason']
            }
          }
        },
        required: ['summary', 'keyFindings', 'suggestedCharts']
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from Gemini");
  return JSON.parse(text) as InsightReport;
}
