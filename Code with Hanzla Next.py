# I am Hanzla I completed HAlf code on 22 July 2026 //
# ////Lambda Functions////
# def doble(x):
#       return x * 2
cube=lambda x: x*x*x
print(cube(3))  # Output: 27
avg=lambda x, y,z: (x + y+z) / 3
print(avg(4, 6, 8))  # Output: 6.0
sq=lambda x: x * x
print(sq(5))  # Output: 25
doble = lambda x: x * 2

print(doble(5))  # Output: 10

def appl(fx, value):
    return 6 + fx(value)
# print(appl(cube, 2))  # Output: 14
print(appl(lambda x: x*x*x,2))
  # Output: 14
def multiply(x, y):
    return x * y
lambda x, y: x * y

lambda x,y:print(f'{x}*{y}={x*y}')
# /////
# ///Map,Filter,Reduce///
# def cube(x):
#     return x * x * x

# print(cube(3))
l=[1, 2, 3, 4, 5]
newl=list(map(lambda x: x*x*x, l))
# newl=list(map(cube, l)) They have same output
print(newl)  # Output: [1, 8, 27, 64, 125]
# //Filter///
def filter_function(a):
    return a > 2

newnewl=list(filter(filter_function, l))
print(newnewl)  # Output: [3, 4, 5]

from functools import reduce
from time import time

from pyscreeze import Point
numbers=[1,2,3,4,5]
# Calculate the sum of the numbers using 
# the reduce function
def mysum(x,y):
    return x+y
# sum=reduce(lambda x,y:x+y,numbers)
sum=reduce(mysum,numbers)
print(sum)
#////"is"vs"==" Comparisons///
a=7
b=7
# a="Hanzla" True
# b='Hanzla' True 
# Same for list And Tuple if they are same Then True.
print(a is b) 
# exact Location of object in memory is
print(a==b)
# Value ==
# ///Snake Water gun /Exercise 5  AI Code But i understad It Fully.////
import random
choices = ["Snake", "Water", "Gun"]
computer = random.choice(choices)
try:
    print("1. Snake")
    print("2. Water")
    print("3. Gun")
    user = int(input("Enter your choice (1-3): "))
    if user == 1:
        user = "Snake"
    elif user == 2:
        user = "Water"
    elif user == 3:
        user = "Gun"
    else:
        print("Invalid Choice!")
        exit()
    print("Computer chose:", computer)
    if user == computer:
        print("Match Draw!")
    elif user == "Snake" and computer == "Water":
        print("You Win!")
    elif user == "Water" and computer == "Gun":
        print("You Win!")
    elif user == "Gun" and computer == "Snake":
        print("You Win!")
    else:
        print("Computer Wins!")
except ValueError:
    print("Please enter only numbers (1, 2, or 3).")


# //Oops In Python Object-oriented Programming///
"""
def hello():
    print("Hello")

hello()
sales=6000
profit=2000
ad=1000
# Hanzla.sales


sales=6000
profit=2000
ad=1000
# Huzaifa.sales

sales=6000
profit=2000
ad=1000


RailwayForm--->Class[Blueprint]
Hanzla--->Hanzla ki info wala form-->.Object[Entity]
Harry--->Harry ki info wala form-->.Object[Entity]
Ali--->Ali ki info wala form-->.Object[Entity]
# Ali.changeName("Ali")


"""
# ///Classes And Objects/// 
class person:
    name="Hanzla"
    occupation="Free"
    networth= 0
    def info(self):
        print(f"{self.name} is a {self.occupation}")

a=person()
a.name="Shayan"
a.occupation="Free"
# print(a.name,a.occupation)
a.info()
# ///Constructors///
class person:
    def __init__(self,name,occ):
        print("Hey I am A person")
        self.name=name
        self.occ=occ


    def info(self):
        print(f"{self.name} is a {self.occ}")


a=person("Hanzla","Devolper")
b=person("Shayan","Hr")
# c=person(1,2,3)It wil show an error bcz self in one that alraedy executed
a.info()
b.info()
# print(a.name)
# a.name="SHyaan"
# ///Decorators///
"""def greet(fx):
    def mfx(*args, **kwargs):
        print("Thanks For Using this Function")
        fx(*args, **kwargs)
    return mfx


@greet
def hello():
    print("Hello")

def add(a, b):
    print(a + b)


# greet(hello)()
hello()
greet(add)(5, 3)  """
import logging

def log_function_call(func):
    def decorated(*args, **kwargs):
        logging.info(f"Calling function: {func.__name__} with arguments: {args} and keyword arguments: {kwargs}")
        result = func(*args, **kwargs)
        logging.info(f"Function {func.__name__} returned: {result}")
        return result
    return decorated

@log_function_call
def my_function(x, y):
    return x+ y


#/// Getters and Setters///
class MyClass:
    def __init__(self, value):
        self._value = value

    def show(self):
        print(f"Value is: {self._value}")
# /////Getter////
    @property
    def ten_value(self):
        return  10*self._value

    @ten_value.setter
    def ten_value(self, new_value):
        self._value = new_value / 10

# It's A confusing concept but I try to understand it fully.

obj = MyClass(5)
obj.ten_value = 77
print(obj.ten_value)  # Output: 7.7
obj.show()  # Output: Value is: 7.7

# ///Inheritance///
class Employee:
    def __init__(self, name, id):
        self.name = name
        self.id = id

    def showDetails(self):
        print(f"The name of employee is {self.name} and ID is {self.id}")


class Programmer(Employee):
    def showLanguage(self):
        print(f"The default language is Python")




a=Employee("Hanzla", 7)
a.showDetails()

