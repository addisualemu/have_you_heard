# Have You Heard?

A mobile-first web page for a QR code. Visitors answer 2–4 quick questions about
Jesus, and their answers lead to one of 24 endings that answers *their* question
with a letter, a story, a video, swipe cards, a timeline, myth-vs-fact cards,
a side-by-side comparison or a guided reflection.

It is a plain static site: HTML, CSS and JavaScript with no build step, no server and no tracking.

## Try it on your computer

The page loads its text from JSON files, so open it through a small local server
rather than by double-clicking `index.html`:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Add `?lang=am` to the address to see Amharic.

## Put it online (free)

**GitHub Pages:** in the repository go to *Settings → Pages*, choose
*Deploy from a branch*, select your branch and the `/ (root)` folder, and save.
After a minute the site is live at `https://<user>.github.io/have_you_heard/`.
Netlify or Vercel also work: drag the folder in, no settings needed.

**QR codes:** make a QR code for the live address. You can print one per language:

- `https://…/have_you_heard/?lang=en`: opens in English
- `https://…/have_you_heard/?lang=am`: opens in Amharic

Without `?lang=`, the site uses the language of the visitor's phone. Visitors can
always switch with the button in the top corner.

## Before printing: settings to change

Edit `js/config.js`:

| Setting | What it does |
|---|---|
| `phoneNumber` | The number the **"Talk to a real person"** button calls. **Currently a placeholder (`+251900000000`).** |
| `contactName` | Optional, e.g. `"Pastor Dawit"`. It's shown under the call button. |
| `shareUrl` | The public address used by **"Send this to a friend"**. |

## How the content is organized

```
content/tree.json      the questions, which answer leads where, and each ending's layout
locales/en.json        all English text: buttons, questions, endings
locales/am.json        the same in Amharic
locales/languages.json the list of languages
```

`tree.json` holds only structure and no text, so a translator never touches it.

### Ending layouts (`"type"` in `tree.json`)

| type | looks like |
|---|---|
| `letter` | a personal letter on paper |
| `read` | short article with headings |
| `story` | a real testimony + supporting text |
| `video` | YouTube video + written summary |
| `cards` | swipeable cards |
| `timeline` | events revealed as you scroll |
| `mythfact` | cards you tap to flip from myth to fact |
| `compare` | two columns side by side |
| `reflection` | slow, line-by-line reflection ending in a prayer |

You can change an ending's layout by changing its `type`, but its text must
match the fields that layout uses. Copy an existing ending of that type as a template.

## Content you still need to supply

**Real stories (3).** These endings show a dashed placeholder box until filled:
`church-hurt`, `hypocrisy`, `suffering`. To add a story, put this inside the
ending in each language file:

```json
"story": {
  "text": ["First paragraph…", "Second paragraph…"],
  "by": "Selam, Addis Ababa"
}
```

Use only real stories, shared with the person's permission.

**Videos (3).** `jesus-60`, `why-need`, `science`. Put the YouTube video ID (the
part after `watch?v=`) in `content/tree.json`:

```json
"jesus-60": { "type": "video", "youtubeId": "abc123XYZ" }
```

To use a different video for one language, add `"youtubeId"` to that
ending in the language's file instead. Videos load only when tapped, which saves visitors' mobile data.

## Adding a language

1. Add it to `locales/languages.json`, e.g. `{ "code": "om", "name": "Afaan Oromoo", "dir": "ltr" }`.
   Use `"dir": "rtl"` for right-to-left scripts such as Arabic.
2. Copy `locales/en.json` to `locales/om.json` and translate the **values** only.
   Never rename the keys.
3. Run the checker (below). It lists anything not translated yet. Untranslated
   text falls back to English, so you can publish a partial translation.

## Checking your changes

After editing any JSON file, run:

```bash
node scripts/validate.mjs
```

It checks that every answer leads somewhere, that no ending is missing, and it
lists any text missing from each language.

## Bible quotations

English quotations are from the **World English Bible**, which is public domain. The Amharic
verse texts follow the traditional Amharic Bible wording as closely as possible, but
**have someone check them against your preferred Amharic Bible before printing.**
