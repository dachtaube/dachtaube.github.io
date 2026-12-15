// Fragen für den Check-in-Generator.
// art: 'in' (Einstieg) oder 'out' (Ausstieg)
// fokus: k = Kennenlernen, p = Kurz & praktisch, s = Stimmung, r = Reflexion
// Neue Frage: einfach eine Zeile ergänzen. Die id muss eindeutig bleiben (wird für geteilte Links verwendet).
window.CHECKIN_FRAGEN = [
  // ---------- Check-in ----------
  { id: 'i01', art: 'in', fokus: 'k', text: 'Was hast du gemacht, bevor du heute hierhergekommen bist?' },
  { id: 'i02', art: 'in', fokus: 'k', text: 'Welches Hobby oder welche Beschäftigung lässt dich die Zeit vergessen?' },
  { id: 'i03', art: 'in', fokus: 'k', text: 'Wenn du einen Tag lang eine beliebige Person sein könntest: Wer wäre es?' },
  { id: 'i04', art: 'in', fokus: 'k', text: 'Welches Essen könntest du jeden Tag essen?' },
  { id: 'i05', art: 'in', fokus: 'k', text: 'Was kannst du, wovon die anderen hier vermutlich nichts wissen?' },
  { id: 'i06', art: 'in', fokus: 'k', text: 'Welchen Ort möchtest du unbedingt einmal sehen?' },
  { id: 'i07', art: 'in', fokus: 'k', text: 'Welches Lied hörst du im Moment oft?' },
  { id: 'i08', art: 'in', fokus: 'k', text: 'Was war dein Lieblingsspiel als Kind?' },
  { id: 'i09', art: 'in', fokus: 'k', text: 'Wofür bist du in deiner Familie oder deinem Freundeskreis bekannt?' },

  { id: 'i10', art: 'in', fokus: 'p', text: 'Was brauchst du heute, damit diese Stunde für dich gut wird?' },
  { id: 'i11', art: 'in', fokus: 'p', text: 'Was möchtest du am Ende dieser Stunde können oder wissen?' },
  { id: 'i12', art: 'in', fokus: 'p', text: 'Was beschäftigt dich gerade so sehr, dass du es kurz loswerden möchtest, bevor wir anfangen?' },
  { id: 'i13', art: 'in', fokus: 'p', text: 'Wie viel Energie bringst du heute mit, auf einer Skala von 1 bis 10?' },
  { id: 'i14', art: 'in', fokus: 'p', text: 'Was weisst du schon über das heutige Thema?' },
  { id: 'i15', art: 'in', fokus: 'p', text: 'Welche Frage zum Thema hast du mitgebracht?' },
  { id: 'i16', art: 'in', fokus: 'p', text: 'Ein Wort, das beschreibt, wie du gerade hier bist.' },
  { id: 'i17', art: 'in', fokus: 'p', text: 'Worauf freust du dich heute, und was ist eher mühsam?' },

  { id: 'i18', art: 'in', fokus: 's', text: 'Was hat dich in den letzten Tagen zum Lachen gebracht?' },
  { id: 'i19', art: 'in', fokus: 's', text: 'Welches Wetter beschreibt deine Stimmung gerade am besten?' },
  { id: 'i20', art: 'in', fokus: 's', text: 'Was war das Beste an deinem Wochenende?' },
  { id: 'i21', art: 'in', fokus: 's', text: 'Welches Tier wärst du heute, und warum?' },
  { id: 'i22', art: 'in', fokus: 's', text: 'Worauf freust du dich in dieser Woche noch?' },
  { id: 'i23', art: 'in', fokus: 's', text: 'Was war heute schon gut, auch wenn es nur eine Kleinigkeit war?' },
  { id: 'i24', art: 'in', fokus: 's', text: 'Wenn dein Tag bisher ein Film wäre: Welcher Titel passt?' },
  { id: 'i25', art: 'in', fokus: 's', text: 'Welche Superkraft hättest du heute gerne?' },

  { id: 'i26', art: 'in', fokus: 'r', text: 'Was hast du seit dem letzten Mal ausprobiert oder dazugelernt?' },
  { id: 'i27', art: 'in', fokus: 'r', text: 'Worauf bist du in letzter Zeit stolz?' },
  { id: 'i28', art: 'in', fokus: 'r', text: 'Was fällt dir im Moment leicht, und was fällt dir schwer?' },
  { id: 'i29', art: 'in', fokus: 'r', text: 'Wenn du auf die letzte Woche zurückschaust: Was nimmst du mit in diese?' },
  { id: 'i30', art: 'in', fokus: 'r', text: 'Wer oder was hat dich in letzter Zeit inspiriert?' },
  { id: 'i31', art: 'in', fokus: 'r', text: 'Was möchtest du dir für die nächsten Wochen vornehmen?' },
  { id: 'i32', art: 'in', fokus: 'r', text: 'Woran merkst du, dass du gut gelernt hast?' },

  // ---------- Check-out ----------
  { id: 'o01', art: 'out', fokus: 'k', text: 'Was hast du heute über eine andere Person hier Neues erfahren?' },
  { id: 'o02', art: 'out', fokus: 'k', text: 'Mit wem hast du heute zum ersten Mal richtig zusammengearbeitet?' },
  { id: 'o03', art: 'out', fokus: 'k', text: 'Wem möchtest du für heute danke sagen?' },
  { id: 'o04', art: 'out', fokus: 'k', text: 'Was hat dich an jemandem hier heute überrascht?' },
  { id: 'o05', art: 'out', fokus: 'k', text: 'Wen würdest du gern noch besser kennenlernen?' },

  { id: 'o06', art: 'out', fokus: 'p', text: 'Was nimmst du aus dieser Stunde mit?' },
  { id: 'o07', art: 'out', fokus: 'p', text: 'Was ist für dich noch offen oder unklar?' },
  { id: 'o08', art: 'out', fokus: 'p', text: 'Was machst du als Nächstes mit dem, was du heute gelernt hast?' },
  { id: 'o09', art: 'out', fokus: 'p', text: 'Fasse die heutige Stunde in drei Wörtern zusammen.' },
  { id: 'o10', art: 'out', fokus: 'p', text: 'Was war heute das Wichtigste?' },
  { id: 'o11', art: 'out', fokus: 'p', text: 'Welche Frage möchtest du beim nächsten Mal klären?' },
  { id: 'o12', art: 'out', fokus: 'p', text: 'Auf einer Skala von 1 bis 10: Wie gut hast du heute alles verstanden?' },

  { id: 'o13', art: 'out', fokus: 's', text: 'Mit welchem Gefühl gehst du jetzt aus dem Raum?' },
  { id: 'o14', art: 'out', fokus: 's', text: 'Was war heute dein schönster Moment?' },
  { id: 'o15', art: 'out', fokus: 's', text: 'Worauf freust du dich nach dieser Stunde?' },
  { id: 'o16', art: 'out', fokus: 's', text: 'Welches Emoji passt zu dieser Stunde?' },
  { id: 'o17', art: 'out', fokus: 's', text: 'Wenn diese Stunde ein Lied wäre: Welches?' },
  { id: 'o18', art: 'out', fokus: 's', text: 'Was gibst du der Gruppe zum Schluss mit auf den Weg?' },

  { id: 'o19', art: 'out', fokus: 'r', text: 'Was hast du heute über dich selbst gelernt?' },
  { id: 'o20', art: 'out', fokus: 'r', text: 'Was würdest du beim nächsten Mal anders machen?' },
  { id: 'o21', art: 'out', fokus: 'r', text: 'Wie hast du heute zum Gelingen der Gruppe beigetragen?' },
  { id: 'o22', art: 'out', fokus: 'r', text: 'Was war heute anstrengend, und was hat dir dabei geholfen?' },
  { id: 'o23', art: 'out', fokus: 'r', text: 'Wo stehst du jetzt im Vergleich zum Beginn der Stunde?' },
  { id: 'o24', art: 'out', fokus: 'r', text: 'Welcher Gedanke von heute begleitet dich noch eine Weile?' }
];
