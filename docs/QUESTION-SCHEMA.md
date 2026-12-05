# Writing question banks for Bubblesheet

This is the only file a question author (human or AI) needs. Don't read or change `assets/app.js`.

## How to add questions

1. Read the existing files in `bank/`. Reuse their topic names, and don't repeat a scenario that's already there.
2. Create `bank/<bank-id>.json` (one file per set, 10–40 questions), or append to an existing bank.
3. Run `node scripts/build.mjs --check`. Fix every `ERROR` line; warnings are advisory.
4. Commit to `main` with a message like `Add bank: <title>`. GitHub Actions re-runs the check and publishes in about a minute. If the check fails, nothing is published and the live site stays as it was.

No list or index needs updating: the build finds every `bank/*.json` file.

### Writing without access to the repository (e.g. another AI tool)

- **Output:** one complete JSON file in a single code block, named `bank/<bank-id>.json`. The user uploads it in GitHub: open `bank/`, then **Add file**, then **Upload files**.
- **Bank ID and prefix:** use a date-stamped bank id such as `cardiology-20261113` and a matching ID prefix such as `card1113`. This avoids clashing with banks you can't see.
- **Topics:** follow "Choosing topics" below, using its list of topic names.
- **Check before output:** you can't run `build.mjs`, so check the rules yourself:
  - Options are in alphabetical order.
  - Each SBA has exactly one `correct: true`.
  - Each CDP's `select` equals its number of options with `score` above 0.
  - Every table row has as many cells as its `head`.
  - The JSON is valid.
  - No field names an attached file, gives its page or slide numbers, or quotes it (see "Citing attached references").
- **Private references:** if reference files were attached, give a second code block after the bank: the private references file `refs/<bank-id>.json` (format under "Citing attached references"). The user uploads it to the private answers repository, not to this one.
- **Images:** only if the user asks for them. Follow "Images" below, and give the image list it describes.
- **Questions to check:** finish with a list of question IDs the user should check by hand: every question with an image, and any you're unsure about.

## Rules that protect people's saved answers

- **Never change a published question's `id`.** Answers are stored against it.
- **Never reorder, insert or delete options in a published question.** Saved answers store option positions. For a small wording fix, edit the text in place. For anything that changes the meaning, add a new question with a new `id` and delete the old one.
- Deleting a question is safe. Its past answers are kept but stop counting.
- IDs are unique across all banks: `<bank prefix>-s01`… for SBA, `<bank prefix>-c01`… for CDP.

## File shape

```json
{
  "schema": 1,
  "bank": {
    "id": "rheum-renal-01",
    "title": "Rheumatology and Renal, set 1",
    "description": "One or two sentences on scope and level.",
    "created": "2026-11-07",
    "reviewBy": "2027-11-07",
    "sources": ["Therapeutic Guidelines (Rheumatology)", "..."]
  },
  "questions": [ { "...": "see below" } ]
}
```

| Bank field | Required | Notes |
|---|---|---|
| `schema` | yes | Always `1`. |
| `bank.id` | yes | Lowercase letters, digits and hyphens. Unique across banks. |
| `bank.title` | yes | Shown in the app. |
| `bank.description`, `bank.sources` | no | For authors and reviewers. |
| `bank.created`, `bank.reviewBy` | no | `YYYY-MM-DD`. After `reviewBy`, the app shows "content review overdue" under each answer. |

## Question fields