b=Programmer("Hamza", 8)
b.showDetails()
b.showLanguage()

# ///Access Modifiers///
"""# Access specifiers/Modifiers are used to set the accessibility of classes, methods, and other members. In Python, we have three types of access specifiers:
# 1. Public: Members are accessible from outside the class.
# 2. Protected: Members are accessible within the class and its subclasses.
# 3. Private: Members are accessible only within the class.
"""
class Employee:
    def __init__(self):
        self.name = "Hanzla"  # Public attribute
        self.__age= 15  # Private attribute
a=Employee()
print(a.name)  # Accessible from outside the class
# print(a.__age)  # Not accessible from outside the class But it can be accessed using name mangling
print(a._Employee__age)  # Accessing private attribute using name mangling
print(a.__dir__())  # List all attributes and methods of the object, including private ones
# Name MAngling is a technique used in Python to access private attributes of a class. When you define an attribute with double underscores (e.g., __age), Python internally changes its name to include the class name (e.g., _Employee__age). This is done to avoid naming conflicts in subclasses.
class Student:
    def __init__(self):
        self._name = "Ali"  

    def _funName(self):
        # Protected method
        return"Goat"

class Subject(Student):
    # Inherited class
    pass

obj=Subject()
obj1=Subject()
print(dir(obj))  

# CAlling by object of Student class
print(obj._name) 
print(obj1._funName())  

# Calling by object of Subject class
print(obj1._name)
print(obj._funName())  


# Exercise 6: Create a Library Management System using OOPs in Python. The system should allow users to add, remove, and search for books in the library. Each book should have a title, author, and publication year.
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

"""
class Library:
    def __init__(self):
        self.nobooks = 0
        self.books = []

    def add_book(self, book):
        self.books.append(book)
        self.nobooks = len(self.books)

    def showinfo(self):
        print(f"The library has {self.nobooks} The Books are")
        for book in self.books:
            print(book)





l1 = Library()
l1.add_book("Harry Potter")
l1.showinfo()


"""

# //Static Method///
# Self Argument is not necessary in static methods because they are not bound to an instance of the class. Static methods are defined using the @staticmethod decorator and can be called directly on the class itself, without needing to create an instance. They do not have access to the instance (self) or class (cls) variables, making them suitable for utility functions that don't rely on the state of the object.
class Math:
    def __init__(self, num):
        self.num = num

    def addtonum(self, n):
        self.num = self.num + n

    @staticmethod
    def add(a, b):
        return a + b


# result = Math.add(1, 2)
# print(result)  # Output: 3

a = Math(5)
print(a.num)

a.addtonum(10)
print(a.num) 
# ///Instance Variables and Class Variables///
class Employee:
    company_name = "TechCorp"  # Class variable
    no_of_employees = 0  # Class variable
    def __init__(self, name):
        self.name = name  # Instance variable
        self.company_name = Employee.company_name  # Instance variable
        self.raise_amount = 1.05  # Instance variable
        Employee.no_of_employees += 1
    def showDetails(self):
        print(f"The name of employee is {self.name} and the raise amount in {self.no_of_employees} sized {self.company_name}is {self.raise_amount}")

emp1 = Employee("Hanzla") 
emp1.company_name = "HanzlaTech"  # Changing instance variable for emp1         
emp1.showDetails()  # Output: Employee Name: Hanzla
# Employee.showDetails(emp1)  # Output: Employee Name: Hanzla Same Thing
emp2 = Employee("Abubakar")
emp2.company_name = "AbubakarTech"  # Changing instance variable for emp2
# emp2.showDetails()  # Output: Employee Name: Abubakar
emp2.raise_amount = 1.10  # Changing instance variable for emp2
emp2.showDetails()  # Output: Employee Name: Abubakar
# Raise Amount: 1.10
print(Employee.company_name)
Employee.company_name = "FutureTech"  # Changing class variable for all instances
print(Employee.company_name)  # Output: FutureTech

# ////Exercise 7/////
# It work only when we have a folder and insight it we have random documents and Images etc

