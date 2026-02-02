# VeggieVibe

### Kurzbeschreibung des Projekts

VeggieVibe ist eine App, die nicht-vegetarische Rezepte automatisch in vegetarische Alternativen umwandelt. Nutzer fügen einfach einen Rezeptlink von Chefkoch ein, und die App ersetzt Fleischzutaten durch pflanzliche Alternativen mit mehreren Varianten zur Auswahl. Die Idee dahinter: Vielen Menschen fällt es schwer, auf Fleisch zu verzichten oder vegetarische Rezepte zu finden, die ihren Vorlieben entsprechen. VeggieVibe macht den Übergang zur vegetarischen Ernährung einfach und zugänglich, indem es vertraute Gerichte in pflanzliche Versionen verwandelt.  
Durch die intelligente Substitution und Visualisierung von Nährstoffen kann die App dabei helfen, Vorurteile gegenüber vegetarischer Ernährung abzubauen und zu zeigen, dass pflanzliche Gerichte genauso nahrhaft und lecker sein können.

Und so funktioniert es: 
1) Die KI analysiert das Original-Rezept und schlägt drei verschiedene vegetarische Alternativen vor, wobei Nährstoffe, Geschmack und Zubereitungsweise berücksichtigt werden. 
2) Ein detaillierter Nährstoffvergleich zeigt, wie sich die vegetarische Version in Bezug auf Protein, Eisen und Ballaststoffe zum Original verhält.
3) Nutzer können ihre Präferenzen angeben (ausgeschlossene Zutaten, Ernährungsschwerpunkte) und die App passt die Vorschläge entsprechend an. So entsteht ein personalisiertes Kocherlebnis, das den Übergang zur vegetarischen Ernährung erleichtert.

### Voraussetzungen

