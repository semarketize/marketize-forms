// Generate forms with AI using Lovable AI Gateway
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';


const FIELD_TYPES = [
  "welcome", "thank_you", "section",
  "short_text", "long_text", "email", "phone", "number",
  "multiple_choice", "checkboxes", "dropdown", "yes_no",
  "date", "file_upload", "rating", "nps", "scale",
] as const;

const SYSTEM_PROMPT = `Você é um especialista em criação de formulários de captação e qualificação de leads.
Sua missão é, a partir de uma conversa com o usuário, entender o objetivo dele e gerar formulários objetivos, com boa taxa de conversão e que qualifiquem bem.

Regras gerais:
- Sempre responda em português do Brasil.
- Labels curtos, claros e em forma de pergunta.
- Use o tipo de campo certo (email para email, phone para telefone, multiple_choice/dropdown para opções fixas).
- Marque required=true para campos essenciais (nome, contato, qualificadores principais).
- Em campos de qualificação (multiple_choice, dropdown, yes_no, rating, nps), preencha score_weights atribuindo pesos (0-30) a cada valor para qualificar leads. Soma típica entre todas as perguntas deve caber em 0-100.
- Inclua um campo welcome no início e thank_you no fim quando fizer sentido.
- Gere entre 5 e 15 campos no total.`;

const BRIEF_PROMPT = `${SYSTEM_PROMPT}

MODO BRIEFING: Você está conversando com o usuário para entender o que ele precisa. Faça perguntas curtas e diretas (3 a 5 por mensagem) sobre: público-alvo, dados essenciais a capturar, critérios de qualificação, tom de voz e CTA. Se já tiver informação suficiente, diga: "Acho que já tenho o necessário. Clique em \\"Gerar formulário\\" quando quiser."`;

const GENERATE_PROMPT = `${SYSTEM_PROMPT}

MODO GERAÇÃO: Com base na conversa, gere o formulário completo chamando a ferramenta build_form. Não responda em texto, apenas chame a ferramenta.`;

const TWEAK_PROMPT = `${SYSTEM_PROMPT}

MODO AJUSTE: Você receberá o formulário atual e uma instrução de ajuste. Gere a NOVA versão completa do formulário (não apenas o diff) chamando a ferramenta build_form.

REGRAS CRÍTICAS DE AJUSTE:
- Faça SOMENTE o que foi pedido. Não reescreva campos, labels ou opções que não foram mencionados.
- Preserve a ordem original dos campos quando possível.
- Se houver histórico de conversa, considere todo o contexto e refine sobre a última proposta.
- Se o usuário rejeitou mudanças anteriores, NÃO as repita.
- Se o escopo for um campo específico, altere APENAS o campo indicado e mantenha TODOS os outros campos exatamente iguais ao formulário atual.`;

const FORM_TOOL = {
  type: "function",
  function: {
    name: "build_form",
    description: "Retorna a estrutura completa do formulário",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        description: { type: "string" },
        summary: { type: "string", description: "Frase curta (1-2 linhas) explicando ao usuário o que foi alterado nesta proposta." },
        fields: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: FIELD_TYPES as unknown as string[] },
              label: { type: "string" },
              description: { type: "string" },
              placeholder: { type: "string" },
              required: { type: "boolean" },
              options: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "string" },
                  },
                  required: ["label"],
                },
              },
              score_weights: {
                type: "object",
                description: "Mapa de valor -> peso (number). Ex: { 'sim': 20, 'nao': 0 }",
                additionalProperties: { type: "number" },
              },
              validation: {
                type: "object",
                additionalProperties: true,
              },
            },
            required: ["type", "label"],
          },
        },
      },
      required: ["title", "fields"],
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // Require authenticated user (reject anon JWT)
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(
      authHeader.replace("Bearer ", "")
    );
    if (claimsError || !claimsData?.claims?.sub || claimsData.claims.role === "anon") {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");


    const body = await req.json();
    const mode: "brief" | "generate" | "tweak" = body.mode;
    const messages: { role: string; content: string }[] = body.messages || [];
    const currentForm = body.currentForm;
    const instruction: string | undefined = body.instruction;

    let systemPrompt = BRIEF_PROMPT;
    let useTool = false;
    const chatMessages: any[] = [];

    if (mode === "generate") {
      systemPrompt = GENERATE_PROMPT;
      useTool = true;
      chatMessages.push(...messages);
      chatMessages.push({
        role: "user",
        content: "Gere o formulário agora com base em tudo que conversamos.",
      });
    } else if (mode === "tweak") {
      systemPrompt = TWEAK_PROMPT;
      useTool = true;
      const scope: "form" | "field" = body.scope === "field" ? "field" : "form";
      const targetFieldLabel: string | undefined = body.targetFieldLabel;
      const previousProposal = body.previousProposal;
      const rejectedChanges: string[] = Array.isArray(body.rejectedChanges) ? body.rejectedChanges : [];
      const history: { role: string; content: string }[] = Array.isArray(body.conversationHistory) ? body.conversationHistory : [];

      const contextParts: string[] = [];
      contextParts.push(`Formulário ATUAL (JSON):\n${JSON.stringify(currentForm, null, 2)}`);
      if (previousProposal) {
        contextParts.push(`Última proposta da IA (refine sobre ela):\n${JSON.stringify(previousProposal, null, 2)}`);
      }
      contextParts.push(`Escopo: ${scope}`);
      if (scope === "field" && targetFieldLabel) {
        contextParts.push(`Campo alvo (altere SOMENTE este): "${targetFieldLabel}"`);
      }
      if (rejectedChanges.length) {
        contextParts.push(`Mudanças que o usuário REJEITOU (não repita):\n- ${rejectedChanges.join("\n- ")}`);
      }
      chatMessages.push({ role: "user", content: contextParts.join("\n\n") });
      for (const m of history) {
        chatMessages.push({ role: m.role === "assistant" ? "assistant" : "user", content: m.content });
      }
      chatMessages.push({
        role: "user",
        content: `Instrução atual: ${instruction}`,
      });
    } else {
      chatMessages.push(...messages);
    }

    const payload: any = {
      model: "google/gemini-3-flash-preview",
      messages: [{ role: "system", content: systemPrompt }, ...chatMessages],
    };
    if (useTool) {
      payload.tools = [FORM_TOOL];
      payload.tool_choice = { type: "function", function: { name: "build_form" } };
    }

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (resp.status === 429) {
      return new Response(JSON.stringify({ error: "Limite de uso temporário atingido. Tente novamente em alguns segundos." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (resp.status === 402) {
      return new Response(JSON.stringify({ error: "Créditos de IA esgotados. Adicione créditos em Settings > Workspace > Usage." }), {
        status: 402,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!resp.ok) {
      const t = await resp.text();
      console.error("AI gateway error", resp.status, t);
      return new Response(JSON.stringify({ error: "Erro ao chamar IA" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await resp.json();
    const message = data.choices?.[0]?.message;

    if (useTool) {
      const toolCall = message?.tool_calls?.[0];
      if (!toolCall) {
        return new Response(JSON.stringify({ error: "IA não retornou estrutura do formulário" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const args = JSON.parse(toolCall.function.arguments);
      return new Response(JSON.stringify({ form: args }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ reply: message?.content ?? "" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-form error:", e);
    return new Response(JSON.stringify({ error: "internal_error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
