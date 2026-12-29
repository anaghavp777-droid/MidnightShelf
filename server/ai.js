// 
// Backend route for the AI librarian. The API key stays on the server.
module.exports = (app) => {
  app.post('/ai', async (req, res) => {
    const question = String(req.body?.question || '').trim().slice(0, 500);
    const reading = String(req.body?.reading || '').slice(0, 200);
    const shelf = String(req.body?.shelf || '').slice(0, 2000);

    if (!question) {
      return res.status(400).json({ error: 'Ask a question first.' });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: 'The server has no API key.' });
    }

    try {
      const r = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text:
                    'You are the librarian of a horror, detective and psychological fiction app. ' +
                    'Answer briefly in plain text. Recommend from the shelf when you can. ' +
                    'Never reveal endings or twists unless the reader clearly asks. ' +
                    `Shelf: ${shelf}. Currently reading: ${reading || 'nothing'}.`,
                },
              ],
            },
            contents: [{ role: 'user', parts: [{ text: question }] }],
            generationConfig: { maxOutputTokens: 2000 },
          }),
        }
      );

      const data = await r.json();
      if (!r.ok) {
        console.error('Gemini API error:', JSON.stringify(data, null, 2));
        return res.status(502).json({ error: data.error?.message || 'AI request failed.' });
      }

      const parts = data.candidates?.[0]?.content?.parts || [];
      const answer = parts.map((p) => p.text || '').join('').trim();
      res.json({ answer: answer || 'No answer. Try another question.' });
    } catch (e) {
      console.error('Server error:', e);
      res.status(502).json({ error: e.message });
    }
  });
};