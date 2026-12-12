export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }
    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }

    try {
      const { imageBase64, mimeType } = await request.json();
      if (!imageBase64) {
        return new Response(JSON.stringify({ error: "Нет изображения" }), {
          status: 400,
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }
      if (!env.GEMINI_API_KEY) {
        return new Response(JSON.stringify({ error: "Не задан GEMINI_API_KEY" }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }

      const prompt = [
        "Ты помощник дневника питания. Посмотри на фото еды и оцени её максимально реалистично.",
        "Верни ТОЛЬКО JSON-объект со следующими полями:",
        '{"name":"короткое название блюда на русском","portion_g":число,"kcal":число,"protein":число,"fat":число,"carbs":число,"ingredients":"основные ингредиенты через запятую","note":"краткое пояснение, например: оценка порции на тарелке"}',
        "Значения kcal, protein, fat, carbs указывай для всей видимой порции (portion_g). Если на фото не еда, верни name: 'Не удалось распознать еду' и нули."
      ].join(" ");

      const res = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY
          },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType || "image/jpeg", data: imageBase64 } }
              ]
            }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2
            }
          })
        }
      );

      const data = await res.json();
      if (!res.ok) {
        return new Response(JSON.stringify({ error: data.error?.message || "Ошибка Gemini API" }), {
          status: res.status,
          headers: { ...cors, "Content-Type": "application/json" }
        });
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(text);
      return new Response(JSON.stringify(parsed), {
        headers: { ...cors, "Content-Type": "application/json" }
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message || "Ошибка сервера" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" }
      });
    }
  }
};