"""
import os
import shutil


# ==========================================
# 1. GET FOLDER PATH
# ==========================================

path = input("Enter The Folder Path: ").strip()

if not os.path.isdir(path):
    print("Folder does not exist!")
    exit()

print("\nFolder found successfully!")


# ==========================================
# 2. FILE CATEGORIES
# ==========================================

file_types = {
    "Images": [
        ".jpg", ".jpeg", ".png", ".webp",
        ".gif", ".bmp", ".svg"
    ],

    "Documents": [
        ".txt", ".pdf", ".docx", ".doc",
        ".pptx", ".ppt", ".xlsx", ".xls"
    ],

    "Music": [
        ".mp3", ".wav", ".flac", ".aac",
        ".m4a", ".ogg"
    ],

    "Videos": [
        ".mp4", ".mkv", ".avi",
        ".mov", ".wmv", ".flv"
    ],

    "Python": [
        ".py", ".pyw"
    ],

    "Archives": [
        ".zip", ".rar", ".7z",
        ".tar", ".gz"
    ],

    "Code": [
        ".html", ".css", ".js",
        ".json", ".xml", ".cpp",
        ".c", ".java"
    ]
}


# ==========================================
# 3. CREATE FOLDERS
# ==========================================

for folder in file_types:

    folder_path = os.path.join(path, folder)

    if not os.path.exists(folder_path):
        os.mkdir(folder_path)

# Folder for unknown file types
others_folder = os.path.join(path, "Others")

if not os.path.exists(others_folder):
    os.mkdir(others_folder)


print("\nFolders are ready!")


# ==========================================
# 4. GET FILES
# ==========================================

files_to_move = []

for root, folders, files in os.walk(path):

    # Don't scan our category folders
    folders[:] = [
        folder for folder in folders
        if folder not in file_types
        and folder != "Others"
    ]

    for file in files:

        old_path = os.path.join(root, file)

        files_to_move.append(old_path)


# ==========================================
# 5. MOVE FILES
# ==========================================

print("\nOrganizing files...\n")

for old_path in files_to_move:

    file = os.path.basename(old_path)

    extension = os.path.splitext(file)[1].lower()

    destination_folder = None

    # Find the correct category
    for folder, extensions in file_types.items():

        if extension in extensions:
            destination_folder = os.path.join(path, folder)
            break

    # Unknown file type
    if destination_folder is None:
        destination_folder = others_folder

    new_path = os.path.join(destination_folder, file)


    # Avoid overwriting files
    if os.path.exists(new_path):

        name, extension = os.path.splitext(file)

        counter = 1

        while os.path.exists(new_path):

            new_file = name + "_" + str(counter) + extension

            new_path = os.path.join(
                destination_folder,
                new_file
            )

            counter += 1


    shutil.move(old_path, new_path)

    print(file, "->", os.path.basename(destination_folder))


print("\n================================")
print("Files organized successfully! 🎉")
print("================================")


# ==========================================
# 6. RENAME A FILE
# ==========================================

choice = input(
    "\nDo you want to rename a file? (yes/no): "
).strip().lower()


if choice == "yes":

    old_name = input(
        "Enter the current file name: "
    ).strip()

    found_path = None

    # Search for the file
    for root, folders, files in os.walk(path):

        if old_name in files:

            found_path = os.path.join(
                root,
                old_name
            )

            break


    if found_path:

        name, extension = os.path.splitext(old_name)

        new_name = input(
            "Enter the new name (without extension): "
        ).strip()

        new_name = new_name + extension

        new_path = os.path.join(
            os.path.dirname(found_path),
            new_name
        )


        if os.path.exists(new_path):

            print("A file with that name already exists!")

        else:

            os.rename(
                found_path,
                new_path
            )

            print(
                "File renamed successfully!"
            )

    else:

        print("File not found!")


# ==========================================
# 7. EDIT TEXT FILE
# ==========================================

choice = input(
    "\nDo you want to change a text file? (yes/no): "
).strip().lower()


if choice == "yes":

    file_name = input(
        "Enter the text file name: "
    ).strip()

    found_path = None

    # Search in all folders
    for root, folders, files in os.walk(path):

        if file_name in files:

            found_path = os.path.join(
                root,
                file_name
            )

            break


    if found_path and file_name.lower().endswith(".txt"):

        print("\nCurrent text:\n")

        with open(
            found_path,
            "r",
            encoding="utf-8"
        ) as file:

            old_text = file.read()

        print(old_text)


        new_text = input(
            "\nEnter the new text: "
        )


        with open(
            found_path,
            "w",
            encoding="utf-8"
        ) as file:

            file.write(new_text)


        print(
            "\nText file updated successfully!"
        )

    else:

        print("Text file not found!")


# ==========================================
# 8. FINISHED
# ==========================================

print("\nProgram finished! ✅")
"""

# ///Class Methods//
# We can change This only class we want 
class Employee:
    company = "Apple"

    def show(self):
        print(f"The name is {self.name} and company is {self.company}")

    @classmethod
    def changeCompany(cls, newCompany):  # Capital 'C' to match the call
        cls.company = newCompany


e1 = Employee()
e1.name = "Hanzla"
e1.show()
e1.changeCompany("TESLA")
e1.show()
print(Employee.company)

# //Class Methods as Alternative Constructors//
class Employee:

  def __init__(self, name, salary):
    self.name = name
    self.salary = salary

  @classmethod
  def fromStr(cls, string):
    return cls(string.split("-")[0], int(string.split("-")[1]))


e = Employee("Hanzla", 1000)
print(e.name)
print(e.salary)

string = "Ali-1000"
e1 = Employee.fromStr(string)
print(e1.name)
print(e1.salary)
class Person:
    def __init__(self,name,age):
        self.name=name
        self.age=age

    @classmethod
    def from_string(cls,string):
        name,age = string.split(',')
        return cls(name,int(age))

person=Person.from_string("Hanzla,15")
print(person.name,person.age)

# ////dir, __dict__ and help method in Python///
# x=(1, 2, 3)It also work for tuple and string and other data types
x=[1, 2, 3]
print(dir(x))  # Output: List of all attributes and methods of the list object
print(x.__add__)  # Output: <method-wrapper '__add__' of list object at 0x...>
# [__add__, __class__, __contains__, __delattr__, __delitem__, __dir__, __doc__, __eq__, __format__, __ge__, __getattribute__, __getitem__, __gt__, __hash__, __iadd__, __imul__, __init__, __init_subclass__, __iter__, __le__, __len__, __lt__, __mul__, __ne__, __new__, __reduce__, __reduce_ex__, __repr__, __reversed__, __rmul__, __setattr__, __setitem__, __sizeof__, __str__, __subclasshook__]
class Person:
    def __init__(self, name, age):
        self.name = name
        self.age = age