| Field | SBA | CDP | Notes |
|---|---|---|---|
| `id` | yes | yes | See ID rules above. |
| `format` | `"sba"` | `"cdp"` | Single best answer or clinical decision problem. In the app's RACGP paper style these are labelled AKT and KFP. |
| `select` | – | yes | How many options to choose (1–8). It must equal the number of options with `score` above 0. |
| `exams` | optional | optional | Exam tags for filtering, e.g. `["RACGP"]`, `["ALS1"]`, `["RACP"]`. Never shown during a question. |
| `topics` | yes | yes | 1 to 3 names from the list under "Choosing topics". The first is the question's home topic. |
| `subtopic` | recommended | recommended | e.g. `"Gout"`. Shown after answering. |
| `source` | optional | optional | The published guideline or reference that supports the answer, with its year. Shown after answering. Public: never a private file, page number or quote. |
| `stem` | yes | yes | Array of paragraph strings. |
| `tables` | optional | optional | `[{ "caption": "optional", "head": ["Test","Result","Reference"], "rows": [["Sodium","134 mmol/L","135–145"]] }]`. Every row has as many cells as `head`. |
| `images` | optional | optional | Only when the answer depends on seeing an image. 1–4 entries, shown below the stem. See "Images". |
| `lead` | yes | yes | The question sentence, e.g. "What is the MOST appropriate next step?" For CDP, don't write "Select 3" in the lead; the app adds it. |
| `options` | 4–12 | 6–20 | In alphabetical order (numeric order where options differ only by a number). Each option is `{ "text": "...", "why": "..." }`. |
| `options[].correct` | exactly one `true` | – | SBA only. |
| `options[].score` | – | 0–3 each | CDP only. 1 for a correct option, 2 for a critical one. |
| `options[].critical` | – | optional `true` | CDP only, with `score` 2 or 3. Usually 1 per question, at most 2. |
| `keyPoint` | yes | yes | One or two sentences: the take-home rule. |
| `reviewBy` | optional | optional | Overrides the bank date for this question. |
| `penalty` | – | optional | Share of the item lost per extra option chosen. Default 0.245 (0.35% of a 70-item paper). |

Scoring: SBA scores 1 or 0. CDP scores (sum of chosen option scores ÷ sum of all positive scores) − penalty × options chosen beyond `select`.

## Choosing topics

Topics drive the app's filters and the question tracker, which counts each question once, under its **first** topic. The rules follow how RACGP's public exam reports file questions.

**Rule 1. The first topic is the area the question tests**, chosen in this order:
1. **A female-specific problem goes to its own area, never to a body system:**
   - `Pregnancy and reproductive health`: pregnancy and the postpartum period, conditions in pregnancy (for example thyroid disease or hypertension in pregnancy), preconception care, contraception, fertility and subfertility, pregnancy loss, abortion.
   - `Women's health`: gynaecology, menstrual problems and amenorrhoea, menopause, cervical screening, breast conditions (including breast cancer care).
2. **A sexually transmitted infection, or a question about sexual or gender health in anyone, goes to `Sexual health`.**
3. **Otherwise, the body system or discipline**, for example `Cardiology` or `Respiratory`. This applies to children too: a child with asthma is `Respiratory`.
4. **`Paediatrics` comes first only for a problem of childhood itself** that fits no body system: newborn and infant checks, growth and development, immunisation schedules, child protection, behaviour.

**Rule 2. A female patient doesn't make a question women's health.** A woman with asthma, gout or lupus nephritis is tagged by her condition, with no `Women's health` tag.

**Rule 3. Tag every patient younger than 18 with `Paediatrics`** (neonates, children and adolescents), as the last topic unless Rule 1 already put it first. Take the age from the stem. No other question gets `Paediatrics`.

**Rule 4. Optional extra topics:**
- At most one more body system, and only when the question tests that area substantially too, for example `["Pregnancy and reproductive health", "Endocrinology"]` for thyroid disease in pregnancy.
- `Young adult medicine`, in RACP banks only, for patients aged 16 to 24.
- Never more than 3 topics. Never repeat the first topic in other words (for example, no `Obstetric medicine` after `Pregnancy and reproductive health`).

**Topic names.** Use exactly these spellings. `Musculoskeletal` covers injuries, fractures, sports and overuse problems, back and neck pain, bone disease and childhood hip and limb problems; `Rheumatology` covers inflammatory, crystal and autoimmune joint and connective tissue disease. Add a name only for an area none of them covers, and tell the user so it can be added to the tracker.

| Group | Names |
|---|---|
| Body systems and disciplines | `Addiction medicine`, `Cardiology`, `Dermatology`, `Ear, nose and throat`, `Emergency medicine`, `Endocrinology`, `Gastroenterology`, `Genetics`, `Haematology`, `Immunology`, `Infectious diseases`, `Men's health`, `Mental health`, `Musculoskeletal`, `Neurology`, `Older persons' health`, `Oncology`, `Ophthalmology`, `Palliative care`, `Renal`, `Respiratory`, `Resuscitation`, `Rheumatology` |
| Female-specific and sexual health | `Pregnancy and reproductive health`, `Sexual health`, `Women's health` |
| Patient group | `Paediatrics`, `Young adult medicine` (RACP banks only) |

