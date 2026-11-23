
import requests
import os
import concurrent.futures

def downloadFile(url, name):
    try:
        print(f"Started downloading {name}")

        response = requests.get(url, timeout=30)
        response.raise_for_status()

        with open(f"files/file{name}.webp", "wb") as f:
            f.write(response.content)

        print(f"Finished downloading {name}")

    except Exception as e:
        print(f"Download {name} failed: {e}")


if __name__ == "__main__":
    os.makedirs("files", exist_ok=True)

    url = "https://miro.medium.com/v2/resize:fit:640/format:webp/1*xOQ_V3rbyKzTPl2zQsNGQw.jpeg"

    numbers = range(50)

    with concurrent.futures.ProcessPoolExecutor() as executor:
        results = executor.map(
            downloadFile,
            [url] * 50,
            numbers
        )

        for result in results:
            print(result)

    print("All downloads completed!")