p=Person("Hanzla", 15)
print(p.__dict__)  # Output: {'name': 'Hanzla', 'age': 15}
print(help(p))  # Output: Help information for the Person object3
"""#>>>>help(str) The help() function provides detailed information about the specified object, including its methods, attributes, and documentation. It is a useful tool for understanding how to use a particular class or function in Python.
# Help on class str in module builtins:

class str(object)
    |  str(object='') -> str
    |  str(bytes_or_buffer[, encoding[, errors]-> str
    |
    |  Create A new string object from the given object. If encoding or errors is specified, then the object must expose a data buffer
    |  that will be decoded using the given encoding and error handler. Otherwise, returns the result of object.__str__() (if defined) or repr(object).
    |  encoding defaults to sys.getdefaultencoding().
    otherwise, returns the result of object.__str__() (if defined) or repr(object).
    I error defaults to 'strict'. This method will always return a str object, even if the argument is already a str object.
    sys.getdefaultencoding() returns the current default string encoding used by the Unicode implementation. It is typically 'utf-8' in modern Python versions.
    """
# ///Super Keyword///
# It is use to call the parent class methods and attributes in the child class. It is used to avoid overriding the parent class methods and attributes in the child class. It is also used to call the parent class constructor in the child class constructor.
class ParentClass:
    def parent_method(self):
        print("This is a method from the parent class.")

class ChildClass(ParentClass):
    def parent_method(self):
        print("Hanzla: This is a method from the child class.")
    def child_method(self):
        print("This is a method from the child class.")
        super().parent_method()  # Calling the parent class method

child_oject = ChildClass()
child_oject.child_method()  # Output: This is a method from the child class. This is a method from the parent class.
# child_oject.parent_method()  # Output: Hanzla: This is a method from the child class.
class Employee:
    def __init__(self, name, id):
        self.name = name
        self.id = id

class Programmer(Employee):
    def __init__(self, name, id, language):
        super().__init__(name, id)  
        self.language = language

Ali=Employee("ALi", 10)
Hanzla=Programmer("Hanzla", 7, "Python")

print(Ali.name, Ali.id)  # Output: ALi 10
print(Hanzla.name, Hanzla.id, Hanzla.language)  # Output: Hanzla 7 Python

# ///Magic/Dunder Methods///
# //These are speical methods in Python that have double underscores at the beginning and end of their names. They are also known as "dunder" methods (short for "double underscore"). These methods allow you to define how objects of a class behave with respect to built-in operations, such as addition, subtraction, string representation, and more. By implementing these methods, you can customize the behavior of your objects in a way that is intuitive and consistent with Python's syntax.
# It is defined in the class and it is called automatically when the object is created. It is used to initialize the object and set its attributes. It is also used to perform any other setup that is required for the object.
# Magic Is also Called Dunder Methods. Dunder is short for "double underscore," which refers to the two underscores that appear before and after the method name. For example, __init__ is a dunder method that is called when an object is created.

from Emp import Employee
e=Employee("Hanzla")
print(e)
print(len(e))  # Output: 6
print(e.name)  # Output: Hanzla
print(str(e))  # Output: The Name of Employee is Hanzla
print(repr(e))  # Output: Employee('Hanzla')
e()
# It is working By we imported the class from Emp.py file. It is also called Magic Method because it is called automatically when the object is created. It is used to initialize the object and set its attributes. It is also used to perform any other setup that is required for the object.

# ////Method Overriding///
# It's is an important concept in object-oriented programming (OOP) that allows a subclass to provide a specific implementation of a method that is already defined in its superclass. When a method in a subclass has the same name, return type, and parameters as a method in its superclass, the subclass's method overrides the superclass's method. This enables polymorphism, allowing objects of different classes to be treated as objects of a common superclass while exhibiting behavior specific to their actual class.
class Shape:
    def __init__(self, x, y):
        self.x = x
        self.y = y

    def area(self):
        return self.x * self.y

class Circle(Shape):
    def __init__(self, radius):
        self.radius = radius
        super().__init__(radius, radius)  # Call the parent class constructor

    def area(self):
        return 3.14 * super().area()  # Call the parent class area method

rec=Shape(5, 10)
print(f"Area of Rectangle: {rec.area()}")  # Output: Area of Rectangle: 50

circ=Circle(5)
print(f"Area of Circle: {circ.area()}")  # Output: Area of Circle: 78.5
"""
class Animal:
    def speak(self):
        return "Animal speaks"

class Dog(Animal):
    # Override the parent class method
    def speak(self):
        return "Dog barks"

dog = Dog()
print(dog.speak())  # Output: Dog barks
"""
# ///Allhumdullilah My 75% Course is Completed and I am Happy to Complete it. I will Complete it Fully in Sha Allah.Today it is 2023-06-15///
"""
# This is Exercise 8: Create a simple PDF merger program using Python. The program should allow users to select multiple PDF files and merge them into a single PDF file. You can use the PyPDF2 library for this task.

import os
from PyPDF2 import PdfMerger

merger = PdfMerger()

output = input("Enter the name of the output PDF file: ")

files = sorted(os.listdir("pdfs"))

pdf_files = [file for file in files if file.lower().endswith(".pdf")]

if not pdf_files:
    print("No PDF files found in the 'pdfs' folder.")
    input("Press Enter to exit...")
    exit()

for file in pdf_files:
    merger.append(f"pdfs/{file}")

merger.write(f"{output}.pdf")
merger.close()

print(f"\nPDF files merged successfully into '{output}.pdf'!")
input("Press Enter to exit...")

"""
# ///Operator Overloading///
"""p1=Point(2, 3)
p2=Point(4, 5)
p3=p1+p2
print(p3.x, p3.y)  # Output: 6 8"""
class Vector:
    def __init__(self, i, j, k):
        self.i = i
        self.j = j
        self.k = k

    def __str__(self):
        return f"Vector({self.i}i, {self.j}j, {self.k}k)"
    def __add__(self,x):
        return Vector(self.i + x.i, self.j + x.j, self.k + x.k)