**Examples:**

| Question | `topics` |
|---|---|
| Gestational diabetes screening | `["Pregnancy and reproductive health", "Endocrinology"]` |
| Cervical screening after a transplant | `["Women's health"]` |
| Chlamydia in a 20-year-old man | `["Sexual health"]` |
| Gout in a 60-year-old woman | `["Rheumatology"]` |
| Slipped upper femoral epiphysis in a 12-year-old | `["Musculoskeletal", "Paediatrics"]` |
| Bronchiolitis in a 7-week-old | `["Respiratory", "Paediatrics"]` |
| Bruising in a non-mobile infant | `["Paediatrics"]` |
| Acute rheumatic fever in a 17-year-old (RACP bank) | `["Infectious diseases", "Young adult medicine", "Paediatrics"]` |

## Images

Add an image only when the question can't be answered correctly without seeing it, such as a rash, an ECG or an X-ray. No other question has an image. Add images only when the user asks for them.

**Allowed images. Use only these:**
- **A copy of a published image whose licence allows sharing it in a public repository:** public domain, CC0, or a Creative Commons licence. Non-commercial (NC) licences are allowed, because Bubblesheet is free and non-commercial.
- **An image drawn by code from real or defined data**, such as an ECG drawn from a recorded waveform, a spirometry loop, a growth chart or a graph of results. If the data come from a published dataset, credit it and use its licence. If you defined the numbers yourself, use `"Original"`.

**Never use:**
- An AI-generated picture of a patient, lesion, scan or tracing.
- An image with no licence, or one that doesn't allow sharing.
- A photo of a patient that isn't already published under an allowed licence.

**Follow the licence and the source's own terms exactly:**
- Word the `credit` as they ask, with the links they ask for.
- Keep any watermark.
- With a "no derivatives" (ND) licence, don't crop, annotate or otherwise edit the image. Resizing and changing the file format are fine.
- With a "share alike" (SA) licence, nothing extra is needed. Bubblesheet shares the image under the same licence.

**Nothing shown before answering may give the answer away.**
- The file name, `alt` and the visible text of `credit` must not name or hint at the diagnosis.
- Nor may the address of a link in `credit`, because a computer shows it on hover. Link `credit` only to a site's home page (such as `https://example.org`), even when the source's terms ask for a link to the image's own page. That link goes in `source`, which appears only after answering, so every requested link is still on screen once the question is answered.
- Copy `source` exactly as the page's address bar shows it. Never shorten or edit a page address to hide the diagnosis: a shortened address may not open the same page. The build warns when a `credit` link isn't a home page.
- Put the diagnosis in `caption`, which also appears only after answering.

**Fields** (each entry in `images`):

| Field | Required | Notes |
|---|---|---|
| `file` | yes | `<question id>-<n>.<ext>`, such as `cr02-s04-1.jpg`. Allowed types: jpg, png, webp or svg. Stored in `bank/img/`. Under 400 KB is best; the limit is 1 MB. |
| `alt` | yes | 10–300 characters describing what the image shows, without the diagnosis, such as "Photo of a raised, scaly plaque on an elbow". |
| `credit` | yes | Shown under the image at all times. Write links as `[link text](https://…)`; they appear as short hyperlinks. |
| `licence` | yes | One of: `CC BY 4.0`, `CC BY-SA 4.0`, `CC BY-NC 4.0`, `CC BY-NC-SA 4.0`, `CC BY-NC-ND 4.0` (or the 3.0 versions, with a country code such as `NZ` if the licence has one), `CC0 1.0`, `Public domain` or `Original`. Add ` (modified)` when the source says it changed the standard licence terms, such as `CC BY-NC-SA 3.0 (modified)`. |
| `licenceUrl` | yes, except for `Public domain` and `Original` | The licence's web page. |
| `source` | yes, except for `Original` | The page the image was taken from. Shown as a link after answering. |
| `caption` | optional | Shown after answering, such as "Erythema migrans, 6 days after a tick bite". |

