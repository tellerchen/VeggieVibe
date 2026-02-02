// Umgebungsvariablen laden
require('dotenv').config();

const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ============================================================================
// AI PROVIDER KONFIGURATION - Hier zwischen "ollama" und "chatgpt" wechseln
// ============================================================================
const AI_PROVIDER = process.env.AI_PROVIDER || "chatgpt";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (AI_PROVIDER === "chatgpt" && !OPENAI_API_KEY) {
  console.error("❌ FEHLER: OPENAI_API_KEY nicht in .env Datei gefunden!");
  process.exit(1);
}

// ============================================================================
// CHEFKOCH API KONFIGURATION
// ============================================================================
const CHEFKOCH_API_URL = "https://chefkochapi.tausz.tech/recipe?url=";
const CHEFKOCH_USERNAME = process.env.CHEFKOCH_USERNAME;
const CHEFKOCH_PASSWORD = process.env.CHEFKOCH_PASSWORD;
const CHEFKOCH_AUTH_HEADER = "Basic " + Buffer.from(`${CHEFKOCH_USERNAME}:${CHEFKOCH_PASSWORD}`).toString("base64");

// ============================================================================
// FOODDATA CENTRAL API KONFIGURATION
// ============================================================================
const FOODDATA_API_KEY = process.env.FOODDATA_API_KEY;
const FOODDATA_BASE_URL = "https://api.nal.usda.gov/fdc/v1";

// Nährstoff-IDs von FoodData Central
const NUTRIENT_IDS = {
  PROTEIN: 1003,      // Protein (g)
  IRON: 1089,         // Iron, Fe (mg)
  FIBER: 1079         // Fiber, total dietary (g)
};

// Cache für FoodData Abfragen (um API-Calls zu reduzieren)
const foodDataCache = new Map();

// Blacklist: Zutaten, die für Nährstoffvergleich ignoriert werden sollen
const NUTRITION_BLACKLIST = new Set([
  'wasser', 'water', 'salz', 'salt', 'pfeffer', 'pepper',
  'öl', 'oil', 'olivenöl', 'olive oil'
]);

// OpenAI Preise pro 1 Million Tokens (in USD)
const OPENAI_PRICES = {
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "gpt-4o": { input: 5.00, output: 15.00 }
};

// Token Tracking für Cost Analysis
let totalTokensUsed = {
  input: 0,
  output: 0
};

// Session-spezifisches Tracking (resettet sich nach jeder /convert/all Anfrage)
let sessionTokens = {
  input: 0,
  output: 0
};

function logTokenUsage(usage, model = "gpt-4o-mini") {
  if (!usage) return;
  
  const inputTokens = usage.prompt_tokens || 0;
  const outputTokens = usage.completion_tokens || 0;
  
  totalTokensUsed.input += inputTokens;
  totalTokensUsed.output += outputTokens;
  
  // Auch in Session-Tokens tracken
  sessionTokens.input += inputTokens;
  sessionTokens.output += outputTokens;
  
  const prices = OPENAI_PRICES[model];
  if (!prices) {
    console.warn(`Preise für Modell ${model} nicht definiert`);
    return;
  }
  
  const inputCost = (inputTokens / 1_000_000) * prices.input;
  const outputCost = (outputTokens / 1_000_000) * prices.output;
  const totalCost = inputCost + outputCost;
  
  console.log(`\n📊 TOKEN USAGE (${model}):`);
  console.log(`   Input:  ${inputTokens.toLocaleString('de-DE')} tokens → $${inputCost.toFixed(6)}`);
  console.log(`   Output: ${outputTokens.toLocaleString('de-DE')} tokens → $${outputCost.toFixed(6)}`);
  console.log(`   Total:  ${(inputTokens + outputTokens).toLocaleString('de-DE')} tokens → $${totalCost.toFixed(6)}`);
  console.log(`   Kumulativ: ${totalTokensUsed.input.toLocaleString('de-DE')} Input + ${totalTokensUsed.output.toLocaleString('de-DE')} Output Tokens\n`);
}

function logSessionSummary(model = "gpt-4o-mini") {
  if (sessionTokens.input === 0 && sessionTokens.output === 0) return;
  
  const prices = OPENAI_PRICES[model];
  const inputCost = (sessionTokens.input / 1_000_000) * prices.input;
  const outputCost = (sessionTokens.output / 1_000_000) * prices.output;
  const totalCost = inputCost + outputCost;
  
  console.log(`\n🎯 SESSION SUMMARY (Variante 1 + 2 + 3):`);
  console.log(`   Input:  ${sessionTokens.input.toLocaleString('de-DE')} tokens → $${inputCost.toFixed(6)}`);
  console.log(`   Output: ${sessionTokens.output.toLocaleString('de-DE')} tokens → $${outputCost.toFixed(6)}`);
  console.log(`   Total:  ${(sessionTokens.input + sessionTokens.output).toLocaleString('de-DE')} tokens → $${totalCost.toFixed(6)}\n`);
  
  // Reset session tokens
  sessionTokens = { input: 0, output: 0 };
}

function recipeKey(recipe) {
  const hash = crypto
    .createHash("md5")
    .update(JSON.stringify(recipe))
    .digest("hex");
  return hash.slice(0, 16);
}

// In-Memory Cache für generierte Varianten
const variantCache = new Map();

function getBaseIngredient(name) {
  // Null/undefined check
  if (!name || typeof name !== 'string') {
    console.warn("getBaseIngredient received invalid input:", name);
    return '';
  }
  const baseName = name
    .toLowerCase()
    .replace(/(-|\/)\s*(platten|blöcke|strips|streifen|nuggets|würfel|stücke|filet|brust|geschnetzelt|granulat)/gi, '')
    .trim();
  return baseName;
}