v1 = Vector(1, 2, 3)    
print(v1)  # Output: Vector(1i, 2j, 3k)
v2 = Vector(4, 5, 6)
print(v2)  # Output: Vector(4i, 5j, 6k)
print(v1 + v2)  # Output: Vector(5i, 7j, 9k)
print(type(v1 + v2))  # Output: <class '__main__.Vector'>

#//// Single Inheritance////
# //It is a type of inheritance where a class (child class) inherits from a single parent class. In single inheritance, the child class can access the properties and methods of the parent class, allowing for code reuse and the creation of more specialized classes.
# //It is important question in interviews. It is also called simple inheritance. It is the most basic form of inheritance in object-oriented programming (OOP).
class Animal:
    def __init__(self, name,species):
        self.name = name
        self.species = species

    def make_sound(self):
        print("Sound made by the animal.")

class Dog(Animal):
    def __init__(self, name, breed):
        Animal.__init__(self, name,species="Dog")
        self.breed = breed

    def make_sound(self):
        print("Bark bark!")


d=Dog("Buddy", "Golden Retriever")
d.make_sound()  # Output: Bark bark!

a=Animal("Dog", "Dog")
a.make_sound()  # Output: Sound made by the animal.
"""# //Exercise //
class Animal:
    def __init__(self, name, species):
        self.name = name
        self.species = species

    def make_sound(self):
        print("Sound made by the animal.")

class Cat(Animal):
    def __init__(self, name, catage,species):
        super().__init__(name, species)
        self.catage = catage

    def make_sound(self):
        print("Meow meow!")

    def hi(self):
        print(f"Hi, I am {self.name} and I am a {self.species} and I am {self.catage} years old.")

c=Cat("Whiskers", 3,"Cat")
c.make_sound()  # Output: Meow meow!
c.hi()  # Output: Hi, I am Whiskers and I am a Cat and I am 3 years old."""

# ////Multiple Inheritance///
# class ChildClass(ParentClass1, ParentClass2,ParentClass3):
    # Class body

class Employee:
    def __init__(self, name):
        self.name = name
    def show(self):
        print(f"The name of employee is {self.name}")

class Dancer:
    def __init__(self, dance):
        self.dance = dance
    def show(self):
        print(f"The dance style is {self.dance}")

class DancerEmployee(Employee, Dancer):
    def __init__(self, name, dance):
        self.name = name
        self.dance = dance

o=DancerEmployee("Hanzla", "Hip Hop")
print(o.name)  # Output: Hanzla
print(o.dance)  # Output: Hip Hop
o.show()  # Output: The name of employee is Hanzla
o.show()  # Output: The dance style is Hip Hop
print(DancerEmployee.mro())  # Output: (<class '__main__.Employee'>, <class '__main__.Dancer'>, <class 'object'>)

# ////Multilevel Inheritance///
# It is a type of inheritance where a class (child class) inherits from another class (parent class), and then another class (grandchild class) inherits from the child class. This creates a chain of inheritance, allowing the grandchild class to access properties and methods from both the parent and child classes.
# It's allows for a hierarchical structure of classes, where each level can add its own attributes and methods while still inheriting from the previous levels. Multilevel inheritance can be useful for creating more specialized classes based on existing ones, but it can also lead to increased complexity if not managed carefully.It also allows us to not repeat the code in the child class and grandchild class. It is also called hierarchical inheritance.
class Animal:
    def __init__(self, name, species):
        self.name = name
        self.species = species

    def show_details(self):
        print(f"Animal Name: {self.name}, Species: {self.species}")


class Dog(Animal):
    def __init__(self, name, breed):
        Animal.__init__(self, name, species="Dog")
        self.breed = breed

    def show_details(self):
        Animal.show_details(self)
        print(f"Breed: {self.breed}")

class GoldenRetriever(Dog):
    def __init__(self, name,color):
        Dog.__init__(self, name, breed="Golden Retriever")
        self.color = color

    def show_details(self):
        Dog.show_details(self)
        print(f"Color: {self.color}")

o=GoldenRetriever("Tommy", "Black")
o.show_details()  # Output: Animal Name: Tommy, Species: Dog Breed: Golden Retriever Color: Black

print(GoldenRetriever.mro())  # Output: (<class '__main__.GoldenRetriever'>, <class '__main__.Dog'>, <class '__main__.Animal'>, <class 'object'>)

# /// Allhumdullilah I have Completed 80% of the Course and I am Happy to Complete it. I will Complete it Fully in Sha Allah.Today it is 2026-09-24///

# // Hybrid Inheritance //
# Combination of multiple types of inheritance

class BaseClass:
    def base_function(self):
        print("This is the base class.")


class DerivedClass1(BaseClass):
    def function1(self):
        print("This is Derived Class 1.")


class DerivedClass2(BaseClass):
    def function2(self):
        print("This is Derived Class 2.")


class DerivedClass3(DerivedClass1, DerivedClass2):
    def function3(self):
        print("This is Derived Class 3.")


# Object of DerivedClass3
obj = DerivedClass3()

obj.base_function()
obj.function1()
obj.function2()
obj.function3()


# // Hierarchical Inheritance //
# Multiple classes inherit from one parent class

class Vehicle:
    def start(self):
        print("Vehicle is starting.")


class Car(Vehicle):
    def drive(self):
        print("Car is driving on the road.")


class Airplane(Vehicle):
    def fly(self):
        print("Airplane is flying in the sky.")


