from flask import Flask, jsonify, render_template, request
import feedparser
from bs4 import BeautifulSoup
import requests
import time
import os

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache to prevent hitting Google feed rate limits unnecessarily
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION_SECONDS = 300 # 5 minutes cache

def parse_entry_content(content_html):
    """
    Parses the entry HTML content, separating sections by their category headers (H1-H6).
    Returns a list of dictionaries with 'type', 'html', and 'text'.
    """
    soup = BeautifulSoup(content_html, 'html.parser')
    updates = []
    
    current_type = "General"
    current_elements = []
    
    # Iterate through child nodes to group paragraphs/lists under the nearest preceding header
    for child in soup.contents:
        if child.name in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            if current_elements:
                html_str = "".join(str(e) for e in current_elements).strip()
                # Use spaces for breaks to avoid squishing words
                text_str = BeautifulSoup(html_str, 'html.parser').get_text(separator=" ").strip()
                updates.append({
                    "type": current_type,
                    "html": html_str,
                    "text": text_str
                })
                current_elements = []
            current_type = child.get_text().strip()
        elif child.name is not None:
            current_elements.append(child)
            
    # Add final section
    if current_elements:
        html_str = "".join(str(e) for e in current_elements).strip()
        text_str = BeautifulSoup(html_str, 'html.parser').get_text(separator=" ").strip()
        updates.append({
            "type": current_type,
            "html": html_str,
            "text": text_str
        })
        
    return updates

def fetch_and_parse_releases():
    """
    Fetches the BigQuery XML feed and parses it into structured JSON.
    """
    # Fetch feed using requests to ensure we set user-agent and handle request timeout
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
    response = requests.get(FEED_URL, headers=headers, timeout=10)
    response.raise_for_status()
    
    feed = feedparser.parse(response.text)
    
    parsed_entries = []
    unique_types = set()
    
    for entry in feed.entries:
        title = entry.get("title", "Unknown Date")
        link = entry.get("link", "")
        entry_id = entry.get("id", "")
        
        # Get raw content or summary
        content_html = ""
        if "content" in entry and len(entry.content) > 0:
            content_html = entry.content[0].value
        elif "summary" in entry:
            content_html = entry.summary
            
        updates = parse_entry_content(content_html)
        
        # Gather types
        for u in updates:
            unique_types.add(u["type"])
            
        parsed_entries.append({
            "date": title,
            "link": link,
            "id": entry_id,
            "updates": updates
        })
        
    return {
        "releases": parsed_entries,
        "types": sorted(list(unique_types)),
        "source": FEED_URL,
        "last_updated": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime())
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    bypass_cache = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    # Return cache if valid and refresh not forced
    if not bypass_cache and cache["data"] and (current_time - cache["last_fetched"] < CACHE_DURATION_SECONDS):
        return jsonify({**cache["data"], "cached": True})
        
    try:
        data = fetch_and_parse_releases()
        cache["data"] = data
        cache["last_fetched"] = current_time
        return jsonify({**data, "cached": False})
    except Exception as e:
        # Fallback to cache if request fails, otherwise return error
        if cache["data"]:
            return jsonify({
                **cache["data"],
                "cached": True,
                "warning": f"Failed to fetch live feed ({str(e)}). Displaying cached data."
            })
        return jsonify({"error": f"Failed to fetch BigQuery release notes: {str(e)}"}), 500

if __name__ == '__main__':
    # Run in debug mode for development
    app.run(debug=True, port=5000)
