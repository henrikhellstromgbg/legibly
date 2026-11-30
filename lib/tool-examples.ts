/** Synthetic tool demonstrations, never customer results. Swedish inputs preserve the owner’s brief. */
export type ToolExampleLocale = "sv" | "en";
export type TextToolSlug =
  | "word-counter"
  | "character-counter"
  | "reading-time"
  | "speaking-time"
  | "lix"
  | "readability"
  | "text-quality"
  | "frequency"
  | "compare"
  | "case-converter"
  | "text-cleaner"
  | "duplicate-lines"
  | "line-sorter"
  | "plain-text";
export type ToolExample = {
  language: ToolExampleLocale;
  initial: string;
  compareAfter?: string;
  uppercaseCase?: string;
  format?: "html" | "markdown";
};
export const TOOL_EXAMPLES: Record<
  TextToolSlug,
  Record<ToolExampleLocale, ToolExample>
> = {
  "word-counter": {
    sv: {
      language: "sv",
      initial:
        "Öppettider i jul\n\nVi har öppet som vanligt fram till den 22 december. Julafton och juldagen har vi stängt.\n\nI mellandagarna har vi öppet 10–15. Från den 7 januari gäller vanliga tider igen.",
    },
    en: {
      language: "en",
      initial:
        "Holiday opening hours\n\nOur usual opening hours apply until 22 December. The shop will be closed on Christmas Eve and Christmas Day.\n\nBetween Christmas and New Year, we open from ten until three. Our usual hours return on 7 January.",
    },
  },
  "character-counter": {
    sv: {
      language: "sv",
      initial:
        "Fri frakt över 499 kr 🚚 Beställ före kl. 14 så skickar vi samma dag. Öppet köp i 30 dagar på hela sortimentet.",
    },
    en: {
      language: "en",
      initial:
        "Free delivery over £40 🚚 Order before 2 pm for same-day dispatch. You have 30 days to return any unused item in its box.",
    },
  },
  "reading-time": {
    sv: {
      language: "sv",
      initial:
        "Fem sätt att göra din webbplats lättare att läsa\n\nDe flesta besökare läser inte varje ord. De skummar, letar efter det de behöver och går vidare. Därför spelar det stor roll hur du skriver. Här är fem saker du kan göra redan i dag.\n\n1. Börja med det viktigaste\nSkriv det besökaren behöver veta först. Om sidan handlar om öppettider ska tiderna stå högst upp, inte efter en lång inledning om företagets historia. Resten av texten kan förklara och ge bakgrund.\n\n2. Skriv korta meningar\nEn mening ska helst bära en tanke. När en mening blir längre än 20 ord blir den ofta svår att följa. Dela upp den i två. Läsaren tackar dig, och texten blir lättare att översätta.\n\n3. Använd vanliga ord\nSkriv som du pratar med en kund. Byt ut ord som erhålla, tillhandahålla och inkomma mot få, ge och skicka. Om du måste använda ett fackord, förklara det första gången det dyker upp.\n\n4. Dela upp texten\nAnvänd mellanrubriker som säger vad stycket handlar om. Håll styckena korta, gärna tre eller fyra meningar. Punktlistor fungerar bra när du räknar upp saker, men gör dem inte för långa.\n\n5. Gör länkarna tydliga\nEn länk som heter ”Läs mer” säger ingenting om vart den leder. Skriv i stället vad som finns på andra sidan, till exempel ”Se alla våra öppettider”. Det hjälper alla, och särskilt den som använder skärmläsare och hoppar mellan länkar.\n\nTesta på riktigt\nDet bästa sättet att veta om en text fungerar är att låta någon i målgruppen läsa den. Be personen hitta en viss uppgift och se var den fastnar. Ett läsbarhetsmått som LIX kan hjälpa dig att hitta tunga stycken, men det kan inte avgöra om texten blir förstådd.\n\nBörja i liten skala. Välj den sida som har flest besökare och skriv om den först. Mät gärna före och efter. Små förbättringar på rätt ställe gör ofta större skillnad än en stor omskrivning som aldrig blir klar.",
    },
    en: {
      language: "en",
      initial:
        "Five ways to make your website easier to read\n\nVisitors often arrive with a task in mind. They may need to check a price, find an opening time or work out what happens next. Clear writing helps them find the answer without reading every sentence. Try these five changes on one page before you rewrite the whole site.\n\n1. Put the answer first\nIf a page explains when your shop opens, show the opening hours near the top. A long story about the business can come later. Give visitors the information they need before you ask them to explore the rest of the page.\n\n2. Split instructions into steps\nA sentence can become hard to follow when it includes several actions and conditions. Try putting each action in its own sentence. Keep any condition next to the action it changes. Shorter is useful only when the meaning stays clear.\n\n3. Explain useful terms\nSome specialist words are necessary. Keep them when they help readers, but explain what they mean the first time you use them. A short example can help more than replacing a precise word with a vague one.\n\n4. Give each section a purpose\nUse headings that describe what follows. Keep related details together. Turn a sequence into a numbered list when the order matters. Use a plain list when readers can choose the items in any order.\n\n5. Name the next step\nA link called “Read more” gives little information on its own. Try “View our opening hours” or “Check return costs” instead. The name should help readers predict what they will find before they follow the link.\n\nCheck with a reader\nAsk someone who might use the page to find a specific answer. Watch where they pause or go back. You can compare readability scores before and after editing, but a score cannot tell you whether that person understood the instructions.\n\nStart with one page that people use often. Save the original, make a few changes and test the same task again. Keep the changes that help people finish it.",
    },
  },
  "speaking-time": {
    sv: {
      language: "sv",
      initial:
        "Hej och välkommen! Vi är en liten cykelverkstad mitt i Göteborg, och vi har hjälpt cyklister att komma vidare sedan 2009.\n\nHos oss kan du lämna in cykeln på service, byta däck medan du väntar eller få hjälp att hitta en begagnad cykel som passar dig. Vi tar emot alla sorters cyklar, från gamla trotjänare till elcyklar och lastcyklar. Vi använder bara reservdelar som vi själva skulle välja, och du får alltid ett pris innan vi börjar jobba.\n\nBoka en tid på vår webbplats eller kom förbi utan bokning. Vi har öppet vardagar mellan nio och sex och lördagar mellan tio och två. Är det bråttom? Ring oss, så gör vi vårt bästa för att hjälpa dig samma dag.\n\nVi ses i verkstaden!",
    },
    en: {
      language: "en",
      initial:
        "Hello and welcome to our example bicycle workshop. We repair everyday bikes and help riders choose parts that suit the way they travel.\n\nYou can bring your bike in for a service, ask us to replace a worn tyre or get advice about a second-hand bike. We work on city bikes, cargo bikes and electric bikes. Before we start, we explain the work and agree a price with you.\n\nBook a visit on our website or drop in during opening hours. We open from nine until six on weekdays and from ten until two on Saturdays. If you need the bike for a journey tomorrow, tell us when you arrive. We will explain what we can do and when it can be ready.\n\nWe look forward to seeing you.",
    },
  },
  lix: {
    sv: {
      language: "sv",
      initial:
        "Kunden ansvarar för att returnerade produkter är oanvända och förpackade i originalförpackningen. Returneringen ska registreras i kundportalen inom fjorton dagar från leveransdatumet, och därefter erhåller kunden en returfraktsedel som ska bifogas försändelsen tillsammans med orderbekräftelsen, eftersom ofullständiga returer annars inte kan hanteras av vår kundtjänstavdelning. Återbetalningen genomförs normalt inom tio arbetsdagar efter att försändelsen har mottagits.",
      compareAfter:
        "Skicka tillbaka varan oanvänd och i sin kartong. Anmäl returen på Mina sidor inom 14 dagar. Då får du en fraktsedel. Lägg den i paketet tillsammans med kvittot. Du får pengarna tillbaka inom tio arbetsdagar efter att vi fått paketet.",
    },
    en: {
      language: "sv",
      initial:
        "Kunden ansvarar för att returnerade produkter är oanvända och förpackade i originalförpackningen. Returneringen ska registreras i kundportalen inom fjorton dagar från leveransdatumet, och därefter erhåller kunden en returfraktsedel som ska bifogas försändelsen tillsammans med orderbekräftelsen, eftersom ofullständiga returer annars inte kan hanteras av vår kundtjänstavdelning. Återbetalningen genomförs normalt inom tio arbetsdagar efter att försändelsen har mottagits.",
      compareAfter:
        "Skicka tillbaka varan oanvänd och i sin kartong. Anmäl returen på Mina sidor inom 14 dagar. Då får du en fraktsedel. Lägg den i paketet tillsammans med kvittot. Du får pengarna tillbaka inom tio arbetsdagar efter att vi fått paketet.",
    },
  },
  readability: {
    sv: {
      language: "en",
      initial:
        "Customers are required to ensure that returned merchandise is unused and packaged in its original packaging. Returns must be registered through the customer portal within fourteen days of the delivery date, after which a prepaid shipping label will be provided, which should be enclosed together with the order confirmation, since incomplete returns cannot otherwise be processed by our customer service department.",
      compareAfter:
        "Return the item unused and in its original box. Register the return in your account within 14 days of delivery. We will then send you a prepaid shipping label. Put it in the parcel with your order confirmation. Include both so our team can process your return.",
    },
    en: {
      language: "en",
      initial:
        "Customers are required to ensure that returned merchandise is unused and packaged in its original packaging. Returns must be registered through the customer portal within fourteen days of the delivery date, after which a prepaid shipping label will be provided, which should be enclosed together with the order confirmation, since incomplete returns cannot otherwise be processed by our customer service department.",
      compareAfter:
        "Return the item unused and in its original box. Register the return in your account within 14 days of delivery. We will then send you a prepaid shipping label. Put it in the parcel with your order confirmation. Include both so our team can process your return.",
    },
  },
  "text-quality": {
    sv: {
      language: "sv",
      initial:
        "Vi vill att att alla kunder ska känna sig välkomna. Alla kunder kan kontakta oss  när som helst , och alla kunder får svar inom en arbetsdag.\n\nÄrendet hanteras av en handläggare och beslut fattas av ansvarig chef när underlaget har granskats av ekonomiavdelningen, vilket innebär att handläggningstiden kan variera beroende på hur många ärenden som har kommit in under den aktuella perioden och hur komplicerat ärendet är.",
    },
    en: {
      language: "en",
      initial:
        "We want to to make all customers feel welcome. All customers can contact us  at any time , and all customers are given a reply within one working day.\n\nEach request is handled by a member of the team and a decision is made by the manager once the details have been checked, which means that the time it takes can depend on how many requests have arrived and how much work each request needs.",
    },
  },
  frequency: {
    sv: {
      language: "sv",
      initial:
        "Våra hållbara vattenflaskor är gjorda av återvunnet stål. En hållbar vattenflaska håller drycken kall i 24 timmar. Välj en hållbar vattenflaska i din favoritfärg. Alla våra vattenflaskor tål diskmaskin, och varje hållbar vattenflaska levereras i en hållbar förpackning.",
    },
    en: {
      language: "en",
      initial:
        "Our reusable water bottles are made from recycled steel. A reusable water bottle keeps your drink cold for a day. Choose a reusable water bottle in your favourite colour. Each reusable water bottle can go in the dishwasher. We pack every reusable water bottle in a box made from recycled card.",
    },
  },
  compare: {
    sv: {
      language: "sv",
      initial:
        "Kunden ansvarar för att returnerade produkter är oanvända och förpackade i originalförpackningen. Returneringen ska registreras i kundportalen inom fjorton dagar från leveransdatumet, och därefter erhåller kunden en returfraktsedel som ska bifogas försändelsen tillsammans med orderbekräftelsen, eftersom ofullständiga returer annars inte kan hanteras av vår kundtjänstavdelning. Återbetalningen genomförs normalt inom tio arbetsdagar efter att försändelsen har mottagits.",
      compareAfter:
        "Skicka tillbaka varan oanvänd och i sin kartong. Anmäl returen på Mina sidor inom 14 dagar. Då får du en fraktsedel. Lägg den i paketet tillsammans med kvittot. Du får pengarna tillbaka inom tio arbetsdagar efter att vi fått paketet.",
    },
    en: {
      language: "en",
      initial:
        "Customers are required to ensure that returned merchandise is unused and packaged in its original packaging. Returns must be registered through the customer portal within fourteen days of the delivery date, after which a prepaid shipping label will be provided, which should be enclosed together with the order confirmation, since incomplete returns cannot otherwise be processed by our customer service department.",
      compareAfter:
        "Return the item unused and in its original box. Register the return in your account within 14 days of delivery. We will then send you a prepaid shipping label. Put it in the parcel with your order confirmation. Include both so our team can process your return.",
    },
  },
  "case-converter": {
    sv: {
      language: "sv",
      initial:
        "Så Här Returnerar Du En Vara\nKontakta Oss Via SMS Eller E-post\nFri Frakt Inom EU",
      uppercaseCase:
        "VIKTIGT: VÅR KUNDTJÄNST HAR STÄNGT 24–26 DECEMBER. SKICKA ETT SMS SÅ SVARAR VI EFTER HELGERNA.",
    },
    en: {
      language: "en",
      initial:
        "How To Return An Item\nContact Our Team By SMS\nFree Delivery Within The EU",
      uppercaseCase:
        "IMPORTANT: OUR SUPPORT TEAM IS CLOSED FROM 24 TO 26 DECEMBER. SEND AN SMS AND WE WILL REPLY AFTER THE HOLIDAYS.",
    },
  },
  "text-cleaner": {
    sv: {
      language: "sv",
      initial:
        "Vi  har öppet måndag till fredag\nmellan 9 och 17.  Under sommaren\nhar vi kortare öppettider.\n\n\n\nRing oss på 031-390 06 12 eller\nmejla info@example.com​.",
    },
    en: {
      language: "en",
      initial:
        "We  open Monday to Friday\nfrom nine until five.  In summer\nwe close a little earlier.\n\n\n\nCall 020 7946 0958 or\nemail info@example.com​.",
    },
  },
  "duplicate-lines": {
    sv: {
      language: "sv",
      initial:
        "anna@example.com\nkim@example.com\nAnna@example.com\nsam@example.com \n\nkim@example.com\nlo@example.com\nsam@example.com",
    },
    en: {
      language: "en",
      initial:
        "anna@example.com\nkim@example.com\nAnna@example.com\nsam@example.com \n\nkim@example.com\nlo@example.com\nsam@example.com",
    },
  },
  "line-sorter": {
    sv: {
      language: "sv",
      initial:
        "Örebro\nÅmål\nStockholm\nÄlmhult\nGöteborg\nArvika\nUppsala\nZinkgruvan",
    },
    en: {
      language: "en",
      initial:
        "York\nEdinburgh\nBristol\nOxford\nCambridge\nAberdeen\nLeeds\nZürich",
    },
  },
  "plain-text": {
    sv: {
      language: "sv",
      initial:
        '<div class="hero"><h2>Öppettider</h2><p>Vi har öppet <strong>måndag till fredag</strong> 9–17.</p><ul><li>Lunchstängt 12–13</li><li>Stängt på röda dagar</li></ul><p>Frågor? Läs vår <a href="/kontakt">kontaktsida</a>&nbsp;&amp; vanliga frågor.</p><script>alert("körs inte")</script></div>',
      format: "html",
    },
    en: {
      language: "en",
      initial:
        '<div class="hero"><h2>Opening hours</h2><p>We open <strong>Monday to Friday</strong> from nine to five.</p><ul><li>Closed for lunch from twelve to one</li><li>Closed on public holidays</li></ul><p>Questions? Read our <a href="/contact">contact page</a>&nbsp;&amp; common questions.</p><script>alert("not executed")</script></div>',
      format: "html",
    },
  },
};