class Boat(Vehicle):
    def sail(self):
        print("Boat is sailing on water.")


car = Car()
airplane = Airplane()
boat = Boat()

car.start()
car.drive()

airplane.start()
airplane.fly()

boat.start()
boat.sail()

# # ///Exercise 9: Create a simple shoutout program using Python. The program should allow users to input names and generate a shoutout message for each name. You can use the pyttsx3 library to convert text to speech and play the shoutout messages.
# import win32com.client

# speaker = win32com.client.Dispatch("SAPI.SpVoice")
# names = ["Harry Potter", "Battosai", "Vincenzo", "Michael","Hanzla","Jack Sparrow"]

# for name in names:
#     text = f"Shoutout to {name}!"
#     print(text)
#     try:
#         speaker.Speak(text)
#     except Exception as e:
#         print("Error:", e)
        


# ////Time Module in Python///

import time

"""def usingwhile():
    i=0
    while i<500000:
        i+=1
        print(i)

def usingfor():
    for i in range(500000):
        print(i)

init=time.time()
usingfor()
print(time.time()-init)
init=time.time()
usingwhile()
print(time.time()-init)"""


# print(4)
# time.sleep(2)  # Sleep for 2 seconds
# print("This message is displayed after a 2-second delay.")

t=time.localtime()
formatted_time=time.strftime("%H:%M:%S",t)
print("Current Time:",formatted_time)

# ////Creating a command line utility/////


"""
# In this we can download any file from the internet using command line utility. We can also specify the name of the file to save it as. If we don't specify the name, it will ask us to enter the name of the file. It will also show us the progress of the download.
import argparse
import requests


def download_file(url, local_filename):
    print("\nDownloading...")

    with requests.get(url, stream=True) as r:
        r.raise_for_status()

        with open(local_filename, "wb") as f:
            for chunk in r.iter_content(chunk_size=8192):
                f.write(chunk)

    print(f"Download complete! Saved as: {local_filename}")


# Create parser
parser = argparse.ArgumentParser(
    description="Simple command line file downloader"
)

# Arguments
parser.add_argument(
    "url",
    nargs="?",
    help="URL of the file to download"
)

parser.add_argument(
    "-o",
    "--output",
    help="Name to save the file as"
)

# Parse arguments
args = parser.parse_args()


# Ask for URL if it wasn't provided
url = args.url

if url is None:
    url = input("Enter URL: ")


# Ask for filename if it wasn't provided
filename = args.output

if filename is None:
    filename = input("Enter file name: ")


# Download
download_file(url, filename)
"""

# /// Walrus Operator ///

# Example 1: Using the walrus operator in a while loop
numbers = [1, 2, 3, 4, 5]

while (n := len(numbers)) > 0:
    print(numbers.pop())


# Example 2: Assigning a value using the walrus operator
a = True
print(a := False)  # Output: False


# Example 3: Checking whether a name exists in a list
names = [
    "Hanzla", "Ali", "Abubakar", "Harry Potter",
    "Battosai", "Vincenzo", "Michael", "Jack Sparrow"
]

if (name := input("Enter a name: ").strip()) in names:
    print(f"{name} is in the list.")
else:
    print(f"{name} is not in the list.")


# Example 4: Assigning and printing a Boolean value
happy = True
print(happy)
print(happy := True)  # Output: True


# Example 5: Adding food items until the user types 'Done'
foods = []

while (food := input("Enter a food item (or 'Done' to finish): ").strip()).lower() != "done":
    foods.append(food)
    print(f"Added {food}. Current list: {foods}")

print("Final food list:", foods)



# Shutil Module in Python////
# The `shutil` module in Python provides a higher-level interface for file operations, making it easier to perform tasks such as copying, moving, and deleting files and directories. It is part of the standard library, so you don't need to install any additional packages to use it.
import shutil
import os
# shutil.copy("main.txt", "copy_of_main.txt")
# shutil.copytree("Paractice", "destination_folder")  # Copy entire directory  It is an important method in shutil module. It is used to copy entire directory and its contents to a new location. It is also used to copy entire directory and its contents to a new location with a different name. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use for loop to copy multiple files. It is also used to copy entire directory and its contents to a new location with a different name and overwrite the existing files and directories.By this we can copy a file and use 
# shutil.move("Emp.py", "Paractice/Emp.py")  # Move file to a different directory
# shutil.rmtree("webstore")  # Remove entire directory and its contents
# os.remove("copy_of_main.txt")  # Remove a single file

# ////Requests Module in Python///
"""import requests
from bs4 import BeautifulSoup
response = requests.get("https://www.google.com")
print(response.text)  # Print the HTML content of the page

url="https://jsonplaceholder.typicode.com/posts"
data = {
    "title": "foo",
    "body": "bar",
    "userId": 1}
headers = {"Content-type": "application/json; charset=UTF-8"}



response = requests.post(url,headers=headers,json=data)
print(response.text)  # Print the response from the server
url="https://hanzlaportfolio131.netlify.app/"
r=requests.get(url)
print(r.text)  # Print the HTML content of the page

soup=BeautifulSoup(r.text, "html.parser")
for heading in soup.find_all("h2"):
    print(heading.text)  # Print the text of each <h2> tag

print(soup.prettify())  # Print the formatted HTML content
"""

