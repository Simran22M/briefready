
import { verifyItems } from "../lib/verify.js";

const ALLOWED_TYPES = [
  "deliverable",
  "feature",
  "constraint",
  "date",
  "responsibility",
  "vague",
];

const ALLOWED_STATUSES = [
  "Confirmed",
  "Unclear",
  "Missing",
];

function normalizeType(value) {
  const type = String(value || "").toLowerCase().trim();

  const aliases = {
    functionality: "feature",
    function: "feature",
    requirement: "feature",
    deadline: "date",
    timeline: "date",
    role: "responsibility",
    person: "responsibility",
    output: "deliverable",
    ambiguous: "vague",
  };

  const normalized = aliases[type] || type;

  return ALLOWED_TYPES.includes(normalized)
    ? normalized
    : "vague";
}

function normalizeStatus(value) {
  const status = String(value || "").toLowerCase().trim();

  if (status === "confirmed") return "Confirmed";
  if (status === "missing") return "Missing";

  return "Unclear";
}

function extractJSON(output) {
  const cleaned = output
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start === -1 || end <= start) {
      throw new Error("No JSON object found.");
    }

    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function normalizeResponse(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Gemini did not return an object.");
  }

  const rawItems = Array.isArray(data.items)
    ? data.items
    : [];

  const rawQuestions = Array.isArray(data.questions)
    ? data.questions
    : [];

  const items = rawItems
    .filter((item) => item && typeof item === "object")
    .map((item, index) => {
      const text = String(
        item.text ?? item.value ?? item.description ?? ""
      ).trim();

      return {
        id: String(item.id || `i${index + 1}`),
        type: normalizeType(item.type ?? item.category),
        text,
        status: normalizeStatus(item.status),
        quote:
          typeof item.quote === "string"
            ? item.quote.trim()
            : "",
      };
    })
    .filter((item) => item.text.length > 0);

  const questions = rawQuestions
    .filter((question) => question && typeof question === "object")
    .map((question) => ({
      question: String(question.question || "").trim(),
      risk: String(question.risk || "Unspecified risk.").trim(),
      priority: Math.max(
        1,
        Math.min(
          5,
          Math.floor(Number(question.priority) || 3)
        )
      ),
    }))
    .filter((question) => question.question.length > 0);

  if (items.length === 0) {
    throw new Error("Gemini returned no usable requirements.");
  }

  return { items, questions };
}

// Local/demo rate limiter.
// Production serverless deployments need shared storage.
const requests = new Map();

function rateLimit(ip) {
  const now = Date.now();
  const entry = requests.get(ip);

  if (!entry || now - entry.start >= 60000) {
    requests.set(ip, { start: now, count: 1 });
    return true;
  }

  if (entry.count >= 10) return false;

  entry.count++;
  return true;
}

function getClientIp(req) {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (Array.isArray(forwardedFor)) {
    return forwardedFor[0];
  }

  return (forwardedFor || "unknown")
    .split(",")[0]
    .trim();
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return res.status(405).json({
      error: "Method not allowed.",
    });
  }

  try {
    const ip = getClientIp(req);

    if (!rateLimit(ip)) {
      return res.status(429).json({
        error: "Too many requests. Please try again later.",
      });
    }

    const requestText = req.body?.request;

    if (
      typeof requestText !== "string" ||
      !requestText.trim()
    ) {
      return res.status(400).json({
        error: "Please provide a client request.",
      });
    }

    if (requestText.length > 5000) {
      return res.status(413).json({
        error: "Request must not exceed 5000 characters.",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const model =
      process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured.",
      });
    }

    const prompt = `
You are BriefReady, a professional requirements analysis assistant.

Analyse this client request:
${JSON.stringify(requestText)}

Return one JSON object with exactly two top-level properties:
"items" and "questions".

Each item MUST contain:
- id: unique string, e.g. "i1"
- type: one of "deliverable", "feature", "constraint",
  "date", "responsibility", "vague"
- text: non-empty string describing the requirement
- status: exactly "Confirmed", "Unclear", or "Missing"
- quote: string

Each question MUST contain:
- question: non-empty string
- risk: non-empty string
- priority: integer from 1 to 5 (1 is highest impact)

Rules:
1. Never invent client requirements.
2. Confirmed items require exact supporting text from the request.
3. Ambiguous details must be Unclear.
4. Missing information may be represented as Missing.
5. Missing items must have an empty quote.
6. Questions should address important unclear or missing information.
7. Do not include Markdown fences or explanations.
8. Return valid JSON only.

Example structure:
{
  "items": [
    {
      "id": "i1",
      "type": "deliverable",
      "text": "Home page",
      "status": "Confirmed",
      "quote": "Create a home page."
    }
  ],
  "questions": [
    {
      "question": "What content should the home page include?",
      "risk": "Missing content may delay development.",
      "priority": 1
    }
  ]
}
`;

    const endpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/` +
      `${encodeURIComponent(model)}:generateContent`;

    const geminiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!geminiResponse.ok) {
      console.error(
        "Gemini API returned HTTP",
        geminiResponse.status
      );

      if (geminiResponse.status === 429) {
        return res.status(429).json({
          error: "AI service is busy. Please try again later.",
        });
      }

      return res.status(502).json({
        error: "Gemini service request failed.",
      });
    }

    const data = await geminiResponse.json();

    const parts = data.candidates?.[0]?.content?.parts || [];
    const output = parts
      .map((part) => part.text || "")
      .join("")
      .trim();

    if (!output) {
      console.error(
        "Gemini returned no text. Finish reason:",
        data.candidates?.[0]?.finishReason
      );

      return res.status(502).json({
        error: "Gemini returned an empty response.",
      });
    }

    let parsed;

    try {
      parsed = extractJSON(output);
    } catch (error) {
      console.error("Gemini JSON parsing failed:", error.message);

      return res.status(502).json({
        error: "Gemini returned invalid JSON.",
      });
    }

    let normalized;

    try {
      normalized = normalizeResponse(parsed);
    } catch (error) {
      console.error(
        "Gemini response normalization failed:",
        error.message
      );

      return res.status(502).json({
        error: "Gemini did not return usable requirements.",
      });
    }

    const verifiedItems = verifyItems(
      normalized.items,
      requestText
    );

    return res.status(200).json({
      items: verifiedItems,
      questions: normalized.questions,
    });

  } catch (error) {
    if (error.name === "TimeoutError") {
      return res.status(504).json({
        error: "The AI service took too long to respond.",
      });
    }

    console.error("BriefReady API error:", error.message);

    return res.status(500).json({
      error: "Unable to review request. Please try again.",
    });
  }
}
