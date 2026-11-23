class Book:
    def __init__(self, title, author):
        self.title = title
        self.author = author
        self.is_available = True

    def __str__(self):
        status = "Available" if self.is_available else "Borrowed"
        return f"{self.title} by {self.author} - {status}"

    def __repr__(self):
        return (
            f"Book("
            f"title={self.title!r}, "
            f"author={self.author!r}, "
            f"is_available={self.is_available!r}"
            f")"
        )


class Library:
    def __init__(self):
        self.books = []

    def add_book(self, book):
        # Prevent duplicate books
        if self.find_book(book.title):
            print(f"\n'{book.title}' already exists in the library.")
            return

        self.books.append(book)
        print(f"\n'{book.title}' added successfully!")

    def remove_book(self, title):
        book = self.find_book(title)

        if book is not None:
            self.books.remove(book)
            print(f"\n'{book.title}' removed successfully!")
        else:
            print(f"\n'{title}' was not found.")

    def list_books(self):
        if not self.books:
            print("\nThe library is empty.")
            return

        print("\n========== BOOKS IN LIBRARY ==========")

        for number, book in enumerate(self.books, start=1):
            print(f"{number}. {book}")

        print("======================================")

    def find_book(self, title):
        for book in self.books:
            if book.title.lower() == title.lower():
                return book

        return None

    def __len__(self):
        return len(self.books)

    def __contains__(self, title):
        return self.find_book(title) is not None

    def __str__(self):
        return f"Library with {len(self.books)} books"

    def __repr__(self):
        return f"Library(books={self.books!r})"


# Create Library
library = Library()


# Main Program
while True:

    try:
        print("\n==============================================")
        print("       LIBRARY MANAGEMENT SYSTEM")
        print("==============================================")
        print("1. Add Book")
        print("2. Show Books")
        print("3. Search Book")
        print("4. Remove Book")
        print("5. Show Number of Books")
        print("6. Exit")
        print("==============================================")

        choice = input("Enter your choice (1-6): ").strip()

        # ADD BOOK
        if choice == "1":

            title = input("\nEnter book title: ").strip()
            author = input("Enter book author: ").strip()

            if not title:
                raise ValueError("Book title cannot be empty.")

            if not author:
                raise ValueError("Book author cannot be empty.")

            book = Book(title, author)
            library.add_book(book)

        # SHOW BOOKS
        elif choice == "2":

            library.list_books()

        # SEARCH BOOK
        elif choice == "3":

            title = input("\nEnter book title to search: ").strip()

            if not title:
                raise ValueError("Search title cannot be empty.")

            book = library.find_book(title)

            if book is not None:
                print("\n========== BOOK FOUND ==========")
                print(f"Title  : {book.title}")
                print(f"Author : {book.author}")

                if book.is_available:
                    print("Status : Available")
                else:
                    print("Status : Borrowed")

                print("================================")

            else:
                print(f"\n'{title}' was not found.")

        # REMOVE BOOK
        elif choice == "4":

            title = input("\nEnter book title to remove: ").strip()

            if not title:
                raise ValueError("Book title cannot be empty.")

            library.remove_book(title)

        # NUMBER OF BOOKS
        elif choice == "5":

            print(f"\nTotal books in library: {len(library)}")

        # EXIT
        elif choice == "6":

            print("\nThank you for using the Library Management System!")
            print("Goodbye!")
            break

        # INVALID CHOICE
        else:

            print("\nInvalid choice!")
            print("Please enter a number from 1 to 6.")

    except ValueError as error:

        print(f"\nInput Error: {error}")

    except KeyboardInterrupt:

        print("\n\nProgram stopped by user.")
        break

    except Exception as error:

        print(f"\nUnexpected error: {error}")