- Node.js (Version 16 oder höher)
- NPM oder Yarn
- API-Keys:
    - **OpenAI API Key** (für ChatGPT): Erhältlich unter [platform.openai.com](https://platform.openai.com)
    - **FoodData Central API Key**: Kostenlos erhältlich unter [fdc.nal.usda.gov](https://fdc.nal.usda.gov/api-guide.html)
    - Optional: **Ollama** lokal installiert (falls lokale KI gewünscht)

### Anleitung

**1. Frontend (veggie-vibe)**

- Abhängigkeiten installieren:
    
    ```
    npm install
    ```
    
- Entwicklungsmodus starten:
    
    ```
    npm run dev
    ```
    
- Hinweise:
    - Frontend läuft standardmäßig auf Port 5173 (Vite Dev Server).
    - Svelte + Vite für schnelle Entwicklung.
    - API: Chefkoch (Rezeptdaten) & FoodData Central (Nährstoffdaten).
    - Stores (Svelte) für State Management (Favoriten, Profil, Varianten).
    

**2. Backend (veggie-vibe-server)**

- Abhängigkeiten installieren:
    
    ```
    npm install
    ```
    
- Umgebungsvariable konfigurieren:
    - `.env` Datei mit folgendem Inhalt erstellen:
        
        ```
        OPENAI_API_KEY=dein_openai_key
        FOODDATA_API_KEY=dein_fooddata_key
        AI_PROVIDER=chatgpt
        ```
        
    - **AI_PROVIDER** kann auf `chatgpt` oder `ollama` gesetzt werden, um zwischen OpenAI und lokalem Ollama zu wechseln.
        
- Backend starten:
    
    ```
    npm start
    ```
    
    oder
    
    ```
    node index.js
    ```
    
- Hinweise:
    - Backend läuft standardmäßig auf Port 3001.
    - Backend verwendet OpenAI (GPT-4o-mini) für intelligente Rezeptumwandlung.
    - Express-Server mit CORS für Frontend-Backend-Kommunikation.
    - Server-Sent Events (SSE) für Streaming der Rezeptvarianten.

### Feature Umfang

Das Projekt besteht aus vier Hauptseiten: Startseite (convert), Rezeptdetailseite (recipe), Favoriten (favorites) und Profil (profile).

**1. Startseite (Convert)**

- Nutzer fügen einen Rezeptlink von Chefkoch.de ein.
- Nach dem Absenden wird das Rezept analysiert und in drei vegetarische Varianten umgewandelt.
- Während der Konvertierung wird das Sellie-Maskottchen angezeigt. Dieses wechselt von "winkend" zu "essend", um den Ladezustand zu visualisieren als eine persönlichere Alternative zum klassischen Ladebalken.
- Die Umwandlung erfolgt per Streaming (SSE), sodass Varianten nacheinander erscheinen und die Ladezeit für die erste Umwandlung verkürzt ist.

**2. Rezeptdetailseite**

- Nach der Konvertierung werden das vegetarische Rezept mit Titel, Zutaten und Zubereitungsschritten angezeigt.
- Die Haupt-Substitution (z.B. "Tofu statt Hähnchen") wird prominent hervorgehoben mit einer Erklärung, warum diese Zutat gewählt wurde.
- Drei alternative Varianten werden als Buttons angezeigt. Nutzer können zwischen ihnen wechseln, um unterschiedliche pflanzliche Basis-Zutaten auszuprobieren.
- Nährstoffvergleich: Eine Visualisierung zeigt, wie sich die vegetarische Version im Vergleich zum Original verhält:
    - **Protein** (Eiweiß in g)
    - **Eisen** (Eisen in mg)
    - **Ballaststoffe** (Fiber in g)
- Die Nährstoffbalken zeigen den Anteil am durchschnittlichen empfohlenen Tagesbedarf, sowohl für das Original als auch für die vegetarische Variante.
- Ein Herz-Icon ermöglicht es, das Rezept zu den Favoriten hinzuzufügen.

**3. Favoriten-Seite**

- Hier erscheinen alle Rezepte, die auf der Detailseite als Favorit markiert wurden.
- Favoriten werden im Local Storage gespeichert und bleiben über Sitzungen hinweg erhalten.
- Per Klick auf ein Favoriten-Rezept gelangt man direkt zur Detailansicht.

**4. Profil-Seite**

- Nutzer können Zutaten ausschließen, die sie nicht mögen oder nicht essen können (z.B. Tofu, Pilze, Sellerie).
- Ausgewählte Zutaten werden als "Pills" (Kapseln) visualisiert und können durch Klick entfernt werden.
- Es können auch eigene Zutaten hinzugefügt werden.
- Ernährungsschwerpunkt: Nutzer können wählen, ob sie Wert legen auf:
    - **Energie (Protein)** – für aktive Menschen oder Sportler
    - **Konzentration (Eisen)** – bei erhöhtem Eisenbedarf
    - **Lange Sättigung (Ballaststoffe)** – für bessere Verdauung
- Diese Präferenzen werden bei der Rezeptumwandlung berücksichtigt.

### Anhang

**Technologie-Stack:**
- **Frontend**: Svelte 5, Vite, Svelte Stores
- **Backend**: Node.js, Express, CORS
- **KI**: OpenAI GPT-4o-mini / Ollama (Qwen2.5:7b)
- **APIs**: Chefkoch API, FoodData Central API
- **Weitere Tools**: Server-Sent Events (SSE), Local Storage

**Technische Details:**
- **KI-Modell**: Die App nutzt KI (OpenAI GPT-4o-mini oder lokales Ollama) für die intelligente Rezeptumwandlung. Die KI analysiert das Original-Rezept, identifiziert tierische Zutaten und schlägt passende vegetarische Alternativen vor, die Geschmack, Textur und Nährwerte berücksichtigen. Das Backend trackt Token-Usage und Kosten für jede Anfrage, um die API-Nutzung transparent zu machen.
- **Streaming**: Die drei Rezeptvarianten werden per Server-Sent Events (SSE) gestreamt, sodass die erste Variante sofort angezeigt wird, während die anderen noch berechnet werden. Dies verbessert die User Experience erheblich.
- **Sellie-Maskottchen**: Die App verwendet ein eigenes Maskottchen namens Sellie (Knollensellerie), das die App persönlicher und freundlicher gestaltet. Statt eines klassischen Ladebalkens ändern sich Sellies Animationen je nach Status, um visuelles Feedback zu geben.
- **Nährstoffberechnung**: Die App fragt die FoodData Central API ab, um präzise Nährstoffdaten für Zutaten zu erhalten. Ein Cache minimiert redundante API-Aufrufe. Zusätzlich gibt es ein Regelwerk für die Umrechnung von Mengenangaben (z.B. "1 EL" → 15g, "1 Dose" → 240g) und einen Übersetzer, der deutsche Zutatennamen ins Englische übersetzt, da die FoodData Central API englische Begriffe erwartet.
- **Routing**: Die App verwendet ein manuelles Routing-System mit Hash-Navigation, um zwischen den Seiten zu wechseln, ohne die Seite neu zu laden. Dies ermöglicht eine Single-Page-Application (SPA) Architektur.
- **Responsive Design**: Die App ist für Desktop und Mobile optimiert, wobei die Komponenten sich an verschiedene Bildschirmgrößen anpassen.

**Bekannte Limitierungen:**
- Die App funktioniert aktuell nur mit Rezeptlinks von Chefkoch.de.
- Nährstoffdaten sind abhängig von der Verfügbarkeit in der FoodData Central Datenbank. Ungewöhnliche oder sehr spezifische Zutaten werden möglicherweise nicht gefunden.
- Die Qualität der vegetarischen Alternativen hängt stark vom verwendeten KI-Modell ab. OpenAI liefert konsistentere Ergebnisse als Ollama.

**Herausforderungen & Learnings:**
- **Prompt Engineering**: Eine der größten Herausforderungen war es, die richtige Balance im Prompt zu finden zwischen strikten Vorgaben (um sinnlose Ersatzzutaten zu vermeiden) und kreativer Freiheit (um interessante Alternativen zu generieren). Bei der Verwendung von Ollama traten häufiger Probleme mit unrealistischen Mengenangaben auf (z.B. "4 Linsen"), weshalb letztendlich auf OpenAI GPT-4o-mini gewechselt wurde.
- **Daten-Mapping**: Die Nährstoffberechnung war komplexer als erwartet. Bereits kleine Änderungen in Zutatennamen (z.B. "Hähnchenbrust" vs. "Hähnchenbrustfilet") führten zu Problemen beim Mapping mit der FoodData API. Die Lösung war ein umfangreiches Übersetzungs- und Normalisierungs-Regelwerk.
- **Debugging-Strategie**: Die Arbeit mit Console Logs und Terminal-Outputs war essenziell, um Fehler in der Datenverarbeitung und API-Kommunikation zu identifizieren und zu beheben.
- **Responsive Design**: Die Gestaltung für verschiedene Bildschirmgrößen war aufwendiger als gedacht. Es fühlte sich oft an, als würde man die App zweimal designen, einmal für Mobile und einmal für Desktop.

**Mögliche Weiterentwicklungen:**
- **Verbesserung der KI-Ausgabequalität**: Mit mehr Zeit würde die Qualität der Ersatzzutaten-Vorschläge weiter optimiert werden. Durch verfeinerte Prompts und eventuell Fine-Tuning könnten noch präzisere und kreativere vegetarische Alternativen generiert werden.
- **Foto-Upload & OCR**: Ein spannendes Feature wäre die Möglichkeit, Fotos von gedruckten Rezepten (z.B. aus Kochbüchern oder Zeitschriften) hochzuladen. Der Text könnte ausgelesen und automatisch umgewandelt werden. Dies würde die Nutzung deutlich flexibler gestalten, da man nicht auf Online-Rezepte beschränkt wäre.
- **Unterstützung weiterer Rezeptquellen**: Aktuell funktioniert die App nur mit Chefkoch.de. Die Integration weiterer Rezept-Plattformen (z.B. Küchengötter, Lecker.de, Allrecipes) oder die Möglichkeit, Rezepte manuell einzugeben, würde die Flexibilität erhöhen und mehr Nutzern Zugang ermöglichen.