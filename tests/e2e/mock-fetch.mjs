// Loaded into the test server only. Replaces the AI and dictionary services; everything else goes through.
const real = globalThis.fetch;
const gemini = (text) => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] });

globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (url.includes("api.groq.com/openai/v1/models")) return new Response("{}", { status: /refused/.test(init.headers.Authorization) ? 401 : 200 });
  if (url.includes("generativelanguage.googleapis.com")) {
    if (!init.body) return new Response("{}");
    const prompt = JSON.parse(init.body).contents[0].parts[0].text;
    if (prompt.startsWith("Word:")) return gemini(JSON.stringify({ translation: "ترجمہ", explanation: prompt.includes("<explain") ? "Mock explanation" : "" }));
    const text = prompt.match(/<<<BEGIN\n([\s\S]*)\nEND>>>/)[1];
    return gemini(text.startsWith("<") ? text.replace(/>([^<]+)</g, ">Translated: $1<") : `Translated ${text}`);
  }
  if (url.includes("api.dictionaryapi.dev")) {
    if (/unfindable$/.test(url)) return new Response("{}", { status: 404 });
    return Response.json([{ meanings: [{ partOfSpeech: "noun", definitions: [{ definition: "Mock definition" }] }] }]);
  }
  if (url.includes("wiktionary.org")) return /unfindable$/.test(url) ? new Response("{}", { status: 404 }) : Response.json({ ur: [{ partOfSpeech: "Noun", definitions: [{ definition: "<b>mock</b> Urdu definition" }] }] });
  return real(input, init);
};