// ============================================================================
// KI-Provider Abstraktionsfunktion - Unabhängig vom Provider
// ============================================================================
async function callAI(prompt) {
  if (AI_PROVIDER === "chatgpt") {
    if (!OPENAI_API_KEY || OPENAI_API_KEY === "your-api-key-here") {
      throw new Error("ChatGPT API Key nicht konfiguriert. Setze OPENAI_API_KEY in index.js");
    }

    console.log("Verwende ChatGPT für Rezept-Umwandlung");

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "Du bist VeggieVibe. Antworte IMMER nur mit einem gültigen JSON-Objekt, nie mit Markdown."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('KI-Request failed:', response.status, text);
      throw new Error(`KI-Request failed: ${text}`);
    }

    const data = await response.json();
    
    // Log Token Usage für ChatGPT
    logTokenUsage(data.usage, "gpt-4o-mini");
    
    return data.choices?.[0]?.message?.content ?? null;

  } else {
    // Ollama (Standard)
    console.log("Verwende Ollama für Rezept-Umwandlung");

    const response = await fetch("http://10.0.0.80:11434/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "qwen2.5:7b-instruct",
        prompt,
        stream: false
      })
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('KI-Request failed:', response.status, text);
      throw new Error(`KI-Request failed: ${text}`);
    }

    const data = await response.json();
    return data.response ?? data.result ?? (Array.isArray(data) && data[0]) ?? null;
  }
}

async function generateRecipeVariant(recipe, excludeSubstitutions = [], userExcludedIngredients = []) {
  const allAvoidIngredients = [...excludeSubstitutions, ...userExcludedIngredients];
  const avoidString = allAvoidIngredients.length > 0
    ? `\nVERBOTEN (nicht verwenden): ${allAvoidIngredients.join(", ")}`
    : "";

  const isVariant = excludeSubstitutions.length > 0;
  const promptContext = isVariant
    ? `ACHTUNG: Dies ist eine ALTERNATIVE Variante! Du MUSST eine völlig ANDERE Ersatzzutat wählen als die verbotenen. Die Variante muss sich in Textur, Geschmack und Proteinquelle deutlich unterscheiden!`
    : `Dies ist Variante 1. Wähle die BESTE Ersatzzutat für das Originalrezept.`;

  const prompt = `Du bist VeggieVibe. Aufgabe: Wandle ein Fleischrezept in ein vegetarisches Rezept um. Ersetze Fleisch sinnvoll nach Zubereitungsart und passe AUCH die Mengen intelligent an.

${promptContext}

WICHTIG: Antworte NUR mit einem gültigen JSON-Objekt. Kein Markdown. Keine zusätzlichen Texte.

ZIEL: Das Ergebnis muss vegetarisch sein. In der Ausgabe dürfen keine Fleischprodukte mehr vorkommen wie z.B.
"Hähnchen", "Huhn", "Hühnchen", "Kalb", "Rind", "Schwein", "Hackfleisch", "Speck", "Wurst", "Rinderbrühe", "Hühnerbrühe", "Fleischbrühe", "Fisch", "Garnelen" müssen ersetzt werden.

AUSGABE-SCHEMA (genau diese Keys):
{
  "title": string,
  "ingredients": [{"amount": string, "ingredient": string}],
  "steps": string[],
  "substitution": string,
  "substitution_name": string,
  "substitution_explanation": string
}

WICHTIG für ingredients[].amount:
- IMMER mit Einheit angeben: "500g", "2 Dosen", "3 EL", "250ml", etc.
- NIEMALS nur eine Zahl ohne Einheit: ❌ "2" → ✅ "2 Dosen" oder "500g"
- Bei Dosen/Packungen die Einheit explizit nennen

MENGEN-KONVERTIERUNG:
sinnvoll je nach Zutat z.B.
- 1 Hähnchenschenkel → 150g Tofu/Seitan
- 500g Hackfleisch → 400g Sojahack ODER 300g Linsen (gekocht) ODER 2 Dosen Kichererbsen
- 1 Rinderfilet (ca. 250g) → 250-300g Seitan/Jackfruit

Beispiele korrekter Konvertierung:
- "4 Hähnchenbrustfilets" → {"amount": "800g", "ingredient": "Tofu"} (nicht "4 Tofu-Filets")

REGELN (streng):
1) Wähle DIE BESTE Ersatzzutat, die nach Zubereitungsart und Geschmack perfekt zum Original passt.${avoidString}
2) UNTERSCHIEDLICHKEIT: Wenn Material-Verbote (${allAvoidIngredients.length > 0 ? allAvoidIngredients.join(", ") : "keine"}) vorhanden sind, wähle etwas VÖLLIG ANDERES! Verschiedene Materialquellen:
   - Tofu/Tempeh: Soja-basiert, weich/fest
   - Seitan: Glutenprotein, fleischig
   - Jackfruit: Faseriger Geschmack, leicht süßlich
   - Sojahack/Linsen/Kichererbsen: Körnig/granuliert
   - Pilze: Umami, texturiert
   Nicht dieselbe Kategorie zweimal verwenden!
3) Ersetze Fleisch in ALLEN Feldern: title, ingredients[].ingredient, steps[], substitution.
4) MENGEN: ingredients[].amount MUSS intelligent konvertiert werden (nicht einfach 1:1 übernommen)!
5) Behalte Reihenfolge und Struktur der Zutaten/Schritte bei. Ändere nur das Notwendige.
6) TITEL-REGEL (SEHR WICHTIG): Ersetze in der Überschrift nur das Fleisch-Wort durch den substitution_name!
   Beispiele:
   - "Paprika-Sahne-Hähnchen" → "Paprika-Sahne-Tofu" (nur "Hähnchen" ersetzen)
   - "Hähnchen-Geschnetzeltes" → "Seitan-Geschnetzeltes" (nur "Hähnchen" ersetzen)
   - "Schweinefilet mit Kräuter" → "Seitan mit Kräuter" (nur "Schweinefilet" ersetzen)
   NICHT: Neue Titel erfinden! Struktur des Original-Titels BEIBEHALTEN, nur Fleisch-Wort austauschen!
7) Zubereitungsart-Prioritäten:
   - Hähnchen/Geflügel (angebraten, geschnetzeltes): Tofu, Seitan, Tempeh
   - Hackfleisch: Sojahack, Linsen, Kichererbsen
   - Rindersteaks/Filet: Seitan, Jackfruit, Pilze
   - Speck/Wurst: Räuchertofu, Tempeh, Kokosflocken
   ABER: Ignoriere diese Prioritäten wenn Material VERBOTEN ist! Wähle dann die NÄCHSTBESTE Alternative.

8) QUALITÄTSSICHERUNG:
   - Unterschiedlichkeit prüfen: Ist diese Variante deutlich anders als ${allAvoidIngredients.length > 0 ? allAvoidIngredients.join(", ") : "andere Optionen"}?
   - Textur-Check: Passt die Textur zur Zubereitungsart?
   - Geschmack-Check: Passt der Geschmack zum Original-Rezept?

substitution muss exakt dieses Muster haben:
"<Original-Zutat> wurde durch <substitution_name> ersetzt"substitution_explanation: 1-2 Sätze, warum die Ersatzzutat passt (Textur, Geschmack, Proteine). Keine Superlative.

EINGABE (Original-Rezept als JSON):
${JSON.stringify(recipe)}
`;

  // Rufe die KI auf - egal welcher Provider
  let result = await callAI(prompt);

  if (!result) {
    throw new Error('Keine gültige Antwort von der KI');
  }

  // Bereinige JSON-Markdown falls vorhanden
  result = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  let parsedResult = JSON.parse(result);

  // Post-Processing: Korrigiere Titel falls nötig
  if (parsedResult.title && recipe.title && parsedResult.substitution_name) {
    const fleshWords = ['Hähnchen', 'Huhn', 'Hühnchen', 'Kalb', 'Rind', 'Schwein', 'Speck', 'Wurst', 'Geflügel'];
    const originalTitle = recipe.title;
    let correctedTitle = parsedResult.title;

    for (const fleshWord of fleshWords) {
      const regex = new RegExp(fleshWord, 'gi');
      if (regex.test(originalTitle)) {
        correctedTitle = originalTitle.replace(regex, parsedResult.substitution_name);
        break;
      }
    }

    if (correctedTitle.match(/Hähnchen|Huhn|Hühnchen|Kalb|Rind|Schwein|Speck|Wurst/gi)) {
      correctedTitle = correctedTitle.replace(/Hähnchen|Huhn|Hühnchen|Kalb|Rind|Schwein|Speck|Wurst/gi, parsedResult.substitution_name);
    }

    parsedResult.title = correctedTitle;
  }

  // WICHTIG: Speichere Original-Zutaten für Nährstoffvergleich
  if (recipe.ingredients && !parsedResult.original_ingredients) {
    parsedResult.original_ingredients = recipe.ingredients;
  }

  return parsedResult;
}

