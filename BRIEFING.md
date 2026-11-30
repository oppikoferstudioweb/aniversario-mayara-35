# Briefing Oficial — Convite Digital "Mayara 35"

**Projeto:** Convite digital interativo de aniversário (35 anos da Mayara)  
**Pasta dedicada:** `C:\Users\walla\OneDrive\Documentos\Projetos Web\aniversario-mayara`  
**Comemoração:** Sábado, **19/12/2026**, a partir das **19h** *(horário sujeito a ajuste após confirmação da reserva)*  
**Aniversário oficial:** Quarta-feira, **23/12/2026**

---

## 1. Direção Visual & Identidade (100% a cara da Mayara)

> **Regra de ouro:** o convite **não** deve parecer um cardápio de pizzaria nem um convite de casamento. Precisa ser um **convite de aniversário adulto de 35 anos, exclusivo, contemporâneo e com a personalidade da Mayara**.

- **Conceito recomendado — "Botânico Editorial Contemporâneo":**
  - **Paleta:** base clara sofisticada (papel creme/linho suave `#F8F6F1`), **tons de verde** que ela ama (verde-sálvia, verde-oliva profundo e toques de verde-botânico `#2F4F3E` / `#5F7A6A`), tipografia escura em grafite quente (`#1E2421`) e pequenos acentos dourados/terracota sutis.
  - **Elemento afetivo:** ilustrações botânicas delicadas da flor favorita dela *(confirmar com Wallace: **Lírio-da-Paz**, **Mini Copo-de-Leite / Calla** ou **Antúrio branco**)* em traço fino editorial — sem excessos.
  - **Tipografia:** serifada editorial contemporânea para o nome e o "35" (ex.: *Cormorant Garamond* ou *Fraunces*) combinada com sans-serif limpa (*Plus Jakarta Sans* ou *DM Sans*).
  - **Formato:** **página única** (sem envelope de casamento), com entrada animada suave (~1s) revelando a foto principal dela e a data logo na primeira tela.
  - **Exploração visual na próxima conversa:** antes de codificar tudo, podemos apresentar **2 variações rápidas de direção visual** dentro dessa paleta verde botânica (uma mais *Editorial Limpa* e outra mais *Afetiva com Polaroids*) para o Wallace escolher olhando!

---

## 2. Nível de Surpresa (Ponto Crítico)

- A Mayara **sabe** que haverá comemoração no dia **19/12**, mas **NÃO sabe o local (Jullia Pizzaria)** e **NÃO sabe que este convite especial foi criado**.
- **Ações no projeto:**
  - Incluir um **aviso elegante e bem visível** logo abaixo da capa ou na seção do local: *"Psiu! A Mayara já sabe da data, mas o local e este convite são surpresa — por favor, não encaminhe este link para ela."*
  - Configurar `<meta name="robots" content="noindex, nofollow">` para que a página nunca apareça em buscas do Google.
  - Na prévia Open Graph do WhatsApp (`1200×630`), usar título discreto e bonito (ex.: *"Mayara · 35 Anos — Convite Especial"*), sem escancarar o nome da pizzaria na capa de prévia caso ela veja de relance no celular de alguém.

---

## 3. Dados Confirmados do Evento & Local

- **Local:** **Jullia Pizzaria — Village de France** (`@julliapizzaria`)
- **Endereço:** Rua Soror Angélica, 67 – Vila Ester, São Paulo – SP | CEP 02452-060
- **Telefone da casa:** (11) 2959-5077 / (11) 91000-0606
- **Reservas oficiais:** `jullia.com.br/reserva`
- **Horário de funcionamento (sábados):** 18h à 00h
- **Horário do encontro:** **19h** *(a confirmar após reserva)*
- **Formato de consumo:** serviço **à la carte** (sem rodízio; cada convidado/família escolhe livremente do cardápio da casa).
- **Foto do local:** podemos incluir 1 foto charmosa do ambiente/fachada da Jullia Pizzaria na seção de localização para ambientar os convidados.
- **Presentes / Pix:** **NÃO incluir** lista de presentes nem chave Pix.
- **Acompanhantes e crianças:** **100% bem-vindos!**

---

## 4. Estrutura da Página (Mobile-First)

