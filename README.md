# Balkan Lingo

A free app for learning Serbian from scratch, in small steps. It runs in the browser, can be installed on your phone and also works offline.

**[Try the app](https://balkan-lingo-app.netlify.app)**

## How it started

I wanted to learn Serbian fluently, at my own pace, so I built my own app.

The first lessons moved too fast: at one point, an exercise asked me for "račun" (the bill) without ever having shown it to me. That is where the rule behind every lesson came from: **no word appears in an exercise before it has been taught.**

My mum is Serbian, and she helped me check that the Serbian texts in all 10 chapters are correct.

## What's inside

- **80 lessons in 10 chapters**: "first steps", "travel", "everyday life", "food and drink", "things around you", "past and future", "people", "body and emotions", "on the road", "like the locals". Every chapter ends with a review.
- **Varied exercises**: pick the answer, match pairs, put words in order, translate. Whatever you got wrong comes back at the end of the lesson, without making you start over.
- **Pronunciation**: new words and the sentences you say out loud have a listen button. The voice is generated with ElevenLabs.
- **Speaking**: at the end of each lesson you say a sentence out loud and the app checks whether it was understood. You can skip it, and a failed attempt doesn't count as a mistake.
- **Motivation**: a daily streak, bonuses for consecutive correct answers and a leaderboard where the points are called, naturally, rakija.
- **Interface in Romanian and English**, with light and dark themes.

There are no ads, and you don't need an account with an email or password.

## How I built it

I chose plain HTML, CSS and JavaScript, with no framework and no build step. For an app this size that is enough, it loads quickly, and what I write in the files is exactly what reaches the browser.

**Lessons are data, not code.** Each lesson is a JSON file with a list of exercises, and the app has one function for each type:

```json
{
  "type": "choice",
  "question": "Ce înseamnă „hvala”?",
  "options": ["salut", "mulțumesc"],
  "answer": "mulțumesc"
}
```

(In English: "What does 'hvala' mean?", with the options "hi" and "thank you".)

For a new lesson I write a file and add it to `index.json`. The lessons are written in Romanian, and the English translation is kept separately, in `en.json`.

**Working offline.** A service worker saves the app and all the lessons on the first visit. Recordings are saved as you open the lessons, together with those of the next lesson.

**Progress.** It is kept on the device, in two places, so the app can repair itself if one copy gets damaged. It can also be saved to a file, for moving to another phone.

**Speaking.** The browser turns your voice into text, and the app compares it with the expected sentence. It also accepts Cyrillic and forgives small differences, but not a different word. It does not grade your accent.

**Sounds.** The effects are not audio files. They are generated in code with Web Audio: a tamburica, trumpets and a drum, in a scale used in Balkan music. Each consecutive correct answer continues the same melody.

**Leaderboard.** It uses Firebase, with an anonymous account for each device. The rules in `firestore.rules` let each player change only their own row and limit how fast a score can grow.

**Security.** The `_headers` file contains a strict policy (CSP): only the app's own code runs, and external connections are allowed only to the Firebase services it uses. Player names are only ever displayed as text.

## Project structure

| File | Role |
|--------|-----|
| `index.html` | the page skeleton |
| `app.js` | the app logic |
| `app.css`, `theme.js` | the look and the theme |
| `sounds.js` | the sounds generated in code |
| `sw.js` | offline support |
| `ui.json` | the interface texts, in Romanian and English |
| `lessons/sr/` | the Serbian lessons, their translation and the recordings |
| `firestore.rules` | the leaderboard rules |
| `_headers` | the security rules for Netlify |

## Running it locally

All you need is a simple local server, for example the one that comes with Python:

```
python -m http.server 8123
```

Then open `http://localhost:8123`.

## Known limits

- The speaking exercises depend on the browser's speech recognition. I tested them in Chrome, on PC; where it isn't available, you say the sentence and move on.
- The score is calculated on the device, so the leaderboard is for fun, not for serious competition.

## What's next

More Serbian lessons, then Croatian and Bosnian, which already appear in the app as "Coming soon".