# ///Exercise 10: Create a simple news app using Python. The app should fetch the latest news articles from a news API and display them in a user-friendly format. You can use the requests library to make API calls and the json library to parse the response data.
# ////I made this Exercise 10 in NewsApp.py file. It is a simple news app that fetches the latest news articles from the NewsAPI and displays them in a user-friendly format. You can use the requests library to make API calls and the json library to parse the response data. You can also use the webbrowser library to open the news articles in a web browser. You can also use the textwrap library to format the text of the news articles. You can also use the datetime library to format the date of the news articles. You can also use the input function to get user input for the country and category of news articles. You can also use the print function to display the news articles in a user-friendly format. You can also use the try-except block to handle errors and exceptions. You can also use the if-else block to check for valid user input. You can also use the while loop to keep asking for user input until valid input is provided. You can also use the break statement to exit the loop when valid input is provided. You can also use the continue statement to skip invalid input and ask for user input again. You can also use the len function to get the number of news articles fetched from the API. You can also use the enumerate function to get the index of each news article while iterating through them. You can also use string formatting to display the news articles in a user-friendly format.


# ///Generators in Python///
# They are special type of iterator that allow you to create iterators in a more concise and memory-efficient way. Generators are defined using functions and the `yield` keyword. When a generator function is called, it returns a generator object without executing the function's code immediately. Instead, the code is executed when the generator's `__next__()` method is called, and it continues from where it left off after each `yield` statement.They generate values on-the-fly, which means they don't store all the values in memory at once. This makes them particularly useful for working with large datasets or streams of data.
def my_generator():
    for i in range(10):
        # Complex calculations or operations can be performed here
        yield i  # Yield the current value of i

gen = my_generator()
print(next(gen))  
print(next(gen))  
print(next(gen)) 
print(next(gen)) 
print(next(gen)) 
print(next(gen))   

for j in gen:
    print(j)  


# ///Function Caching in Python///

"""
import functools
@functools.lru_cache(maxsize=None)  # Cache all results
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

print(fib(10))  # Output: 55
print(fib(20))  # Output: 6765

# It is important to note that the `lru_cache` decorator is particularly useful for functions that are called frequently with the same arguments, as it can significantly improve performance by avoiding redundant calculations. However, it should be used judiciously, as caching can consume memory, especially if the function has a large number of unique input values.
# We use this when we have a function that takes a long time to compute and we want to cache the result so that the next time we call the function with the same argument, it will return the cached result instead of recomputing it. This is particularly useful for recursive functions like Fibonacci, where the same values are computed multiple times.
# As the program runs, the cache will store the results of previous calls to `fib`, allowing subsequent calls with the same argument to return the cached result instantly, rather than recalculating it. This can lead to significant performance improvements, especially for functions with expensive computations or deep recursion.
# It only work when program running not when we close the program. It is also called memoization. It is a technique used to optimize recursive functions by storing the results of expensive function calls and returning the cached result when the same inputs occur again. It is particularly useful for functions that have overlapping subproblems, such as the Fibonacci sequence, where the same values are computed multiple times.

"""
import functools
import time
@functools.lru_cache(maxsize=None)
def fx(n):
    time.sleep(5)  # Simulate a time-consuming operation
    return n * 5

print(fx(10))  # Takes 5 seconds to compute and cache the result
print("Done For 10")
print(fx(2))  # Takes 5 seconds to compute and cache the result
print("Done For 2")
print(fx(6))   # Takes 5 seconds to compute and cache the result
print("Done For 6")


print(fx(5))  # Takes 5 seconds to compute and cache the result
print("Done For 5")
print(fx(2))  # Takes 5 seconds to compute and cache the result
print("Done For 2")
print(fx(6))   # Takes 5 seconds to compute and cache the result
print("Done For 6")


# ////Exercise 11: Create A Drink Water Reminder Program Using Python. The program should remind users to drink water at regular intervals throughout the day. You can use the time module to set the reminder intervals and the tkinter library to create a simple graphical user interface (GUI) for the reminders. Additionally, you can use the playsound library to play a sound notification when it's time to drink water.I made This Exercise 11 in Drink Water Reminder.py file. It is a simple drink water reminder program that reminds users to drink water at regular intervals throughout the day. You can use the time module to set the reminder intervals and the tkinter library to create a simple graphical user interface (GUI) for the reminders. Additionally, you can use the playsound library to play a sound notification when it's time to drink water.

# ///Regular Expressions in Python///
# It is a powerful tool for matching patterns in text. It allows you to search, match, and manipulate strings based on specific patterns defined using a special syntax. Regular expressions are widely used for tasks such as data validation, text parsing, and string manipulation. In Python, the `re` module provides support for working with regular expressions.It is important and very long I shall learn it in detail. It is also called regex. It is a sequence of characters that forms a search pattern. It can be used to check if a string contains the specified search pattern. It can be used to find all occurrences of a pattern in a string, replace occurrences of a pattern with another string, and split a string based on a pattern. It can also be used to validate input data, such as email addresses, phone numbers, and passwords. It can also be used to extract specific information from text, such as dates, times, and URLs. It can also be used to perform complex text manipulations, such as reformatting text or extracting specific data from logs or structured text files.
import re
# Defina a regular expression pattern to match email addresses
# pattern=r"expression"
# # Match the pattern against a string
# text="Hello, Hanzla!"
# match=re.search(pattern,text)

# if match:
#     print("Match found:")
# else:
#     print("No match found.")
pattern = r"Levi Ackerman"
text = """
Levi Ackerman — Humanity’s Strongest Soldier 🥶⚔️

Levi Ackerman is the definition of cold-blooded composure, unmatched skill, and silent intensity. He doesn't need to boast, threaten, or prove himself through words—his actions speak louder than anything he could say. Beneath his cold expression and brutally honest personality lies a man who cares deeply about his comrades and carries the weight of every sacrifice. His discipline keeps him focused in chaos, his instincts make him terrifying in battle, and his determination never seems to fade, no matter how difficult the situation becomes. What makes Levi truly exceptional isn't just his strength, but his ability to keep moving forward despite everything he has endured. He doesn't chase aura; he naturally commands it. 🥶👑

Levi Ackerman: Less talking. More action. Zero unnecessary drama. Infinite aura. 🗿🔥"""

