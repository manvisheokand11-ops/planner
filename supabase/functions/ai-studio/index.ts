// Supabase Edge Function: AI Content Ideas Generator
// Never expose AI keys to the client. Configure GEMINI_API_KEY or OPENAI_API_KEY via:
//   supabase secrets set GEMINI_API_KEY=...
//   supabase secrets set OPENAI_API_KEY=...

import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const openaiKey = Deno.env.get('OPENAI_API_KEY');

    if (!geminiKey && !openaiKey) {
      return new Response(
        JSON.stringify({
          configured: false,
          error:
            'AI API key is not configured on the backend. Set GEMINI_API_KEY or OPENAI_API_KEY in Supabase Edge Function secrets to enable AI Content Ideas.',
        }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const body = await req.json();
    const { topic, platform = 'instagram', count = 8, companyProfile } = body;
    const ideaCount = Math.min(10, Math.max(5, Number(count) || 8));
    const cp = companyProfile || { name: 'Company', industry: 'General' };

    const complianceSection =
      Array.isArray(cp.complianceRules) && cp.complianceRules.length > 0
        ? `\nMANDATORY RULES:\n${cp.complianceRules.map((r: string) => `- ${r}`).join('\n')}`
        : '';

    const systemPrompt = `You are a practical social media content strategist for "${cp.name}".
Industry: ${cp.industry}
Location: ${cp.location || 'Not specified'}
Business Description: ${cp.description || 'Not specified'}
Services: ${(cp.services || []).join(', ') || 'Not specified'}
Content Focus: ${(cp.contentFocus || []).join(', ') || 'Not specified'}
Target Audience: ${cp.targetAudience || 'Not specified'}
Preferred Tone: ${cp.tone || 'Professional and trustworthy'}${complianceSection}

Return ONLY valid JSON with this exact shape (no markdown fences):
{"ideas":[{"title":"Short clear post title","description":"Practical post idea and angle tailored to the platform and company","format":"Carousel | Reel | Single Image | Story | Text Post"}]}`;

    const userPrompt = `Generate ${ideaCount} practical ${platform} social media post ideas for ${cp.name}.
Topic / Request: ${topic || 'General relevant social media post ideas for this business'}`;

    let rawText = '';

    if (geminiKey) {
      const geminiModels = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
      let lastError = 'Gemini API request failed';

      for (const model of geminiModels) {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiKey,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );
        const data = await response.json();
        if (response.ok) {
          rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{"ideas":[]}';
          lastError = '';
          break;
        }
        lastError = data.error?.message || lastError;
        if (!/high demand|overloaded|429|503|quota|unavailable/i.test(lastError)) {
          break;
        }
      }

      if (lastError) {
        throw new Error(lastError);
      }
    } else if (openaiKey) {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || 'OpenAI API request failed');
      }
      rawText = data.choices?.[0]?.message?.content ?? '{"ideas":[]}';
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned);
    const ideas = Array.isArray(parsed.ideas) ? parsed.ideas : [];

    return new Response(JSON.stringify({ configured: true, ideas }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        configured: true,
        error: error instanceof Error ? error.message : 'Unexpected server error',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