```json
"images": [{
  "file": "cr02-s04-1.jpg",
  "alt": "Photo of a round red patch with a paler centre on the back of a thigh",
  "credit": "Case courtesy of Dr A Smith, [Example Atlas](https://example.org), case 12345",
  "licence": "CC BY-NC-SA 3.0 (modified)",
  "licenceUrl": "https://creativecommons.org/licenses/by-nc-sa/3.0/",
  "source": "https://example.org/cases/12345",
  "caption": "Erythema migrans, 6 days after a tick bite"
}]
```

**Getting the file in.** An AI usually can't download images. Write the question with its `images` entry, then give the user this image list, one line per image:
- The question ID.
- The file name to save it as.
- The exact page to download it from.
- What to check: that it shows the finding the question depends on, and that the credit and licence match the page.
- Whether you could open the page. If you couldn't, name each credit detail the user must confirm there.

The user uploads each file to `bank/img/`. Until a file is there, the build holds that question back from the live site with a warning, so the rest of the bank still publishes. Code-drawn images can be committed directly.

**What the build checks:** the file name and type, the size, the required fields, the licence wording, that links use https, images that no question uses, and warnings when `alt`, the `credit` text or a `credit` link's address shares a word with the answer, or when a `credit` link isn't a site's home page.

## Private banks and CT questions

Some banks must not be readable on the public site, for example CT questions built on a private scan. These are encrypted, and only people given the key can open them.

**How it works**
- `bank/private/<id>.enc.json` holds only ciphertext. A random content key encrypts the gzipped JSON with AES-256-GCM; that key is wrapped for each recipient key (P-256 ECDH, HKDF-SHA256, AES-GCM).
- `bank/private/keys.json` lists the recipients' public keys. Never put a secret key in the repository.
- In the app, **Settings**, then **Private question banks**: paste the key (`bsk1-…`) and tap **Unlock**. The key is saved on that device for every profile there, and the banks open in the browser.
- The build refuses any file in `bank/private/` that isn't an encrypted envelope, and adds the encrypted files to the manifest.

**Workflow** (run from the repository folder; keep every plaintext file and secret key outside the repository):
```
node scripts/private-bank.mjs keygen --out <file outside the repo> --label key-2   # once per recipient
node scripts/private-bank.mjs encrypt <outside>/ct-lung-01.plain.json             # checks a bank, then writes bank/private/ct-lung-01.enc.json
node scripts/private-bank.mjs decrypt bank/private/ct-lung-01.enc.json --key-file <file>
```
`encrypt` runs `node scripts/build.mjs --check-plain <file>` on banks first. After `keygen` adds a recipient, encrypt every private file again so the new key can open them. A plaintext private bank has the usual file shape.

**CT questions** (private banks only; the build rejects `ct` in a public bank). The question has no `images`; instead:

| Field | Notes |
|---|---|
| `ct.atlas` | ID of an encrypted CT atlas (`kind: "ct-atlas"`) in `bank/private/`: image path, size, scale, segment masks and landmarks. |
| `ct.seg` | Keyed target: `RB1`–`RB10`, `LB1+2`, `LB3`–`LB10`. |
| `ct.lesion` | `{ s, x, y, d, seed }`: centre slice (may be fractional), centre in image pixels, diameter in mm (4–60), integer seed for its shape and texture. |
| `ct.start` | Optional slice shown first. Defaults to the lesion's centre slice. |
| `ct.tier` | Optional note of the placement rules used: `standard`, `thin`, or `route` (bronchoscopic route questions: 15 to 30 mm nodules, edges at least 10 mm from the pleura, within reach of the segmental bronchus). |

The slices themselves are JPEGs in the private answers repository (`ct/axial/001.jpg` onwards), fetched with the profile's token, so CT questions need a connected profile. The nodule is drawn in the browser. After answering, the viewer shows the segment colours, the nodule outline and (on request) landmarks.

**Sagittal view (optional).** The viewer has **Axial**, **Sagittal** and **Both** buttons, on the question and after answering; the choice is remembered on the device. Sagittal planes are pre-rendered JPEGs in the private answers repository at `ct/sagittal/`, named `x0256.jpg` (the axial image column the plane passes through, four digits), with an `index.json` beside them:

```json
{ "schema": 1, "plane": "sagittal", "w": 798, "h": 839, "xs": [96, 100, 104], "step": 4, "name": "x{x:04d}.jpg", "built": "2026-12-05T10:00:00+11:00" }
```

