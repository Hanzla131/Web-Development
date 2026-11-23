
import requests
import textwrap
import webbrowser
from datetime import datetime

# ---------- CONFIGURATION ----------
API_KEY = input("Enter your NewsAPI key: ").strip()

BASE_URL = "https://newsapi.org/v2"
HEADLINES_URL = f"{BASE_URL}/top-headlines"
SEARCH_URL = f"{BASE_URL}/everything"

CATEGORIES = {
    "1": ("World News", "world OR international"),
    "2": ("Pakistan News", "Pakistan"),
    "3": ("Sports News", "sports OR cricket OR football"),
    "4": ("Technology News", "technology OR AI"),
    "5": ("Business News", "business OR economy"),
    "6": ("Science & Space", "science OR space"),
    "7": ("Health News", "health OR medicine"),
    "8": ("Entertainment", "movies OR entertainment"),
}

COUNTRIES = {
    "1": ("Pakistan", "pk"),
    "2": ("United States", "us"),
    "3": ("United Kingdom", "gb"),
    "4": ("India", "in"),
    "5": ("Australia", "au"),
    "6": ("Canada", "ca"),
    "7": ("Germany", "de"),
    "8": ("Japan", "jp"),
}


# ---------- DISPLAY ----------
def show_header():
    print("\n" + "=" * 60)
    print("                 DAILY NEWS APP")
    print("=" * 60)


def show_menu():
    show_header()
    print("1.  World News")
    print("2.  Pakistan News")
    print("3.  Sports News")
    print("4.  Technology News")
    print("5.  Business News")
    print("6.  Science & Space")
    print("7.  Health News")
    print("8.  Entertainment")
    print("9.  Headlines by Country")
    print("10. Search Any Topic")
    print("0.  Exit")
    print("-" * 60)


# ---------- FETCH NEWS ----------
def fetch_news(endpoint, params):
    try:
        response = requests.get(
            endpoint,
            params=params,
            headers={"X-Api-Key": API_KEY},
            timeout=15,
        )

        data = response.json()

        if response.status_code != 200:
            print("\nAPI Error:", data.get("message", response.status_code))
            return None

        return data.get("articles", [])

    except requests.RequestException as error:
        print("\nNetwork error:", error)
        return None

    except ValueError:
        print("\nThe server returned an invalid response.")
        return None


# ---------- FORMAT ARTICLES ----------
def display_articles(articles, heading):
    print("\n" + "=" * 60)
    print(f"  {heading.upper()}")
    print("=" * 60)

    if not articles:
        print("No articles found.")
        return

    for number, article in enumerate(articles, start=1):
        source = article.get("source") or {}
        source_name = source.get("name") or "Unknown source"

        title = article.get("title") or "Title unavailable"
        description = article.get("description") or "No description available"
        url = article.get("url") or ""
        published = article.get("publishedAt") or ""

        if published:
            try:
                date = datetime.fromisoformat(
                    published.replace("Z", "+00:00")
                ).strftime("%d %b %Y, %H:%M UTC")
            except ValueError:
                date = published
        else:
            date = "Unknown date"

        print(f"\n[{number}] {title}")
        print("-" * 60)
        print(f"Source: {source_name}")
        print(f"Published: {date}")
        print("\n" + textwrap.fill(str(description), width=60))

        if url:
            print(f"\nRead more: {url}")

        print("-" * 60)

    # Offer to open an article
    while True:
        choice = input(
            "\nEnter article number to open, or 0 to return: "
        ).strip()

        if choice == "0":
            break

        if choice.isdigit() and 1 <= int(choice) <= len(articles):
            link = articles[int(choice) - 1].get("url")

            if link:
                webbrowser.open(link)
                print("Opening article in your browser...")
            else:
                print("This article has no available link.")
        else:
            print("Invalid choice. Try again.")


# ---------- SEARCH FUNCTIONS ----------
def search_everything(query, heading):
    params = {
        "q": query,
        "language": "en",
        "sortBy": "publishedAt",
        "pageSize": 7,
    }

    articles = fetch_news(SEARCH_URL, params)

    if articles is not None:
        display_articles(articles, heading)


def country_headlines():
    print("\n--- HEADLINES BY COUNTRY ---")

    for number, (name, code) in COUNTRIES.items():
        print(f"{number}. {name}")

    choice = input("Choose a country: ").strip()

    if choice not in COUNTRIES:
        print("Invalid country selection.")
        return

    name, code = COUNTRIES[choice]

    params = {
        "country": code,
        "pageSize": 7,
    }

    articles = fetch_news(HEADLINES_URL, params)

    if articles is not None:
        display_articles(articles, f"{name} Headlines")


# ---------- MAIN APP ----------
def main():
    if not API_KEY or API_KEY == "YOUR_NEW_API_KEY":
        print("Please add your NewsAPI key to the API_KEY variable.")
        return

    while True:
        show_menu()
        choice = input("Enter your choice: ").strip()

        if choice == "0":
            print("\nThanks for using Daily News App. Goodbye!")
            break

        elif choice in CATEGORIES:
            heading, query = CATEGORIES[choice]
            search_everything(query, heading)

        elif choice == "9":
            country_headlines()

        elif choice == "10":
            topic = input("What topic do you want to search? ").strip()

            if topic:
                search_everything(topic, f"Search: {topic}")
            else:
                print("Please enter a topic.")

        else:
            print("Invalid option. Please choose from the menu.")


if __name__ == "__main__":
    main()

