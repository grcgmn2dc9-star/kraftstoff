/** Spruch des Tages – eigene Formulierungen, DE und EN in derselben Reihenfolge. */
const QUOTES: Array<{ de: string; en: string }> = [
  { de: "Jeder Satz zählt – auch der, bei dem du keine Lust hattest.", en: "Every set counts – especially the one you didn't feel like doing." },
  { de: "Du musst nicht perfekt sein. Du musst nur heute auftauchen.", en: "You don't have to be perfect. You just have to show up today." },
  { de: "Kleine Schritte jeden Tag schlagen große Pläne, die nie starten.", en: "Small steps every day beat big plans that never start." },
  { de: "Dein Körper hört alles, was dein Kopf sagt. Sag etwas Gutes.", en: "Your body hears everything your mind says. Say something good." },
  { de: "Motivation bringt dich los. Gewohnheit bringt dich ans Ziel.", en: "Motivation gets you started. Habit gets you there." },
  { de: "Ein Training, das du machst, ist besser als zehn, die du planst.", en: "One workout you do beats ten you plan." },
  { de: "Fortschritt ist leise. Bleib trotzdem dran.", en: "Progress is quiet. Keep going anyway." },
  { de: "Heute ist ein guter Tag, um stärker zu werden.", en: "Today is a good day to get stronger." },
  { de: "Wasser trinken ist das kleinste Workout des Tages – fang damit an.", en: "Drinking water is the smallest workout of the day – start there." },
  { de: "Vergleich dich mit dir von gestern, nicht mit anderen.", en: "Compare yourself to who you were yesterday, not to others." },
  { de: "Disziplin ist, sich daran zu erinnern, was man wirklich will.", en: "Discipline is remembering what you really want." },
  { de: "Müde ist okay. Aufgeben ist eine andere Sache.", en: "Tired is okay. Quitting is something else." },
  { de: "Gutes Essen ist kein Verzicht, sondern Treibstoff.", en: "Good food isn't a sacrifice, it's fuel." },
  { de: "Der schwerste Teil ist oft, die Schuhe anzuziehen. Danach läuft's.", en: "The hardest part is often putting your shoes on. After that, it flows." },
  { de: "Was du heute tust, spürst du morgen. Was du jeden Tag tust, siehst du bald.", en: "What you do today, you'll feel tomorrow. What you do every day, you'll soon see." },
  { de: "Eine Wiederholung mehr als letztes Mal – das ist schon ein Sieg.", en: "One more rep than last time – that's already a win." },
  { de: "Ruhetage gehören zum Plan. Muskeln wachsen in der Pause.", en: "Rest days are part of the plan. Muscles grow during the break." },
  { de: "Sei geduldig mit dir. Starke Körper werden nicht an einem Tag gebaut.", en: "Be patient with yourself. Strong bodies aren't built in a day." },
  { de: "Kein schlechtes Wetter, nur ein guter Grund für ein Training drinnen.", en: "No bad weather – just a good reason for an indoor workout." },
  { de: "Du warst schon an Tagen stark, an denen du es nicht geglaubt hast.", en: "You've been strong on days you didn't believe you could be." },
  { de: "Beständigkeit schlägt Intensität – jedes Mal.", en: "Consistency beats intensity – every time." },
  { de: "Ein guter Tag beginnt mit einer guten Entscheidung. Triff sie jetzt.", en: "A good day starts with one good decision. Make it now." },
  { de: "Schweiß ist nur Fortschritt, der den Körper verlässt.", en: "Sweat is just progress leaving your body." },
  { de: "Ziele brauchen keinen Montag. Heute reicht.", en: "Goals don't need a Monday. Today is enough." },
  { de: "Dein zukünftiges Ich wird dir für heute danken.", en: "Your future self will thank you for today." },
  { de: "Langsam ist auch eine Geschwindigkeit.", en: "Slow is still a speed." },
  { de: "Stark sein heißt nicht, nie zu fallen – sondern wieder aufzustehen.", en: "Being strong isn't never falling – it's getting back up." },
  { de: "Iss Farben, trink Wasser, beweg dich. Der Rest kommt von selbst.", en: "Eat colors, drink water, move. The rest follows." },
  { de: "Ein Ausrutscher ist kein Absturz. Die nächste Mahlzeit zählt.", en: "A slip isn't a fall. The next meal counts." },
  { de: "Gewichte sind ehrlich. Sie zeigen dir, wie weit du gekommen bist.", en: "Weights are honest. They show you how far you've come." },
  { de: "Wenn es leicht wäre, würde es jeder machen. Du machst es trotzdem.", en: "If it were easy, everyone would do it. You do it anyway." },
  { de: "Fang an, wo du stehst. Nutze, was du hast. Tu, was du kannst.", en: "Start where you are. Use what you have. Do what you can." },
  { de: "Heute zählt mehr als gestern und morgen zusammen.", en: "Today counts more than yesterday and tomorrow combined." },
  { de: "Gönn dir Fortschritt statt Ausreden.", en: "Treat yourself to progress, not excuses." },
  { de: "Die beste Zeit für ein Training war gestern. Die zweitbeste ist jetzt.", en: "The best time to train was yesterday. The second best is now." },
  { de: "Dein Tempo, dein Weg, dein Erfolg.", en: "Your pace, your path, your success." },
  { de: "Erholung, Ernährung, Training – drei Säulen, ein Ziel.", en: "Rest, nutrition, training – three pillars, one goal." },
  { de: "Jeder Experte war mal Anfänger. Bleib neugierig.", en: "Every expert was once a beginner. Stay curious." },
  { de: "Ein Glas Wasser, ein tiefer Atemzug, und los geht's.", en: "A glass of water, a deep breath, and off you go." },
  { de: "Stolz ist das Gefühl nach dem Training, das du fast ausgelassen hättest.", en: "Pride is the feeling after the workout you almost skipped." },
];

/** Gleicher Spruch für alle an einem Tag, jeden Tag ein anderer. */
export function quoteOfTheDay(dateISO: string, locale: string): string {
  const day = Math.floor(Date.parse(`${dateISO}T12:00:00Z`) / 86_400_000);
  const q = QUOTES[((day % QUOTES.length) + QUOTES.length) % QUOTES.length];
  return locale === "en" ? q.en : q.de;
}