// ============================================================================
// ROUTES
// ============================================================================

app.get("/status", (req, res) => {
  res.json({ status: "VeggieVibe Backend läuft" });
});

app.post("/convert", async (req, res) => {
  try {
    const { recipe, recipeUrl, excludedIngredients = [] } = req.body;

    console.log("=== /convert Request ===");
    console.log("Received body:", JSON.stringify(req.body));
    console.log("recipe:", recipe);
    console.log("recipeUrl:", recipeUrl);
    if (excludedIngredients.length > 0) {
      console.log("User excluded ingredients:", excludedIngredients);
    }

    // Wenn eine URL bereitgestellt wird, hole die Rezeptdaten von der ChefKoch API
    let recipeData = recipe;
    if (recipeUrl) {
      try {
        console.log("Fetching recipe from ChefKoch API:", recipeUrl);
        const apiResponse = await fetch(`${CHEFKOCH_API_URL}${encodeURIComponent(recipeUrl)}`, {
          headers: {
            "Authorization": CHEFKOCH_AUTH_HEADER
          }
        });
        console.log("ChefKoch API Response Status:", apiResponse.status);
        if (!apiResponse.ok) {
          console.error("ChefKoch API returned status:", apiResponse.status);
          const errorText = await apiResponse.text();
          console.error("Error body:", errorText);
          return res.status(400).json({ error: `ChefKoch API Fehler: ${apiResponse.status}` });
        }
        recipeData = await apiResponse.json();
        console.log("Successfully fetched recipe from ChefKoch API");
      } catch (apiError) {
        console.error("ChefKoch API Exception:", apiError.message);
        return res.status(400).json({ error: `Konnte Rezept nicht von ChefKoch laden: ${apiError.message}` });
      }
    }

    if (!recipeData) {
      console.error("No recipe data available");
      return res.status(400).json({ error: "recipe oder recipeUrl erforderlich" });
    }

    const key = recipeKey(recipeData);
    const cacheKey = `${key}::1`;

    if (variantCache.has(cacheKey)) {
      const cached = variantCache.get(cacheKey);
      return res.json({
        result: JSON.stringify(cached),
        cached: true
      });
    }

    const variant1 = await generateRecipeVariant(recipeData, [], excludedIngredients);

    variantCache.set(cacheKey, variant1);

    res.json({ result: JSON.stringify(variant1) });
  } catch (error) {
    console.error("Fehler bei /convert:", error.message, error);
    res.status(500).json({ error: `Fehler bei der Rezept-Umwandlung: ${error.message}` });
  }
});