1. **Capa (Hero)** — Foto principal da Mayara em destaque, título *"Mayara · 35"*, subtítulo carinhoso, data (`Sáb · 19 Dez · 19h`) e botão direto *"Confirmar Presença"*.
2. **Aviso de Surpresa** — Faixa delicada lembrando os amigos de manterem o local e o convite em segredo.
3. **Contagem Regressiva** — Contador ao vivo (dias, horas, minutos e segundos) até `19/12/2026 19:00`.
4. **Mensagem do Convite** — Texto curto, caloroso e natural escrito pelo Wallace convidando os amigos para celebrar os 35 anos dela.
5. **Local, Rotas & Agenda** — Card da **Jullia Pizzaria** (com foto do ambiente + endereço completo + info de consumo à la carte e reserva no nome do Wallace):
   - **Rotas em 1 clique:** **Google Maps**, **Waze** e **Apple Maps** (com destaque automático no Apple Maps para quem abrir no iPhone).
   - **Salvar na Agenda:** botão **Calendário do iPhone / Outlook (`.ics`)** gerado na hora (com lembretes 1 dia antes e 2h antes) + botão **Google Agenda**.
6. **Galeria Afetiva (3 fotos)** — 3 fotos especiais da Mayara em molduras editoriais / polaroids limpas com zoom ao tocar.
7. **Confirmação de Presença (RSVP → Google Sheets)** — Formulário rápido integrado via Google Apps Script:
   - Nome do convidado
   - Presença (`Vou comemorar!` / `Infelizmente não conseguirei ir`)
   - Quantidade de **adultos** e **crianças** (para contagem exata de lugares/cadeirinhas na pizzaria) + nomes dos acompanhantes
   - Recado opcional para a Mayara
   - Opção de alterar resposta depois no mesmo celular + recusa cordial sem constrangimento.
8. **Mural "Recados para a Mayara"** — Exibe as mensagens enviadas pelos amigos (salvas numa aba da mesma planilha, com moderação simples pelo Wallace). No dia **23/12**, vira um presente afetivo extra (podemos até gerar um PDF bonito com todos os recados).
9. **Rodapé** — Assinatura afetiva + botão de WhatsApp direto para tirar dúvidas com o Wallace.

---

## 5. Estratégia Recomendada de Reserva + Prazo de RSVP

Como **sábado 19/12** é o último sábado antes do Natal (altíssima procura em SP):

1. **Reservar hoje (30/11) pela manhã** em `jullia.com.br/reserva` ou pelo `(11) 2959-5077` já para a **estimativa cheia de convidados** (ex.: 80% a 100% da lista). Em dezembro, **reduzir** lugares depois é tranquilo; tentar **aumentar** na semana da festa costuma ser impossível.
2. **Confirmar com a Jullia Pizzaria no ato da reserva:**
   - Até que dia aceitam atualizar a contagem final de lugares;
   - Qual a tolerância de chegada após as 19h (para avisarmos os amigos no convite caso haja tolerância curta de 15–20 min).
3. **Prazo de RSVP no convite:** em vez de dia 02 ou 03/12 (muito apertado logo após o envio), o ideal é:
   - **02/12 a 03/12:** finalizar layout, ligar planilha e publicar na Vercel;
   - **04/12 (sexta):** enviar o link para os amigos no WhatsApp;
   - **13/12 (domingo) ou 14/12 (segunda):** prazo final de confirmação no convite (dá 9–10 dias para todos se organizarem);
   - **15/12 (terça):** ligar na pizzaria e passar o número fechado de adultos e crianças;
   - **19/12 (sábado, 19h):** 🎉 Comemoração!

---

## 6. Pendências para Começar na Nova Conversa (`aniversario-mayara`)

1. **Fotos:** colocar na pasta `aniversario-mayara` **1 foto principal** da Mayara + **3 fotos** para a galeria (e, se quiser, 1 foto da Jullia Pizzaria).
2. **Flor favorita:** confirmar se é **Lírio-da-Paz**, **Mini Copo-de-Leite (Calla)** ou **Antúrio branco**.
3. **Confirmação da reserva:** confirmar se ficou mesmo às **19h**, qual a tolerância de atraso e se há alguma observação de estacionamento/valet.
4. **WhatsApp para dúvidas** e **e-mail Google** onde vamos criar a planilha do RSVP + Mural.
