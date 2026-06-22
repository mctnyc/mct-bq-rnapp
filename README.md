# BigQuery Release Notes Hub

A beautiful, premium web application built with **Python Flask** and plain **Vanilla HTML, CSS, and JavaScript** that fetches Google Cloud's BigQuery Release Notes Atom feed and lets you review updates, filter them by category, search by keywords, and draft/share tweets about specific updates directly to X (Twitter).

---

## 🚀 Key Features

*   **Real-time Atom Feed Fetching & Parsing:** Fetches the BigQuery Release Notes from the official XML feed and parses it into structured HTML and text components.
*   **Dual Light/Dark Themes:** Premium dark mode by default with an aesthetic, glowing glassmorphism theme, and a responsive toggle to swap to light mode.
*   **Granular Update Breakdown:** Splits multi-item daily release entries into discrete update cards.
*   **Dynamic Stats Dashboard:** Live counter animation summarizing total updates, features, announcements, and issues/changes.
*   **Instant Searching & Filtering:** Filter by release category (Features, Announcements, Issues, Deprecations, Changed) and search by keywords dynamically in the browser.
*   **Refined Cache System:** Prevents rate-limiting by caching the feed for 5 minutes, with a forced bypass button for explicit updates.
*   **X (Twitter) Draft Composer:** A sleek dialog/modal to edit your update, complete with character counts, a dynamic visual progress indicator, and automatic URL-safe generation pointing to the official source anchor.

---

## 📁 Project Structure

```text
bq-releases-notes/
├── .venv/                  # Python Virtual Environment
├── static/
│   ├── css/
│   │   └── style.css       # Layout styles, CSS color tokens, and theme styles
│   └── js/
│       └── main.js         # Frontend controller, state manager, search, and X composer
├── templates/
│   └── index.html          # HTML view with layouts, stats grid, and dialog portals
├── app.py                  # Flask server, feed caching, and BeautifulSoup parse logic
├── requirements.txt        # Tracked Python dependencies
└── README.md               # App instructions and execution documentation
```

---

## 🛠️ Setup and Execution

Follow these steps to run the application on your machine.

### 1. Set Up Virtual Environment & Dependencies

In your shell (PowerShell or Bash), ensure you have initialized the virtual environment and installed all dependencies from the `requirements.txt`:

```bash
# Activate the virtual environment (Windows PowerShell)
.venv\Scripts\activate

# Or run the installation directly:
.venv\Scripts\pip install -r requirements.txt
```

### 2. Start the Server

Run the Flask application from the root directory:

```bash
.venv\Scripts\python app.py
```

The server will initialize and begin listening on **`http://127.0.0.1:5000`**.

### 3. Open in Browser

Open your browser and navigate to `http://127.0.0.1:5000` to interact with the application.

---

## 📝 Parsing Architecture

The application implements a unique split-parsing algorithm in [app.py](file:///C:/Users/mctuc/Desktop/agy2-projects/agy-cli-projects/bq-releases-notes/app.py):
1. It reads the raw HTML from each feed entry's `content` or `summary` element.
2. It uses `BeautifulSoup` to find categories demarcated by `<h3>` tags (e.g., `<h3>Feature</h3>`, `<h3>Announcement</h3>`).
3. It bundles subsequent sibling elements under that category header until it encounters the next heading.
4. This splits the feed's unified daily logs into discrete cards, enabling **item-level tracking and micro-tweeting** of individual features or issues.

---

## 🐦 Twitter (X) Web Integration

Clicking the **Tweet** button on any update card opens a custom-designed drafting modal:
*   Pre-populates a concise summary containing the release date and the official anchor link matching that date's section.
*   Keeps track of Twitter's **280 character limit** using a dynamic circular progress ring.
*   Once approved, clicking **Post to X** safely encodes the text query string and redirects you to Twitter's web intent (`https://twitter.com/intent/tweet?text=...`) to finalize publishing.
