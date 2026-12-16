'use strict';
/*
  Spielszenarien für «Eile mit Weile».
  Jedes Szenario bringt eigene Karten mit. Neue Szenarien einfach hier anhängen.

  id         kurzer Name ohne Leerzeichen
  name, sub  Titel und Untertitel in der Auswahl
  intro      ein Satz auf der Einleitungsseite
  begegnung  was passiert, wenn man auf einer Figur landet
             (label: Knopf und Kartentitel, hinweis: Anleitung, saetze: Satzanfänge)
  zone       Begegnungszone (gleicher Aufbau, aber für die ganze Gruppe)
  wahrheit   Fragen für das Feld «?»
  pflicht    Aufgaben für das Feld «!»
*/
const SZENARIEN = [
  {
    id: 'klasse',
    name: 'Klasse',
    sub: 'Schulklasse, Sek I: Klassenstunde, Crew-Zeit',
    intro: 'Eine Runde für die Klassenstunde: Schulalltag, Lernen und viel Anerkennung füreinander.',
    begegnung: {
      label: 'Kompliment',
      hinweis: 'Sag der Person, auf deren Feld du gelandet bist, ein ehrliches Kompliment. Beide erhalten einen Punkt.',
      saetze: [
        'Ich finde toll, dass du im Unterricht …',
        'Mit dir zusammenzuarbeiten ist gut, weil …',
        'Von dir habe ich gelernt, dass …',
        'Du bringst unsere Klasse weiter, indem du …',
        'Ich bewundere an dir, dass …',
        'Wenn ich eine Aufgabe nicht verstehe, hilft mir, dass du …',
        'Mir ist aufgefallen, dass du in dieser Woche …',
        'Du kannst richtig gut …'
      ]
    },
    zone: {
      hinweis: 'Sag der ganzen Gruppe ein Kompliment. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.',
      saetze: [
        'Ich bin froh, dass wir als Klasse …',
        'An unserer Klasse gefällt mir besonders, dass …',
        'Danke an euch alle, dass ihr …',
        'Ich traue uns zu, dass wir …',
        'Als Gruppe sind wir stark, wenn …'
      ]
    },
    wahrheit: [
      'Welches Schulfach hat dich in diesem Jahr am meisten überrascht?',
      'Was war der beste Moment in dieser Klasse bisher?',
      'Welche Hausaufgabe würdest du sofort abschaffen, und was käme dafür?',
      'Was hast du in der Schule zuletzt über dich selbst gelernt?',
      'Was hilft dir, wenn du dich vor einer Prüfung nicht konzentrieren kannst?',
      'Welchen Lerntipp einer Mitschülerin oder eines Mitschülers hast du behalten?',
      'Welches Wort hörst du in der Schule viel zu oft?',
      'An welchem Ort im Schulhaus fühlst du dich am wohlsten?',
      'Was würdest du an unserem Schulzimmer ändern, wenn du dürftest?',
      'Welche Aufgabe hast du besser gelöst, als du erwartet hast?',
      'Was wünschst du dir von dieser Klasse für das nächste Semester?',
      'Welche Lernmethode funktioniert bei dir wirklich, und welche nicht?',
      'Wann hast du in der Schule zuletzt laut gelacht?',
      'Worauf bist du in diesem Schuljahr stolz?'
    ],
    pflicht: [
      'Nenne drei Stärken der Person rechts von dir.',
      'Erkläre ein Schulfach in 20 Sekunden, ohne dessen Namen zu sagen. Die anderen raten.',
      'Zeige pantomimisch, wie du am Montagmorgen im Schulzimmer ankommst.',
      'Erfinde in 30 Sekunden eine neue Schulregel, die allen gefallen würde.',
      'Gib einer Person am Tisch ein ehrliches Lob für etwas, das sie im Unterricht gut macht.',
      'Erkläre dem Tisch in einem Satz, was du gestern gelernt hast.',
      'Mach mit dem ganzen Tisch drei Dehnübungen im Stehen.',
      'Moderiere 20 Sekunden lang die Nachrichten zu einem Thema, das dir der Tisch gibt.',
      'Bedanke dich bei jemandem am Tisch für etwas Konkretes aus dieser Woche.',
      'Zeige nur mit Gesten deinen Lieblingsort im Schulhaus. Die anderen raten.',
      'Nennt reihum fünf Dinge, die in dieser Klasse gut laufen.',
      'Sage deinen Vornamen mit einem passenden Adjektiv, das gleich anfängt. Alle wiederholen es.',
      'Gib dem Tisch einen Tipp, wie man vor einem Test Ruhe findet.',
      'Beschreibe die Klasse in genau drei Wörtern.'
    ]
  },

  {
    id: 'team',
    name: 'Schulteam',
    sub: 'Lehrpersonen: Teamsitzung, Weiterbildungstag, Jahresabschluss',
    intro: 'Eine Runde fürs Kollegium: Unterricht, Zusammenarbeit und ein paar Minuten für Anerkennung.',
    begegnung: {
      label: 'Kompliment',
      hinweis: 'Sag der Person, auf deren Feld du gelandet bist, ein ehrliches Kompliment. Beide erhalten einen Punkt.',
      saetze: [
        'Von dir habe ich im Team gelernt, dass …',
        'Ich schätze an deiner Arbeit, dass …',
        'Wenn ich eine Frage zum Unterricht habe, hilft mir, dass du …',
        'Du hast mich inspiriert, als du …',
        'Ich bewundere, wie du in schwierigen Situationen …',
        'Danke, dass du …',
        'Ich finde es stark, dass du …',
        'Dein Humor im Schulalltag …'
      ]
    },
    zone: {
      hinweis: 'Sag dem ganzen Team ein Kompliment. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.',
      saetze: [
        'Ich bin stolz auf unser Team, weil …',
        'Unser Team ist besonders gut darin, …',
        'Ich bin dankbar, dass wir zusammen …',
        'Wenn ich an unser Team denke, denke ich an …',
        'Mir gibt Kraft, dass wir …'
      ]
    },
    wahrheit: [
      'Welche Unterrichtsidee hast du zuletzt von einer Kollegin oder einem Kollegen übernommen?',
      'Was hat dich in diesem Jahr im Schulalltag am meisten gefordert?',
      'Welcher Moment hat dir bestätigt, dass du den richtigen Beruf gewählt hast?',
      'Welche Rückmeldung einer Schülerin oder eines Schülers hast du nie vergessen?',
      'Was tust du nach einem langen Schultag als Erstes?',
      'Was würdest du dir selbst als Berufseinsteiger:in raten?',
      'Welche digitale Anwendung nutzt du im Unterricht am liebsten?',
      'Wobei wünschst du dir im Team mehr Austausch?',
      'Welche Routine in deinem Unterricht würdest du nie mehr ändern?',
      'Welchen Fehler im Unterricht hast du später als Chance erkannt?',
      'Was hat dich im Schulalltag zuletzt zum Schmunzeln gebracht?',
      'Woran merkst du, dass du eine Pause brauchst?',
      'Was möchtest du im nächsten Semester ausprobieren?',
      'Worauf freust du dich in den nächsten Wochen an der Schule?'
    ],
    pflicht: [
      'Erkläre dein Fach in 20 Sekunden so, dass es ein Kindergartenkind versteht.',
      'Spiele pantomimisch eine typische Pausenaufsicht vor.',
      'Nenne drei Dinge, die ihr im Team richtig gut macht.',
      'Gib der Person links von dir eine Idee für einen Unterrichtseinstieg.',
      'Erfinde den Titel für ein Schulentwicklungsprojekt, bei dem alle sofort mitmachen möchten.',
      'Bedanke dich bei einer Person am Tisch für etwas, das sie fürs Team getan hat.',
      'Ersetze einen Satz, den du im Unterricht nicht mehr sagen möchtest, durch eine bessere Formulierung.',
      'Beschreibe deinen Dienstag in genau drei Wörtern.',
      'Zeige ohne Worte, wie sich ein Korrekturstapel anfühlt.',
      'Alle am Tisch nennen reihum ein Wort, das ihre Woche beschreibt.',
      'Verrate dem Tisch einen Tipp, der dir im Schulalltag Zeit spart.',
      'Lobe die Person gegenüber für etwas, das sie vermutlich nicht erwartet.',
      'Stelle dem Tisch eine Frage, die du dem Team schon lange stellen wolltest.',
      'Mach mit dem ganzen Tisch eine Dehnübung zum Aufwachen.'
    ]
  },

  {
    id: 'weiterbildung',
    name: 'Weiterbildung',
    sub: 'Erwachsenenbildung: Kurs, Seminar, Workshop',
    intro: 'Eine Runde für Kurse mit Erwachsenen: Lernen, Praxis und der Blick auf das, was bleibt.',
    begegnung: {
      label: 'Kompliment',
      hinweis: 'Sag der Person, auf deren Feld du gelandet bist, ein ehrliches Kompliment. Beide erhalten einen Punkt.',
      saetze: [
        'Von dir habe ich gelernt, dass …',
        'Dein Beitrag hat mir geholfen, weil …',
        'Ich schätze an deiner Art zu fragen, dass …',
        'Mir gefällt, wie du …',
        'Du hast mich überzeugt, als du …',
        'Mit dir würde ich gern einmal zusammen …',
        'Du bringst die Gruppe weiter, weil …',
        'Ich bewundere an dir, dass …'
      ]
    },
    zone: {
      hinweis: 'Sag der ganzen Gruppe ein Kompliment. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.',
      saetze: [
        'Ich habe das Gefühl, dass diese Gruppe …',
        'Danke an alle, dass ihr …',
        'Ich bin froh, dass wir …',
        'Heute habe ich bei euch gesehen, dass …',
        'Von dieser Gruppe nehme ich mit, dass …'
      ]
    },
    wahrheit: [
      'Was hast du in den letzten zwölf Monaten gelernt, das dich selbst überrascht hat?',
      'Welche Lernerfahrung als Erwachsene oder Erwachsener hat dich am meisten geprägt?',
      'Was erhoffst du dir von diesem Kurs?',
      'Welche Gewohnheit hilft dir beim Lernen am meisten?',
      'Wann lernst du am besten: morgens oder abends, allein oder zu zweit?',
      'Was war die beste Weiterbildung, die du je besucht hast, und woran lag es?',
      'Was nervt dich in Weiterbildungen regelmässig?',
      'Welche Frage soll heute unbedingt beantwortet werden?',
      'Was würdest du noch lernen, wenn Zeit und Geld keine Rolle spielten?',
      'Welche Methode hast du zuletzt ausprobiert und behalten?',
      'Wie gehst du mit Fehlern um, wenn du etwas Neues lernst?',
      'Wer hat dir zuletzt etwas beigebracht, und was?',
      'Was würdest du gern sofort in deinen Alltag mitnehmen?',
      'Welches Thema könntest du morgen eine Stunde lang erklären?'
    ],
    pflicht: [
      'Erkläre das Thema dieses Kurses in einem einzigen Satz.',
      'Nenne drei Dinge, die du seit heute Morgen neu gelernt hast.',
      'Stelle jemandem am Tisch eine Frage zum Beruf, die du noch nie gestellt hast.',
      'Gib einer Person am Tisch einen Praxistipp aus deinem Alltag.',
      'Zeige mit einer Geste, wie du dich gerade fühlst. Die anderen raten.',
      'Fasse die letzte Stunde in genau zehn Wörtern zusammen.',
      'Empfiehl dem Tisch ein Buch, einen Podcast oder ein Video.',
      'Erfinde in 30 Sekunden einen Slogan für diesen Kurs.',
      'Bedanke dich bei einer Person für etwas Konkretes aus diesem Kurs.',
      'Bestimme, wer in der nächsten Pause den Kaffee holt, und begründe es freundlich.',
      'Mach mit dem ganzen Tisch eine Dehnübung im Stehen.',
      'Erkläre dem Tisch ein Fachwort, das du kürzlich gelernt hast.',
      'Alle am Tisch sagen reihum einen Satz, der mit «Ich lerne gerade …» beginnt.',
      'Beschreibe deine Lernbiografie in drei Sätzen.'
    ]
  },

  {
    id: 'schulentwicklung',
    name: 'Schulentwicklung',
    sub: 'Abschlussrunde: Rückblick, Prognosen, Digitalität und KI',
    intro: 'Eine Abschlussrunde für Entwicklungsteams und Schulleitungen: zurückschauen, voraussagen und herausfinden, was ihr voneinander in eure Schule mitnehmt.',
    begegnung: {
      label: 'Mitnahme',
      hinweis: 'Sag der Person, auf deren Feld du gelandet bist, was du von ihr in deine Schule mitnimmst. Beide erhalten einen Punkt.',
      saetze: [
        'Von dir nehme ich mit, dass …',
        'Dein Beispiel aus deiner Schule gibt mir die Idee, …',
        'Dank deiner Frage werde ich in meiner Schule …',
        'Als Erstes probiere ich aus, was du …',
        'Du hast mich überzeugt, dass …',
        'Deinen Mut, … , nehme ich mit.',
        'Was du über … erzählt hast, bringe ich in mein Team.',
        'Mir ist durch dich klar geworden, dass …'
      ]
    },
    zone: {
      hinweis: 'Sag der ganzen Gruppe, was du von ihr in deine Schule mitnimmst. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.',
      saetze: [
        'Aus dieser Gruppe nehme ich mit, dass …',
        'In meine Schule bringe ich von hier mit, …',
        'Gemeinsam haben wir gezeigt, dass …',
        'Mein wichtigster Gedanke aus diesem Kurs ist …',
        'Ich lade euch ein, in einem halben Jahr …'
      ]
    },
    wahrheit: [
      'Welche Entwicklung an deiner Schule hat in diesem Jahr am meisten bewegt?',
      'Welches Vorhaben ist an deiner Schule im Sand verlaufen, und was hast du daraus gelernt?',
      'Wofür setzt du KI im Schulalltag schon ein, ohne dass es viele wissen?',
      'Wo hat dich ein digitales Werkzeug zuletzt wirklich entlastet?',
      'Welche Frage zu Digitalität und KI beschäftigt dich nach diesen Tagen am meisten?',
      'Was braucht ein Kollegium, damit es Neues wirklich ausprobiert?',
      'Welche Idee würdest du morgen starten, wenn niemand widersprechen würde?',
      'Was hast du in diesem Studienjahr über dich als Entwicklerin oder Entwickler von Schule gelernt?',
      'Welcher Widerstand im Kollegium war berechtigt, obwohl er unbequem war?',
      'Welche Prognose wagst du: Wie sieht Unterricht in fünf Jahren aus?',
      'Was würdest du an deiner Schule abschaffen, damit Neues Platz hat?',
      'Woran erkennst du, dass eine Veränderung an der Schule wirklich angekommen ist?',
      'Wer in deiner Schule hat dich in diesem Jahr überrascht?',
      'Was möchtest du nach diesem Abschluss auf keinen Fall vergessen?'
    ],
    pflicht: [
      'Gib in 20 Sekunden eine Wetterprognose ab, was KI für die Schulen bedeutet.',
      'Verfasst in einer Minute zusammen eine Schlagzeile für den Jahresrückblick einer Schule.',
      'Erkläre einer Person am Tisch ein digitales Werkzeug, als wäre sie neu im Kollegium.',
      'Spiele mit Humor die typische Reaktion auf die Ankündigung eines neuen Schulprojekts.',
      'Nenne drei Dinge, die du morgen an deiner Schule anders machen wirst.',
      'Gib einer Person am Tisch ein konkretes Lob für ihren Beitrag in diesen Tagen.',
      'Erfinde den Namen für ein Entwicklungsprojekt, bei dem alle begeistert mitmachen.',
      'Beschreibe deine Schule in drei Jahren in genau fünf Wörtern.',
      'Stelle dem Tisch eine Frage, die dich seit Wochen beschäftigt.',
      'Halte eine kurze Dankesrede an ein digitales Werkzeug, das du nicht mehr missen möchtest.',
      'Zeige ohne Worte, wie sich ein Elternabend zum Thema KI anfühlt.',
      'Fasse die letzten Tage in einem Satz mit höchstens zehn Wörtern zusammen.',
      'Bedanke dich bei jemandem am Tisch für eine Idee, die du übernehmen wirst.',
      'Schlage vor, wie ihr die Ergebnisse dieser Weiterbildung in drei Monaten überprüft.'
    ]
  },

  {
    id: 'kennenlernen',
    name: 'Kennenlernen',
    sub: 'Kursstart: Gruppen, die sich noch nicht kennen',
    intro: 'Eine Runde zum Ankommen: leichte Fragen und kleine Aufgaben für Gruppen, die sich noch nicht kennen.',
    begegnung: {
      label: 'Kompliment',
      hinweis: 'Sag der Person, auf deren Feld du gelandet bist, etwas Freundliches, das dir an ihr aufgefallen ist. Beide erhalten einen Punkt.',
      saetze: [
        'Ich habe bemerkt, dass du …',
        'Mir gefällt, wie du …',
        'Ich finde spannend, dass du …',
        'Danke, dass du …',
        'Mit dir ins Gespräch zu kommen war …',
        'Dein Humor gefällt mir, weil …',
        'Ich glaube, du bist gut darin, …',
        'Du wirkst auf mich …'
      ]
    },
    zone: {
      hinweis: 'Sag der ganzen Gruppe etwas Freundliches. Im nächsten Zug verlässt du die Zone über eine beliebige Treppe.',
      saetze: [
        'Schön, dass wir hier zusammen …',
        'Ich freue mich auf …',
        'Diese Gruppe wirkt auf mich …',
        'Ich bin gespannt auf …',
        'Danke euch allen, dass …'
      ]
    },
    wahrheit: [
      'Welchen Beruf wolltest du als Kind ausüben?',
      'Wofür bist du im Moment dankbar?',
      'Welches Hobby würdest du gern ausprobieren?',
      'Wie sieht für dich ein perfekter freier Tag aus?',
      'Welche Fähigkeit hättest du gern?',
      'Was war das Beste an deiner letzten Woche?',
      'Welche Musik hörst du, wenn du gute Laune brauchst?',
      'Worin bist du richtig gut, ohne dass es viele wissen?',
      'Welche Reise ist dir in Erinnerung geblieben?',
      'Welches Essen kannst du immer essen?',
      'Welchen Ort in der Schweiz sollte man unbedingt gesehen haben?',
      'Was erwartest du dir von diesem Kurs?',
      'Was hast du heute Morgen als Erstes gedacht?',
      'Welche Frage hörst du in letzter Zeit oft?'
    ],
    pflicht: [
      'Sage den Namen der Person links von dir und frage nach, falls du unsicher bist.',
      'Findet drei Dinge, die ihr am Tisch gemeinsam habt.',
      'Mach eine Geste, die dich beschreibt. Alle am Tisch machen sie nach.',
      'Beschreibe dein Wochenende in genau fünf Wörtern.',
      'Nenne etwas, auf das du dich in dieser Woche freust.',
      'Erzähle in 20 Sekunden von einem Gegenstand in deiner Tasche.',
      'Alle zeigen gleichzeitig mit den Fingern, wie müde sie sind (1 bis 5).',
      'Findet in 30 Sekunden einen Namen für euren Tisch.',
      'Erzähle in drei Sätzen von deinem Weg hierher.',
      'Gib dem Tisch einen Tipp für einen gelungenen Feierabend.',
      'Sage dem Tisch einen Satz in einer Sprache, die du sprichst oder lernst.',
      'Nenne alle Namen am Tisch der Reihe nach.',
      'Beschreibe in einem Satz, was dir an dieser Gruppe bisher aufgefallen ist.',
      'Erzähle in 20 Sekunden, wie du zu deinem jetzigen Beruf gekommen bist.'
    ]
  }
];
