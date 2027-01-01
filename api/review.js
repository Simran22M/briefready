
const { z } = require("zod");

const categories = [
  "pages",
  "functionality",
  "information",
  "timeScale",
  "roles",
  "definitionOfDone",
];

const ItemSchema = z.object({
  category: z.enum(categories),
  value: z.string(),
  status: z.enum(["Confirmed", "Unclear", "Missing"]),
  quote: z.string(),
  question: z.string(),
  risk: z.string(),
});

const ResponseSchema = z.object({
  items: z.array(ItemSchema),
});

const requests = new Map();

function rateLimit(ip) {
  const now = Date.now();
  const entry = requests.get(ip);
  console.log("RATE LIMIT DEBUG:", { ip, count: entry?.count ?? 0 });

  if (!entry || now - entry.start > 60000) {
    requests.set(ip, { start: now, count: 1 });
    return true;
  }

  if (entry.count >= 10) return false;

  entry.count++;
  return true;
}

function normalize(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function verifyQuote(quote, original) {
  if (!quote || !quote.trim()) return false;
  return normalize(original).includes(normalize(quote));
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  try {
    // Rate limiting
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = Array.isArray(forwardedFor)
      ? forwardedFor[0]
      : (forwardedFor || "unknown").split(",")[0].trim();

    if (!rateLimit(ip)) {
      return res.status(429).json({
        error: "Too many requests. Please try again later.",
      });
    }

    // Validate input
    const requestText = req.body?.requestText;

    if (
      typeof requestText !== "string" ||
      !requestText.trim()
    ) {
      return res.status(400).json({
        error: "Please provide a client request.",
      });
    }

    if (requestText.length > 12000) {
      return res.status(413).json({
        error: "Request exceeds the 12000 character limit.",
      });
    }

    // Check API configuration
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    if (!apiKey) {
      console.error("GEMINI_API_KEY is missing.");

      return res.status(500).json({
        error: "Gemini API key is not configured.",
      });
    }

    const prompt = `
You are BriefReady, a professional requirements analysis assistant.

Analyse the client's original request.

ORIGINAL REQUEST:
${JSON.stringify(requestText)}

Identify information for these six categories:
${categories.join(", ")}

Return JSON only, using this exact structure:
{
  "items": [
    {
      "category": "pages",
      "value": "Information extracted",
      "status": "Confirmed",
      "quote": "Exact supporting text from original request",
      "question": "Question to clarify",
      "risk": "Risk of leaving this unanswered"
    }
  ]
}

Rules:
1. Never invent client requirements.
2. Every Confirmed item must have an exact supporting quote.
3. Mark ambiguous information Unclear.
4. Mark absent information Missing.
5. Missing items must have empty quote and empty value.
6. Include all six categories.
7. Questions should clarify uncertain or missing information.
8. Return valid JSON only.
`;

    // Call Gemini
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
        },
      }),
    });

    // Capture Google's actual error response for debugging.
    if (!geminiResponse.ok) {
      const errorDetails = await geminiResponse.text();

      console.error("Gemini API status:", geminiResponse.status);
      console.error("Gemini API response:", errorDetails);

      return res.status(502).json({
        error: "Gemini service request failed.",
        details: `Gemini returned HTTP ${geminiResponse.status}. Check server logs.`,
      });
    }

    const data = await geminiResponse.json();

    const output =
      data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!output) {
      console.error(
        "Gemini returned no text:",
        JSON.stringify(data)
      );

      return res.status(502).json({
        error: "Gemini returned an empty response.",
      });
    }

    // Parse and validate Gemini output.
    let parsed;

    try {
      parsed = JSON.parse(output);
    } catch (parseError) {
      console.error("Gemini JSON parsing failed:", output);

      return res.status(502).json({
        error: "Gemini returned invalid JSON.",
      });
    }

    const validation = ResponseSchema.safeParse(parsed);

    if (!validation.success) {
      console.error(
        "Gemini output validation failed:",
        validation.error.issues
      );

      return res.status(502).json({
        error: "Gemini returned an invalid response structure.",
      });
    }

    const validated = validation.data;

    // Verify supporting quotes.
    const verifiedItems = validated.items.map((item) => {
      if (
        item.status === "Confirmed" &&
        !verifyQuote(item.quote, requestText)
      ) {
        return {
          ...item,
          status: "Unclear",
          risk: "Supporting quote could not be verified against the original request.",
        };
      }

      return item;
    });

    // Ensure all six categories are represented.
    for (const category of categories) {
      if (
        !verifiedItems.some(
          (item) => item.category === category
        )
      ) {
        verifiedItems.push({
          category,
          value: "",
          status: "Missing",
          quote: "",
          question: `What are the requirements for ${category}?`,
          risk: "This information has not been provided.",
        });
      }
    }

    // Successful response.
    return res.status(200).json({
      success: true,
      originalRequest: requestText,
      items: verifiedItems,
      summary: {
        confirmed: verifiedItems.filter(
          (item) => item.status === "Confirmed"
        ).length,
        unclear: verifiedItems.filter(
          (item) => item.status === "Unclear"
        ).length,
        missing: verifiedItems.filter(
          (item) => item.status === "Missing"
        ).length,
      },
    });

  } catch (error) {
    console.error("BriefReady review error:", error);

    return res.status(500).json({
      error: "Unable to review request. Please try again.",
    });
  }
};
