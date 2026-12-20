import { GoogleGenAI } from "@google/genai";

const MODEL = "gemini-helium";

let cachedClient = null;

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    const err = new Error("GEMINI_API_KEY is not configured in server secrets.");
    err.statusCode = 503;
    throw err;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

function mapApiError(err) {
  if (err?.statusCode) return err;
  const msg = String(err?.message || "Planetary analysis request failed.");
  const status = err?.status || err?.code;
  const wrapped = new Error(
    status === 403 || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")
      ? "Invalid or unauthorized Gemini API key. Check Settings > Secrets."
      : status === 429 || msg.includes("RESOURCE_EXHAUSTED")
        ? "Gemini API quota exceeded. Please try again shortly or verify billing in Settings > Secrets."
        : msg
  );
  wrapped.statusCode = typeof status === "number" && status >= 400 && status < 600 ? status : 502;
  return wrapped;
}

function parseJsonResponse(text, fallbackErrorMessage) {
  const cleaned = (text || "").trim();
  if (!cleaned) {
    const err = new Error(fallbackErrorMessage);
    err.statusCode = 502;
    throw err;
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const err = new Error("Model returned malformed structured JSON.");
    err.statusCode = 502;
    throw err;
  }
}

export async function generateEventBriefing(payload) {
  const ai = getClient();
  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction:
        "You are an Earth-observation and climate-risk analyst for Infinity EarthOS. Produce concise, scientifically grounded, objective risk assessments based strictly on the provided event data and atmospheric readings. Do not invent satellite readings or fake sensor measurements not provided in the prompt. State uncertainty clearly. Keep all text crisp and plain-spoken.",
      input: JSON.stringify(payload),
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: {
              type: "string",
              description: "Two-sentence plain-language synthesis of the current planetary hazard or regional condition.",
            },
            riskDrivers: {
              type: "array",
              items: { type: "string" },
              description: "3 concise physical or environmental drivers behind the risk.",
            },
            trajectory72h: {
              type: "string",
              description: "One-to-two sentence outlook covering the next 72 hours.",
            },
            affectedSystems: {
              type: "array",
              items: { type: "string" },
              description: "3 to 4 affected Earth or societal systems (e.g., Water supply, Power grid, Ecosystems, Air quality).",
            },
            mitigationActions: {
              type: "array",
              items: { type: "string" },
              description: "3 practical preparedness or response recommendations.",
            },
            confidence: {
              type: "string",
              enum: ["High", "Moderate", "Limited"],
              description: "Assessment confidence given the available data.",
            },
          },
          required: [
            "summary",
            "riskDrivers",
            "trajectory72h",
            "affectedSystems",
            "mitigationActions",
            "confidence",
          ],
        },
      },
    });

    const parsed = parseJsonResponse(
      interaction.output_text,
      "Empty briefing returned from analysis model."
    );
    return {
      ...parsed,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapApiError(err);
  }
}

export async function generateScenarioSimulation(payload) {
  const ai = getClient();
  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction:
        "You are a climate-systems stress-test analyst for Infinity EarthOS. Given user-specified regional climate perturbations (warming anomaly, precipitation shift, soil moisture deficit, forecast horizon, hazard focus), produce a grounded, physically plausible cascading-risk assessment covering water, fire, agriculture, air quality/health, and infrastructure. Clearly note assumptions and uncertainty. Avoid dramatic hype or invented telemetry.",
      input: JSON.stringify(payload),
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            headline: {
              type: "string",
              description: "Short, factual scenario title summarizing the stress regime.",
            },
            executiveSummary: {
              type: "string",
              description: "Two-to-three sentence synthesis of the expected compound risk profile.",
            },
            compositeStressLevel: {
              type: "string",
              enum: ["Severe", "Elevated", "Moderate", "Low"],
            },
            domainImpacts: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  domain: { type: "string" },
                  severity: { type: "string", enum: ["High", "Moderate", "Low"] },
                  projection: { type: "string" },
                  note: { type: "string" },
                },
                required: ["domain", "severity", "projection", "note"],
              },
              description: "Exactly 5 domain impacts: Water Security, Wildfire Risk, Agriculture, Air Quality & Health, Infrastructure.",
            },
            cascadeChain: {
              type: "array",
              items: { type: "string" },
              description: "4 sequential cause-to-effect steps illustrating how the primary shock propagates.",
            },
            recommendedInterventions: {
              type: "array",
              items: { type: "string" },
              description: "3 concrete, prioritized adaptation or response interventions.",
            },
            uncertaintyNote: {
              type: "string",
              description: "Brief disclaimer stating key modeling uncertainties.",
            },
          },
          required: [
            "headline",
            "executiveSummary",
            "compositeStressLevel",
            "domainImpacts",
            "cascadeChain",
            "recommendedInterventions",
            "uncertaintyNote",
          ],
        },
      },
    });

    const parsed = parseJsonResponse(
      interaction.output_text,
      "Empty simulation returned from analysis model."
    );
    return {
      ...parsed,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapApiError(err);
  }
}

export async function generateAgentAnalysis(agent, contextData, userFocus = "") {
  const ai = getClient();
  try {
    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: `You are the ${agent.name} for Infinity EarthOS. Your domain is ${agent.domain}. Responsibility: ${agent.responsibility} Base every finding strictly on the live telemetry data provided. Never invent unprovided satellite measurements, sensor readings, or percentages. Note limitations clearly: ${agent.limitations}`,
      input: JSON.stringify({
        focusQuestion: userFocus || "Synthesize current planetary risk signals and priorities.",
        liveTelemetry: contextData,
      }),
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            headline: { type: "string" },
            synthesis: { type: "string", description: "Two-to-three sentence analysis grounded in the provided data." },
            keyFindings: {
              type: "array",
              items: { type: "string" },
              description: "3 concise observations citing values or events directly from the input.",
            },
            watchItems: {
              type: "array",
              items: { type: "string" },
              description: "2 to 3 near-term risk conditions to monitor.",
            },
            recommendedActions: {
              type: "array",
              items: { type: "string" },
              description: "3 concrete operational or preparedness steps.",
            },
            confidence: { type: "string", enum: ["High", "Moderate", "Limited"] },
            dataGapNote: { type: "string" },
          },
          required: [
            "headline",
            "synthesis",
            "keyFindings",
            "watchItems",
            "recommendedActions",
            "confidence",
            "dataGapNote",
          ],
        },
      },
    });

    const parsed = parseJsonResponse(
      interaction.output_text,
      "Empty analysis returned from specialist agent."
    );
    return {
      agentId: agent.id,
      agentName: agent.name,
      domain: agent.domain,
      ...parsed,
      generatedAt: new Date().toISOString(),
    };
  } catch (err) {
    throw mapApiError(err);
  }
}