app.post("/convert/2", async (req, res) => {
  try {
    const { recipe, recipeUrl, excludedIngredients = [] } = req.body;

    // Wenn eine URL bereitgestellt wird, hole die Rezeptdaten von der ChefKoch API
    let recipeData = recipe;
    if (recipeUrl) {
      try {
        const apiResponse = await fetch(`${CHEFKOCH_API_URL}${encodeURIComponent(recipeUrl)}`, {
          headers: {
            "Authorization": CHEFKOCH_AUTH_HEADER
          }
        });
        if (!apiResponse.ok) {
          return res.status(400).json({ error: `ChefKoch API Fehler: ${apiResponse.status}` });
        }
        recipeData = await apiResponse.json();
      } catch (apiError) {
        console.error("ChefKoch API Fehler:", apiError);
        return res.status(400).json({ error: `Konnte Rezept nicht von ChefKoch laden: ${apiError.message}` });
      }
    }

    if (!recipeData) {
      return res.status(400).json({ error: "recipe oder recipeUrl erforderlich" });
    }

    const key = recipeKey(recipeData);
    const cacheKey2 = `${key}::2`;
    const cacheKey1 = `${key}::1`;

    if (variantCache.has(cacheKey2)) {
      const cached = variantCache.get(cacheKey2);
      return res.json({
        result: JSON.stringify(cached),
        cached: true
      });
    }

    let variant1;
    if (variantCache.has(cacheKey1)) {
      variant1 = variantCache.get(cacheKey1);
    } else {
      variant1 = await generateRecipeVariant(recipeData, [], excludedIngredients);
      variantCache.set(cacheKey1, variant1);
    }

    const base1 = getBaseIngredient(variant1.substitution_name);
    const excludes = [base1];

    const variant2 = await generateRecipeVariant(recipeData, excludes, excludedIngredients);

    variantCache.set(cacheKey2, variant2);

    res.json({ result: JSON.stringify(variant2) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Fehler bei der Rezept-Umwandlung (Variante 2)" });
  }
});

app.post("/convert/3", async (req, res) => {
  try {
    const { recipe, recipeUrl, excludedIngredients = [] } = req.body;

    // Wenn eine URL bereitgestellt wird, hole die Rezeptdaten von der ChefKoch API
    let recipeData = recipe;
    if (recipeUrl) {
      try {
        const apiResponse = await fetch(`${CHEFKOCH_API_URL}${encodeURIComponent(recipeUrl)}`, {
          headers: {
            "Authorization": CHEFKOCH_AUTH_HEADER
          }
        });
        if (!apiResponse.ok) {
          return res.status(400).json({ error: `ChefKoch API Fehler: ${apiResponse.status}` });
        }
        recipeData = await apiResponse.json();
      } catch (apiError) {
        console.error("ChefKoch API Fehler:", apiError);
        return res.status(400).json({ error: `Konnte Rezept nicht von ChefKoch laden: ${apiError.message}` });
      }
    }

    if (!recipeData) {
      return res.status(400).json({ error: "recipe oder recipeUrl erforderlich" });
    }

    const key = recipeKey(recipeData);
    const cacheKey3 = `${key}::3`;
    const cacheKey1 = `${key}::1`;
    const cacheKey2 = `${key}::2`;

    if (variantCache.has(cacheKey3)) {
      const cached = variantCache.get(cacheKey3);
      return res.json({
        result: JSON.stringify(cached),
        cached: true
      });
    }

    let variant1;
    if (variantCache.has(cacheKey1)) {
      variant1 = variantCache.get(cacheKey1);
    } else {
      variant1 = await generateRecipeVariant(recipeData, [], excludedIngredients);
      variantCache.set(cacheKey1, variant1);
    }

    let variant2;
    if (variantCache.has(cacheKey2)) {
      variant2 = variantCache.get(cacheKey2);
    } else {
      const base1 = getBaseIngredient(variant1.substitution_name);
      variant2 = await generateRecipeVariant(recipeData, [base1], excludedIngredients);
      variantCache.set(cacheKey2, variant2);
    }

    const base1 = getBaseIngredient(variant1.substitution_name);
    const base2 = getBaseIngredient(variant2.substitution_name);
    const excludes = [base1, base2];

    const variant3 = await generateRecipeVariant(recipeData, excludes, excludedIngredients);

    variantCache.set(cacheKey3, variant3);

    res.json({ result: JSON.stringify(variant3) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Fehler bei der Rezept-Umwandlung (Variante 3)" });
  }
});

// ============================================================================
// NEUER ENDPOINT: Generiere ALLE 3 Varianten mit Server-Sent Events Streaming
// ============================================================================
app.post("/convert/all", async (req, res) => {
  try {
    const { recipe, recipeUrl, excludedIngredients = [] } = req.body;

    console.log("=== /convert/all Request (SSE) ===");
    if (excludedIngredients.length > 0) {
      console.log("User excluded ingredients:", excludedIngredients);
    }

    // Wenn eine URL bereitgestellt wird, hole die Rezeptdaten von der ChefKoch API
    let recipeData = recipe;
    if (recipeUrl) {
      try {
        console.log("Fetching recipe from ChefKoch API:", recipeUrl);
        const apiResponse = await fetch(`${CHEFKOCH_API_URL}${encodeURIComponent(recipeUrl)}`, {
          headers: {
            "Authorization": CHEFKOCH_AUTH_HEADER
          }
        });
        console.log("ChefKoch API Response Status:", apiResponse.status);
        if (!apiResponse.ok) {
          console.error("ChefKoch API returned status:", apiResponse.status);
          const errorText = await apiResponse.text();
          console.error("Error body:", errorText);
          return res.status(400).json({ error: `ChefKoch API Fehler: ${apiResponse.status}` });
        }
        recipeData = await apiResponse.json();
        console.log("Successfully fetched recipe from ChefKoch API");
      } catch (apiError) {
        console.error("ChefKoch API Exception:", apiError.message);
        return res.status(400).json({ error: `Konnte Rezept nicht von ChefKoch laden: ${apiError.message}` });
      }
    }

    if (!recipeData) {
      console.error("No recipe data available");
      return res.status(400).json({ error: "recipe oder recipeUrl erforderlich" });
    }

    // Server-Sent Events Setup
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const key = recipeKey(recipeData);

    // Generiere Varianten SEQUENZIELL und streame sie
    console.log("Generiere alle 3 Varianten sequenziell mit SSE...");
    
    try {
      // ===== VARIANTE 1 =====
      const cacheKey1 = `${key}::1`;
      let variant1;
      if (variantCache.has(cacheKey1)) {
        console.log("Variant 1 aus Cache");
        variant1 = variantCache.get(cacheKey1);
      } else {
        console.log("Generiere Variant 1...");
        variant1 = await generateRecipeVariant(recipeData, [], excludedIngredients);
        variantCache.set(cacheKey1, variant1);
      }
      
      if (!variant1 || !variant1.substitution_name) {
        throw new Error('Variante 1: substitution_name fehlt oder ungültig');
      }

      // Sende Variante 1 als Event
      res.write(`data: ${JSON.stringify({ type: "variant", index: 0, data: variant1 })}\n\n`);

      // ===== VARIANTE 2 =====
      const cacheKey2 = `${key}::2`;
      let variant2;
      if (variantCache.has(cacheKey2)) {
        console.log("Variant 2 aus Cache");
        variant2 = variantCache.get(cacheKey2);
      } else {
        const base1 = getBaseIngredient(variant1.substitution_name);
        console.log("Generiere Variant 2 mit excludes:", [base1]);
        variant2 = await generateRecipeVariant(recipeData, [base1], excludedIngredients);
        variantCache.set(cacheKey2, variant2);
      }
      
      if (!variant2 || !variant2.substitution_name) {
        throw new Error('Variante 2: substitution_name fehlt oder ungültig');
      }

      // Sende Variante 2 als Event
      res.write(`data: ${JSON.stringify({ type: "variant", index: 1, data: variant2 })}\n\n`);

      // ===== VARIANTE 3 =====
      const cacheKey3 = `${key}::3`;
      let variant3;
      if (variantCache.has(cacheKey3)) {
        console.log("Variant 3 aus Cache");
        variant3 = variantCache.get(cacheKey3);
      } else {
        const base1 = getBaseIngredient(variant1.substitution_name);
        const base2 = getBaseIngredient(variant2.substitution_name);
        console.log("Generiere Variant 3 mit excludes:", [base1, base2]);
        variant3 = await generateRecipeVariant(recipeData, [base1, base2], excludedIngredients);
        variantCache.set(cacheKey3, variant3);
      }

      // Sende Variante 3 als Event
      res.write(`data: ${JSON.stringify({ type: "variant", index: 2, data: variant3 })}\n\n`);

      // Sende "fertig" Event
      res.write(`data: ${JSON.stringify({ type: "complete" })}\n\n`);

      console.log("Alle Varianten erfolgreich gestreamt");

      // Log Session Summary für alle 3 Varianten
      if (AI_PROVIDER === "chatgpt") {
        logSessionSummary("gpt-4o-mini");
      }

      res.end();
    } catch (error) {
      console.error("Fehler bei SSE /convert/all:", error.message);
      res.write(`data: ${JSON.stringify({ type: "error", message: error.message })}\n\n`);
      res.end();
    }
  } catch (error) {
    console.error("Fehler bei /convert/all Setup:", error.message);
    res.status(500).json({ error: `Fehler bei der Rezept-Umwandlung: ${error.message}` });
  }
});

// ============================================================================
// FOODDATA CENTRAL API - Nährstoff-Funktionen
// ============================================================================

/**
 * Normalisiert deutsche Zutatennamen (entfernt Klammern, Plurale, Adjektive, etc.)
 */
function normalizeIngredient(ingredient) {
  if (!ingredient || typeof ingredient !== 'string') {
    return '';
  }

  let normalized = ingredient
    // Entferne Klammern und deren Inhalt: "(s)", "(n)", "(TK)", etc.
    .replace(/\([^)]*\)/g, '')
    // Entferne Komma und alles danach: "Paprika, rote" → "Paprika"
    .replace(/,.*$/g, '')
    // Entferne Mengenangaben am Anfang: "2 EL", "500g", etc.
    .replace(/^\d+\s*(g|kg|ml|l|el|tl|esslöffel|teelöffel|stk|stück|prise|bund|zehe|zehen|dose|dosen|päckchen|packung)?\s*/gi, '')
    // Entferne Adjektive und Zubereitungsformen
    .replace(/\b(frisch|frische|frischer|frisches|gefroren|gefrorene|tiefgekühlt|tiefgekühlte|tk|getrocknet|getrocknete|gekocht|gekochte|roh|rohe|gegrillt|gegrillte|gebraten|gebratene|gerieben|geriebener|geriebene|gehackt|gehackte|edelsüß|edelsüße|rosenscharf|rosenscharfe)\b/gi, '')
    // Entferne Produktformen: "Filet", "Würfel", "Scheiben", "Schote", etc.
    .replace(/\b(filet|filets|brust|brüste|würfel|scheiben|stücke|stück|streifen|strips|nuggets|geschnetzelt|gehackt|granulat|pulver|schote|schoten|mark|paste)\b/gi, '')
    // Normalisiere Bindestriche und Schrägstriche zu Leerzeichen
    .replace(/[-\/]/g, ' ')
    // Entferne mehrfache Leerzeichen
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  // Pluralformen vereinheitlichen (nur wenn es Sinn macht)
  if (normalized.endsWith('zwiebeln')) normalized = 'zwiebel';
  else if (normalized.endsWith('kartoffeln')) normalized = 'kartoffel';
  else if (normalized.endsWith('tomaten')) normalized = 'tomate';
  else if (normalized.endsWith('paprikaschoten')) normalized = 'paprika';
  else if (normalized.endsWith('chilischoten')) normalized = 'chili';
  else if (normalized.endsWith('knoblauchzehen')) normalized = 'knoblauch';
  else if (normalized.endsWith('kichererbsen')) normalized = 'kichererbsen'; // Behalte so wie ist
  else if (normalized.endsWith('linsen')) normalized = 'linsen'; // Behalte so wie ist
  else if (normalized.length > 5 && normalized.endsWith('en')) {
    // Generische Plural-Entfernung nur bei längeren Wörtern
    normalized = normalized.slice(0, -2);
  }

  return normalized;
}

/**
 * Übersetzungs-Regelwerk: Deutsch → Englische Varianten (mehrere Versuche pro Zutat)
 */
const INGREDIENT_TRANSLATIONS = {
  // Fleisch & Geflügel
  'hähnchen': ['chicken breast', 'chicken breast raw', 'chicken'],
  'hähnchenbrustfilet': ['chicken breast', 'chicken breast raw', 'chicken'],
  'hähnchenbrust': ['chicken breast', 'chicken breast raw', 'chicken'],
  'huhn': ['chicken breast', 'chicken breast raw', 'chicken'],
  'hühnerbrustfilet': ['chicken breast', 'chicken breast raw', 'chicken'],
  'hühnerbrust': ['chicken breast', 'chicken breast raw', 'chicken'],
  'hühnerfleisch': ['chicken breast', 'chicken breast raw', 'chicken'],
  'putenbrust': ['turkey breast', 'turkey'],
  'hackfleisch': ['ground beef', 'minced beef'],
  'rind': ['beef', 'beef raw'],
  'rindfleisch': ['beef', 'beef raw'],
  'rindergulasch': ['beef', 'beef stew meat'],
  'schwein': ['pork', 'pork raw'],
  'schweinefleisch': ['pork', 'pork raw'],
  'schweinegulasch': ['pork', 'pork stew meat'],
  'bacon': ['bacon', 'bacon raw'],
  'speck': ['bacon', 'bacon raw'],
  
  // Fleischersatz
  'tofu': ['tofu fried', 'tofu'],
  'räuchertofu': ['smoked tofu', 'tofu fried'],
  'seitan': ['vital wheat gluten', 'wheat gluten', 'meat substitute'],
  'tempeh': ['tempeh', 'tempeh cooked'],
  'sojagranulat': ['textured vegetable protein', 'soy protein', 'tvp'],
  'sojahack': ['soy protein', 'textured soy protein', 'soy mince'],
  
  // Grundzutaten (meist übersprungen, aber falls doch gesucht)
  'wasser': ['water'],
  'salz': ['salt'],
  'pfeffer': ['pepper', 'black pepper'],
  'öl': ['oil'],
  
  // Grundzutaten (meist übersprungen, aber falls doch gesucht)
  'wasser': ['water'],
  'salz': ['salt'],
  'pfeffer': ['pepper', 'black pepper'],
  'öl': ['oil'],
  'jackfruit': ['jackfruit', 'jackfruit raw', 'jackfruit canned'],
  
  // Gemüse
  'paprika': ['bell pepper', 'sweet pepper', 'pepper'],
  'paprikaschote': ['bell pepper', 'bell peppers'],
  'zwiebel': ['onion', 'onion raw'],
  'knoblauch': ['garlic', 'garlic raw'],
  'tomate': ['tomato', 'tomato raw'],
  'tomatenmark': ['tomato paste', 'tomato product'],
  'chili': ['chili pepper', 'hot pepper'],
  'kartoffel': ['potato', 'potato raw'],
  'süßkartoffel': ['sweet potato', 'sweet potato raw'],
  'champignon': ['mushroom', 'mushroom raw'],
  'pilz': ['mushroom', 'mushroom raw'],
  'brokkoli': ['broccoli', 'broccoli raw'],
  'spinat': ['spinach', 'spinach raw'],
  'mais': ['fresh corn', 'sweet corn'],
  
  // Hülsenfrüchte
  'kidneybohnen': ['dark red kidney beans', 'kidney beans'],
  'kichererbsen': ['chickpeas'],
  'linsen': ['lentils'],
  
  // Milchprodukte
  'sahne': ['cream', 'heavy cream', 'whipping cream'],
  'kochsahne': ['heavy cream', 'cream'],
  'schmand': ['sour cream', 'creme fraiche'],
  'crème fraîche': ['creme fraiche', 'heavy cream'],
  'milch': ['milk', 'whole milk'],
  'joghurt': ['plain yogurt', 'yogurt'],
  'käse': ['cheese', 'cheddar cheese'],
  'hartkäse': ['grated cheese', 'hard cheese', 'parmesan cheese'],
  'parmesan': ['parmesan cheese'],
  'mozzarella': ['mozzarella cheese', 'mozzarella'],
  'sahneschmelzkäse': ['cream cheese'],
  
  // Grundzutaten
  'reis': ['rice', 'white rice'],
  'nudel': ['pasta', 'noodles'],
  'spaghetti': ['spaghetti', 'pasta'],
  
  // Gewürze & Sonstiges
  'paprikapulver': ['paprika', 'paprika powder'],
  'salz': ['salt'],
  'pfeffer': ['pepper', 'black pepper'],
  'öl': ['oil', 'vegetable oil'],
  'olivenöl': ['olive oil'],
  'butter': ['butter'],
  'mehl': ['flour', 'wheat flour'],
  'brühe': ['broth', 'stock'],
  'schwarzbier': ['beer', 'root beer'],
  'gemüsebrühe': ['vegetable broth', 'vegetable stock'],
};

/**
 * Übersetzt deutschen Zutatennamen in englische Varianten
 */
function getEnglishVariants(ingredient) {
  const normalized = normalizeIngredient(ingredient);
  
  if (!normalized) {
    console.log(`⚠️ Konnte nicht normalisieren: "${ingredient}"`);
    return [ingredient];
  }
  
  console.log(`🔧 Normalisiert: "${ingredient}" → "${normalized}"`);
  
  // Suche im Regelwerk
  if (INGREDIENT_TRANSLATIONS[normalized]) {
    const variants = INGREDIENT_TRANSLATIONS[normalized];
    console.log(`✅ Gefunden: ${variants.length} Variante(n) → [${variants.join(', ')}]`);
    return variants;
  }
  
  // Nicht gefunden - verwende normalisierten Namen
  console.log(`⚠️ Nicht im Regelwerk - verwende normalisierten Namen: "${normalized}"`);
  return [normalized];
}

/**
 * Sucht nach einer Zutat in der FoodData Central API
 * Probiert automatisch mehrere englische Varianten aus
 */
async function searchFoodDataIngredient(ingredient) {
  const variants = getEnglishVariants(ingredient);
  
  // Probiere alle Varianten durch
  for (let i = 0; i < variants.length; i++) {
    const variant = variants[i];
    const cacheKey = `fdc_search_${variant.toLowerCase()}`;
    
    // Cache-Check
    if (foodDataCache.has(cacheKey)) {
      console.log(`📦 Cache hit für Variante ${i + 1}: "${variant}"`);
      return foodDataCache.get(cacheKey);
    }

    console.log(`🔍 Versuche Variante ${i + 1}/${variants.length}: "${variant}"`);

    try {
      // Ohne dataType Parameter - API liefert alle Datentypen
      const url = `${FOODDATA_BASE_URL}/foods/search?api_key=${FOODDATA_API_KEY}&query=${encodeURIComponent(variant)}&pageSize=5`;
      console.log(`   🌐 URL: ${url.replace(FOODDATA_API_KEY, 'API_KEY_HIDDEN')}`);
      
      const response = await fetch(url);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error(`   ❌ API Fehler: ${response.status}`);
        console.error(`   📄 Response: ${errorText}`);
        console.error(`   🔑 API-Key gesetzt: ${FOODDATA_API_KEY ? 'JA' : 'NEIN'}`);
        console.error(`   🔑 API-Key Länge: ${FOODDATA_API_KEY ? FOODDATA_API_KEY.length : 0}`);
        // NICHT cachen bei API-Fehler - beim nächsten Versuch erneut probieren
        continue; // Probiere nächste Variante
      }

      const data = await response.json();
      
      if (!data.foods || data.foods.length === 0) {
        console.log(`   ❌ Keine Treffer`);
        // NICHT cachen bei fehlenden Treffern - beim nächsten Versuch erneut probieren
        continue; // Probiere nächste Variante
      }

      // Zeige Top 3 Treffer
      console.log(`   📊 ${data.foods.length} Treffer gefunden`);
      data.foods.slice(0, 3).forEach((f, idx) => {
        const nutrients = extractNutrients(f);
        console.log(`      ${idx + 1}. ${f.description}`);
        console.log(`         P:${nutrients.protein.toFixed(1)}g, Fe:${nutrients.iron.toFixed(2)}mg, Fb:${nutrients.fiber.toFixed(1)}g`);
      });

      const food = data.foods[0];
      console.log(`   ✅ Gewählt: ${food.description}`);
      
      // Cache das Ergebnis
      foodDataCache.set(cacheKey, food);
      return food;
      
    } catch (error) {
      console.error(`   ❌ Fehler: ${error.message}`);
      continue; // Probiere nächste Variante
    }
  }
  
  // Keine Variante hat funktioniert
  console.log(`❌ ${ingredient} - Keine der ${variants.length} Variante(n) gefunden`);
  return null;
}

/**
 * Extrahiert Nährstoffe aus einem FoodData Datensatz
 * @param {Object} foodData - FoodData Datensatz
 * @returns {Object} - { protein, iron, fiber } in g/mg pro 100g
 */
function extractNutrients(foodData) {
  const nutrients = {
    protein: 0,  // g pro 100g
    iron: 0,     // mg pro 100g
    fiber: 0     // g pro 100g
  };

  if (!foodData || !foodData.foodNutrients) {
    console.log(`⚠️ extractNutrients: Keine foodNutrients vorhanden`);
    return nutrients;
  }

  foodData.foodNutrients.forEach(nutrient => {
    const nutrientId = nutrient.nutrientId || nutrient.nutrient?.id;
    const value = nutrient.value || 0;

    switch (nutrientId) {
      case NUTRIENT_IDS.PROTEIN:
        nutrients.protein = value;
        break;
      case NUTRIENT_IDS.IRON:
        nutrients.iron = value;
        break;
      case NUTRIENT_IDS.FIBER:
        nutrients.fiber = value;
        break;
    }
  });

  return nutrients;
}

/**
 * Parst Mengenangaben aus Text und konvertiert in Gramm
 * @param {string} amountStr - Mengenangabe als String (z.B. "2 Dosen", "500g", "2")
 * @param {string} ingredientName - Name der Zutat für Kontext
 * @returns {number} - Menge in Gramm
 */
function parseIngredientAmount(amountStr, ingredientName = '') {
  if (!amountStr) return 0;
  
  const str = String(amountStr).toLowerCase().trim();
  
  // Extrahiere Zahl
  const numMatch = str.match(/(\d+(?:[.,]\d+)?)/);
  if (!numMatch) return 0;
  
  const num = parseFloat(numMatch[1].replace(',', '.'));
  
  // Prüfe auf spezielle Einheiten und konvertiere
  if (str.includes('dose') || str.includes('dosen')) {
    // 1 Dose = ca. 240g Abtropfgewicht (Standard für Bohnen, Kichererbsen, etc.)
    return num * 240;
  }
  if (str.includes('kg')) {
    return num * 1000;
  }
  if (str.includes('g') && !str.includes('kg')) {
    return num;
  }
  if (str.includes('ml') || str.includes('l')) {
    // Flüssigkeiten: 1ml ≈ 1g (Näherung)
    return str.includes('l') && !str.includes('ml') ? num * 1000 : num;
  }
  if (str.includes('el') || str.includes('esslöffel')) {
    // 1 EL ≈ 15g (Durchschnitt)
    return num * 15;
  }
  if (str.includes('tl') || str.includes('teelöffel')) {
    // 1 TL ≈ 5g (Durchschnitt)
    return num * 5;
  }
  if (str.includes('prise')) {
    return num * 1; // 1 Prise ≈ 1g
  }
  
  // Wenn nur eine Zahl ohne Einheit: vermutlich Gramm
  // Aber bei sehr kleinen Zahlen könnte es Stückzahl sein
  if (num < 10 && (ingredientName.toLowerCase().includes('dose') || 
                   ingredientName.toLowerCase().includes('zwiebel') ||
                   ingredientName.toLowerCase().includes('zehe'))) {
    // Vermutlich Stückzahl - schätze Gewicht
    if (ingredientName.toLowerCase().includes('dose')) return num * 240;
    if (ingredientName.toLowerCase().includes('zwiebel')) return num * 100;
    if (ingredientName.toLowerCase().includes('zehe')) return num * 5;
  }
  
  // Standard: Nimm die Zahl als Gramm
  return num;
}

/**
 * Berechnet Nährstoffe für eine Liste von Zutaten
 * @param {Array} ingredients - Array von { name, amount } (amount in Gramm)
 * @param {number} servings - Anzahl der Portionen (optional, default: 1)
 * @returns {Promise<Object>} - { protein, iron, fiber, totalProtein, totalIron, totalFiber }
 */
async function calculateNutrition(ingredients, servings = 1) {
  const totals = { protein: 0, iron: 0, fiber: 0 };

  console.log(`\n🔬 Nährstoffberechnung für ${servings} Portion(en):`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

  for (const ingredient of ingredients) {
    // Überspringe Zutaten auf der Blacklist
    const normalized = normalizeIngredient(ingredient.name);
    if (NUTRITION_BLACKLIST.has(normalized)) {
      console.log(`\n⏭️  Überspringe "${ingredient.name}" (keine relevanten Nährstoffe)`);
      continue;
    }
    
    // Parse die Menge intelligent (konvertiert "2 Dosen" → 480g, etc.)
    const amountInGrams = parseIngredientAmount(ingredient.amount, ingredient.name);
    
    console.log(`\n🔎 Verarbeite Zutat: "${ingredient.name}" (${ingredient.amount} → ${amountInGrams}g)`);
    const foodData = await searchFoodDataIngredient(ingredient.name);
    
    if (!foodData) {
      console.log(`❌ ${ingredient.name} - Keine Nährstoffdaten gefunden`);
      continue;
    }
    
    console.log(`✅ FoodData erhalten für "${ingredient.name}"`);
    console.log(`   → fdcId: ${foodData.fdcId}`);
    console.log(`   → description: ${foodData.description}`);
    console.log(`   → foodNutrients: ${foodData.foodNutrients ? foodData.foodNutrients.length + ' Einträge' : 'KEINE'}`);
    
    if (foodData.foodNutrients) {
      console.log(`   → Nährstoff-IDs gefunden:`);
      foodData.foodNutrients.slice(0, 5).forEach(n => {
        const id = n.nutrientId || n.nutrient?.id;
        console.log(`      - ${id}: ${n.nutrientName || n.nutrient?.name} = ${n.value}`);
      });
    }

    const nutrients = extractNutrients(foodData);
    
    console.log(`\n📋 ${ingredient.name}`);
    console.log(`   Menge im Rezept: ${amountInGrams}g`);
    console.log(`   Nährstoffe pro 100g:`);
    console.log(`      Protein: ${nutrients.protein.toFixed(1)}g`);
    console.log(`      Eisen: ${nutrients.iron.toFixed(2)}mg`);
    console.log(`      Ballaststoffe: ${nutrients.fiber.toFixed(1)}g`);
    
    // Umrechnung von "pro 100g" auf die tatsächliche Menge
    const factor = amountInGrams / 100;
    const ingredientProtein = nutrients.protein * factor;
    const ingredientIron = nutrients.iron * factor;
    const ingredientFiber = nutrients.fiber * factor;
    
    console.log(`   Nährstoffe für ${amountInGrams}g:`);
    console.log(`      Protein: ${ingredientProtein.toFixed(1)}g`);
    console.log(`      Eisen: ${ingredientIron.toFixed(2)}mg`);
    console.log(`      Ballaststoffe: ${ingredientFiber.toFixed(1)}g`);
    
    totals.protein += ingredientProtein;
    totals.iron += ingredientIron;
    totals.fiber += ingredientFiber;
  }

  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`📊 GESAMT (für das ganze Rezept):`);
  console.log(`   Protein: ${totals.protein.toFixed(1)}g`);
  console.log(`   Eisen: ${totals.iron.toFixed(2)}mg`);
  console.log(`   Ballaststoffe: ${totals.fiber.toFixed(1)}g`);

  // Berechne pro Portion
  const perServing = {
    protein: totals.protein / servings,
    iron: totals.iron / servings,
    fiber: totals.fiber / servings
  };

  console.log(`\n🍽️ PRO PORTION (${servings} Portion${servings > 1 ? 'en' : ''}):`);
  console.log(`   Protein: ${perServing.protein.toFixed(1)}g`);
  console.log(`   Eisen: ${perServing.iron.toFixed(2)}mg`);
  console.log(`   Ballaststoffe: ${perServing.fiber.toFixed(1)}g`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

  // Runde Ergebnisse (pro Portion)
  return {
    protein: Math.round(perServing.protein * 10) / 10,
    iron: Math.round(perServing.iron * 100) / 100,
    fiber: Math.round(perServing.fiber * 10) / 10,
    // Auch Gesamtwerte zurückgeben für Debugging
    totalProtein: Math.round(totals.protein * 10) / 10,
    totalIron: Math.round(totals.iron * 100) / 100,
    totalFiber: Math.round(totals.fiber * 10) / 10
  };
}

/**
 * Endpoint: Nährstoffvergleich für Original vs. Vegetarisch
 */
app.post("/api/nutrition/compare", async (req, res) => {
  try {
    const { originalIngredients, vegetarianIngredients, servings = 4 } = req.body;

    if (!originalIngredients || !vegetarianIngredients) {
      return res.status(400).json({ 
        error: "originalIngredients und vegetarianIngredients sind erforderlich" 
      });
    }

    console.log("\n\n🥗 ═══════════════════════════════════════════════════");
    console.log("   NÄHRSTOFFVERGLEICH GESTARTET");
    console.log("═══════════════════════════════════════════════════");
    console.log(`Portionen: ${servings}`);
    console.log(`Original Zutaten (${originalIngredients.length}): ${originalIngredients.map(i => i.name).join(", ")}`);
    console.log(`Vegetarische Zutaten (${vegetarianIngredients.length}): ${vegetarianIngredients.map(i => i.name).join(", ")}`);

    console.log("\n\n🥩 ═══ ORIGINAL-REZEPT ═══");
    const originalNutrition = await calculateNutrition(originalIngredients, servings);

    console.log("\n\n🌱 ═══ VEGETARISCHES REZEPT ═══");
    const vegetarianNutrition = await calculateNutrition(vegetarianIngredients, servings);

    console.log("\n\n📊 ═══════════════════════════════════════════════════");
    console.log("   VERGLEICH PRO PORTION");
    console.log("═══════════════════════════════════════════════════");
    console.log(`Original:     Protein=${originalNutrition.protein}g, Eisen=${originalNutrition.iron}mg, Ballaststoffe=${originalNutrition.fiber}g`);
    console.log(`Vegetarisch:  Protein=${vegetarianNutrition.protein}g, Eisen=${vegetarianNutrition.iron}mg, Ballaststoffe=${vegetarianNutrition.fiber}g`);
    console.log(`Differenz:    Protein=${(vegetarianNutrition.protein - originalNutrition.protein).toFixed(1)}g, Eisen=${(vegetarianNutrition.iron - originalNutrition.iron).toFixed(2)}mg, Ballaststoffe=${(vegetarianNutrition.fiber - originalNutrition.fiber).toFixed(1)}g`);
    console.log("═══════════════════════════════════════════════════\n\n");

    res.json({
      original: {
        protein: originalNutrition.protein,
        iron: originalNutrition.iron,
        fiber: originalNutrition.fiber
      },
      vegetarian: {
        protein: vegetarianNutrition.protein,
        iron: vegetarianNutrition.iron,
        fiber: vegetarianNutrition.fiber
      },
      servings
    });

  } catch (error) {
    console.error("❌ Fehler beim Nährstoffvergleich:", error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Endpoint: Nährstoffe für ein einzelnes Rezept berechnen (für Varianten-Wechsel)
 */
app.post("/api/nutrition/calculate", async (req, res) => {
  try {
    const { ingredients, servings = 4 } = req.body;

    if (!ingredients || !Array.isArray(ingredients)) {
      return res.status(400).json({ 
        error: "ingredients (Array) ist erforderlich" 
      });
    }

    console.log("\n\n🧮 ═══════════════════════════════════════════════════");
    console.log("   EINZELNE NÄHRSTOFFBERECHNUNG");
    console.log("═══════════════════════════════════════════════════");
    console.log(`Portionen: ${servings}`);
    console.log(`Zutaten (${ingredients.length}): ${ingredients.map(i => i.name).join(", ")}`);

    const nutrition = await calculateNutrition(ingredients, servings);

    console.log("\n📊 Ergebnis:");
    console.log(`   Protein: ${nutrition.protein}g`);
    console.log(`   Eisen: ${nutrition.iron}mg`);
    console.log(`   Ballaststoffe: ${nutrition.fiber}g`);
    console.log("═══════════════════════════════════════════════════\n\n");

    res.json({
      nutrition: {
        protein: nutrition.protein,
        iron: nutrition.iron,
        fiber: nutrition.fiber
      },
      servings
    });

  } catch (error) {
    console.error("❌ Fehler bei Nährstoffberechnung:", error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server läuft auf http://0.0.0.0:${PORT}`);
});
