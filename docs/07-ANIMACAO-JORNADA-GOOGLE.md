# 07 — Especificação da animação: ficha do Google

## Localização na base
A cena está em `js/story.js`, função `drawMap(g, p)`. A ficha atual é simples e mostra “Sua empresa”, estrelas e “Aberto agora”. A jornada é desenhada em Canvas e controlada pelo progresso do scroll.

## Objetivo da melhoria
Transformar o pop-up em uma representação demonstrativa mais convincente de uma ficha de empresa encontrada no Google, explicando visualmente como uma empresa pode ser descoberta. A cena deve pertencer à narrativa da Fóton e manter continuidade com o restante da jornada.

## Direção da cena
1. Busca: a consulta aparece no contexto do mapa.
2. Descoberta: o mapa guia o olhar até um estabelecimento.
3. Marcador: o pin recebe destaque e uma onda luminosa discreta.
4. Ficha: cartão surge com expansão suave e hierarquia clara.
5. Informação: exibir nome demonstrativo, categoria, avaliação apenas ilustrativa, status apenas demonstrativo e ações visuais como rota, ligar e site.
6. Conexão: a luz/fóton retoma o fluxo para a próxima etapa da jornada.

## Regras de veracidade e marca
- Não usar nome, avaliação, endereço, horário ou telefone de uma empresa real sem autorização/dados confirmados.
- Usar rótulo ou contexto visual que deixe claro que é uma simulação/demonstração.
- Não reproduzir interface oficial pixel a pixel nem sugerir parceria ou endosso do Google.
- Não inventar avaliações reais. Se usar estrelas, identificar como exemplo ilustrativo ou evitar nota numérica.
- Não transformar o cartão em anúncio de uma empresa específica sem decisão do usuário.

## Regras de movimento
- A animação deve ser função determinística do progresso `p`, sem timers independentes.
- Deve funcionar ao rolar para frente e para trás.
- Entrada/saída suave, sem piscadas ou saltos.
- Texto legível em telas pequenas; reduzir conteúdo ou escala com breakpoint lógico.
- Canvas deve manter nitidez em DPR apropriado sem custo exagerado.
- Respeitar `prefers-reduced-motion`; oferecer estado estático equivalente.
- Preservar o restante da jornada e a sincronização com as próximas cenas.

## Aceite específico
- Cartão visualmente mais rico e legível que o atual.
- Nenhum dado fictício apresentado como real.
- Nenhum logo oficial usado indevidamente.
- Nenhuma regressão nas demais etapas da animação.
- Testado em desktop e mobile, scroll para frente e para trás e redução de movimento.