- Make both the JPEGs and `index.json` with `ct_to_jpeg.py sagittal <folder>` from the segment editor's "Plain CT only" sagittal export (`sagittal_plain/sagittal_x0256.png`): front of the chest on the left, head at the top, one plane per listed column, the full slice range top to bottom.
- `w` must equal the axial image height (front to back) and `h` covers slices `first` to `last` of the atlas evenly; the app maps rows to slices with `(n - first + 0.5) × h / slices`.
- The nodule, segment colours and landmarks on the sagittal view come from the same atlas (masks are resampled in the browser), so the atlas needs no change. An atlas may override the location with `images.sagittal: { "path": "ct/sagittal/", "index": "index.json" }`.
- `built` changes the browser cache key, so a re-uploaded set replaces the old one. Without `index.json` the Sagittal button shows a message instead of images. CT questions only join a paper when their bank is chosen in **Build a paper**, from the CT card on the dashboard, by question ID, or in **Redo mistakes** and flagged papers.

## Minimal examples

```json
{
  "id": "gen01-s01",
  "format": "sba",
  "exams": ["RACGP"],
  "topics": ["Endocrinology"],
  "subtopic": "Thyroid",
  "stem": ["Ana Silva, 34, ..."],
  "tables": [{ "head": ["Test", "Result", "Reference"], "rows": [["TSH", "< 0.01 mU/L", "0.4–4.0"]] }],
  "lead": "What is the MOST likely diagnosis?",
  "options": [
    { "text": "Graves disease", "correct": true, "why": "..." },
    { "text": "Postpartum thyroiditis", "why": "..." },
    { "text": "Subacute thyroiditis", "why": "..." },
    { "text": "Toxic multinodular goitre", "why": "..." }
  ],
  "keyPoint": "..."
}
```

```json
{
  "id": "gen01-c01",
  "format": "cdp",
  "select": 3,
  "exams": ["RACGP"],
  "topics": ["Renal"],
  "subtopic": "AKI",
  "stem": ["..."],
  "lead": "Which THREE actions are MOST appropriate now?",
  "options": [
    { "text": "Cease ibuprofen", "score": 2, "critical": true, "why": "Critical: ..." },
    { "text": "Repeat EUC within 24–48 hours", "score": 1, "why": "..." },
    { "text": "Withhold metformin", "score": 1, "why": "..." },
    { "text": "Arrange admission for IV fluids", "score": 0, "why": "..." },
    { "text": "Cease atorvastatin", "score": 0, "why": "..." },
    { "text": "Request an urgent renal ultrasound", "score": 0, "why": "..." }
  ],
  "keyPoint": "..."
}
```

(Option order in these examples is shortened for space. Real files must be alphabetical.)

## Item-writing method

These are the conventions of the RACGP written papers, and the NBME item-writing standard behind them. They suit any college exam.

- **Age range by exam:**
  - `RACGP`: all ages. Most stems are adults, with a regular share of infants, children, adolescents and older adults, as on the real papers. A paediatric stem has a named carer. Doses are by weight where the guideline uses weight-based dosing, and the stem gives the weight.
  - `RACP`, especially Advanced Training: adults plus young adults aged 16 to 18 years.
  - Others: adults unless the user says otherwise.
- **Stem:** a named patient with age and occupation (or school year, for a child), then history, past history, medicines with doses, examination, and results in a table with reference ranges. Australian setting, metric units (mmol/L, g/L), generic drug names and Therapeutic Guidelines doses. Anything not stated is assumed normal or negative. The setting is metropolitan unless stated otherwise.
- **Lead-in:** positive, with capitalised MOST ("What is the MOST appropriate…"). Never NOT, EXCEPT, "all of the above" or "none of the above". The question must be answerable with the options covered.
- **Options:** homogeneous (all diagnoses, or all drugs with doses), alphabetical, with no cueing (the key is not the longest option and there is no grammatical mismatch).
- **No logical elimination.** Every option must be consistent with the stem's facts and with any plan the stem has already committed to. A candidate should not be able to discard an option by logic alone, without clinical knowledge. Before saving, test each distractor: could someone with no medical knowledge rule it out just from the stem or from the other options? If yes, rewrite it as a clinically plausible wrong answer. Common forms:
  - An option that contradicts a stem fact or plan. Example: the stem says a second serology sample is planned in 2 weeks, and an option reads "IgM positive on the first sample, with no second sample".
  - An option of a different kind from the rest, such as a plan among results, or a drug among investigations.
  - Two options that are opposites, so one of them must be the key.
  - An option that repeats the stem's wording.
  - An absolute ("always", "never") in a field where nothing is absolute.
  
  Fix by replacing the option with one that has the same form as the key and fails only on clinical grounds. For the serology example: "Ross River virus IgM positive on both samples, with IgG negative on both samples". This is a possible false-positive IgM with no seroconversion, so it is wrong only for a candidate who knows the confirmation criteria.