match = re.search(pattern, text)

if match:
    print("Match found:")
else:
    print("No match found.")

matches = re.finditer(pattern, text)
for match in matches:
    print(match.span()[0],match.span()[1],match.group())


# AsyncIO in Python///
# It is a library in Python that provides support for asynchronous programming. It allows you to write concurrent code using the async/await syntax, enabling you to perform tasks such as I/O operations, network requests, and other time-consuming operations without blocking the execution of your program. AsyncIO is particularly useful for building scalable and efficient applications that require handling multiple tasks simultaneously, such as web servers, chat applications, and real-time data processing. It is part of the standard library in Python 3.4 and later versions.
# It allows for high-performance networking and concurrent programming by using an event loop to manage tasks. It is designed to handle a large number of connections efficiently, making it suitable for applications that require real-time communication or need to handle many simultaneous requests. AsyncIO provides a set of APIs for creating and managing asynchronous tasks, including coroutines, futures, and event loops. It also includes support for asynchronous I/O operations, such as reading and writing files, making HTTP requests, and working with sockets. By using AsyncIO, developers can write code that is more responsive and efficient, as it allows for non-blocking execution and better resource utilization.

import asyncio
async def my_async_function():
    # asyncronous code here
    await asyncio.sleep(1)
    return "Hello,Async World!"

async def main():
    result = await my_async_function()
    print(result)

asyncio.run(main())

import time
import asyncio

async def function1():
    await asyncio.sleep(1)
    print("Func 1")

async def function2():
    await asyncio.sleep(1)
    print("Func 2")

async def function3():
    await asyncio.sleep(2)
    print("Func 3")

async def main():
    L =await asyncio.gather(
      function1(),function2(),function3()  
    )

    print(L)


# task=asyncio.create_task(function1())
asyncio.run(main())

"""import requests

async def function1():
    URL="https://i.pinimg.com/736x/ca/4f/d2/ca4fd291e8abe1501d3c13cd8ec35166.jpg"
    response=requests.get(URL)
    open("Levi.jpg","wb").write(response.content)
 
    print("Func 1")
    print("Hanzla")


async def function2():
    URL="https://i.pinimg.com/236x/5f/37/b4/5f37b4a8a62e13fc037a1754d5f7bac9.jpg"
    response=requests.get(URL)
    open("Levi2.jpg","wb").write(response.content)
    print("Func 2")


async def function3():
    URL="https://images8.alphacoders.com/937/thumb-1920-937877.jpg"
    response=requests.get(URL)
    open("Levi3.jpg","wb").write(response.content)
    print("Func 3")

async def main():

    await function1()
    await function2()
    await function3()
    # L=await asyncio.gather(
    #     function1(),
    #     function2(),
    #     function3()
    # )
    # print(L)


asyncio.run(main())"""

# /// Multithreading in Python///

import threading
import time
from concurrent.futures import ThreadPoolExecutor
# It is uesed to download manyt things like 500url by a single we download it by ThreadPool Executor 

# Indicate some task being done
def func(seconds):
    print(f"Sleeping for {seconds} seconds")
    time.sleep(seconds)

time1 = time.perf_counter()

t1 = threading.Thread(target=func, args=(3,))
t2 = threading.Thread(target=func, args=(2,))
t3 = threading.Thread(target=func, args=(1,))

t1.start()
t2.start()
t3.start()

# Wait for all threads to finish
t1.join()
t2.join()
t3.join()

# Calculating time
time2 = time.perf_counter()
print(time2 - time1)




"""def my_func():
    print("Hello From Thread",threading.current_thread().name)
    thread=threading.Thread(target=my_func)
    thread.start()
    thread.join()"""

from concurrent.futures import ThreadPoolExecutor
import time

def func(seconds):
    print(f"Sleeping for {seconds} seconds")
    time.sleep(seconds)
    return seconds

def poolingDemo():
    with ThreadPoolExecutor() as executor:
        future1 = executor.submit(func, 3)
        future2 = executor.submit(func, 2)
        future3 = executor.submit(func, 1)

        print(future1.result())
        print(future2.result())
        print(future3.result())

        l = [1, 2, 3, 4, 5]
        results = executor.map(func, l)

        for result in results:
            print(result)

poolingDemo()


# Multiprocessing in Python allows a program to run multiple processes in parallel, using multiple CPU cores to perform tasks faster. It is mainly useful for CPU-intensive tasks such as heavy calculations, image processing, and large data analysis. We can use `multiprocessing.Process` or `ProcessPoolExecutor` to create and manage processes.I use this In Multiprocessing.py 


"""**Course Completion Record — 25 October 2026**

Today, I officially completed the *100 Days of Python* course by CodeWithHarry. My journey began with learning the fundamentals of Python and gradually progressed toward more advanced concepts, including functions, object-oriented programming, file handling, APIs, multithreading, multiprocessing, and practical projects. Throughout this journey, I developed my programming knowledge, improved my problem-solving skills, and gained hands-on experience by building different Python projects. Completing this course marks an important milestone in my programming journey. However, this is not the end of my learning; it is the beginning of applying my knowledge to real-world projects, exploring scientific computing, and using Python to support my future goals in Aerospace Engineering. **100 Days completed — a new chapter begins!** 🐍🚀
"""