- **Exactly one defensible key.** Use stem facts to rule out rival answers (an HbA1c of 9.4% rules out systemic steroid, a patient who declines antibiotics, a vaccine already given). Leave out options that experts could argue either way.
- **Distractors on purpose:** right answer for the wrong diagnosis; right drug at the wrong dose or duration; right concept for the wrong drug; correct only in another setting; correct but premature; unsafe delay; over-investigation; a rule applied outside its scope.
- **CDP:** the stem states actions already taken, to push the candidate to the next decision. There are 2–6 keyed answers, with one critical answer worth 2. Low-value care scores 0.
- **Difficulty (RACGP standard):** aim at a borderline-competent independent GP, not a specialist and not a medical student.
  - Test common or important presentations and the decision that changes the outcome, not rare trivia.
  - The key should need at least two steps: recognise the problem, then choose the action or interpret the result.
  - At least two distractors should be options that a partly prepared candidate would pick. Use the distractor types listed above.
  - Benchmark against RACGP's sample questions and Self-Assessment Progress Test (SAPT) items. If an item is easier than these, or answerable by logic, rewrite it.
- **Explanations (`why`):** one line for each option. Write longer ones for the key and for traps.
  - Start a trap with "Common trap:". Where it fits, name the error in a few words before explaining it, for example "Common trap: the 30–34 °C rule applied below 30 °C. Below 30 °C, adrenaline is withheld."
  - Other labels, only when they fit: "Correct but premature:", "Unsafe delay:", "Unsafe:" and "Not needed:".
  - Start a critical CDP answer's `why` with "Critical:".
  - Don't use "Often chosen." or "The common trap.". Readers who picked the option took "Often chosen" as a comment on their choice, and how often an option is chosen isn't known.
- **Tone:** plain Australian English, no em-dashes, and no filler words (delve, pivotal, crucial, robust).
- **Citing attached references.** This repository and its website are public, so attached material is cited in two places.
  - **Public, in the bank:** `source` names the published guideline that supports the answer, with its year, e.g. `"Therapeutic Guidelines: Rheumatology (gout)"` or `"SOMANZ Hypertension in Pregnancy Guideline (2023)"`. No field in a bank (`source`, `why`, `keyPoint`, `bank.sources`, `description`) may name a user's file, course, lecture deck, recall paper or past exam, give its page or slide numbers, or quote it. Write everything in your own words.
  - **Exception, AJGP collections:** AJGP articles may be cited with the theme and number of the collection they come from, e.g. `"AJGP Women's Health 1: Assessment of female fertility in the general practice setting (2020)"`, because the articles themselves are public. Still give each article's own title and year.
  - **Private, in a separate file:** the exact location goes in `refs/<bank-id>.json`, which the user uploads to the private answers repository. Signed-in users see it after answering, under "Your reference".
    ```json
    {
      "schema": 1,
      "bank": "cardiology-20261113",
      "sources": ["Lecture deck: Heart failure", "College recall paper 2022a"],
      "refs": {
        "card1113-s01": { "source": "Heart failure deck, slide 14", "quote": "Optional short direct quote, under about 25 words." }
      }
    }
    ```
  - Cite only a location you actually read. Never guess a page or slide number. Leave a question out of `refs` if the attachments don't cover it.
  - AI assistants with access to this repository still can't reach the private repository: give the refs file to the user as a code block or file to upload.
- **Check facts** against the source decks and current guidelines. Prefer current guidelines when they conflict with an older manual, and say so in the `why`.
