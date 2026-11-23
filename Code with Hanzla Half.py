# # # I am Hanzla and Studying in 10th Grade And it is my Python Journey form zero
# # #  TO Best level I hope You will like this file in future.Now The Year is 2026 I started IN Last of MAY
# # # and now month is June
# # password = input("Enter Password: ")

# # if password != "Hanzla":
# #     print("Access Denied!")
# #     exit()

print("Welcome Hanzla!")
print("Hanzla")
print(15*5)
print("HUZIAFA\nHAMZA")
''' This is my First Python file
  Learning it'''
# # # this is symbol for comment
print("It does not matter how slowly you go as long as you do not stop.\"HANZLA\"")
print("Hey",6,7,sep="~",end="1310\n")
print("Hanzla")
a=1123
print(a)
a1=5
print(a+a1)
print("The type of a is",type(a))
b="HANZLA"
print(b)
print("The type of b is",type(b))
c=None
print(c)
print("The Type of c is",type(c))
print(5**3)
print(15//4)
print(5%3)
n=15
m=6
ans1=n+m
print("The Addition of",n,"and",m,"is",ans1)
ans2=n-m
print("The Subtraction of",n,"and",m,"is",ans2)
ans3=n*m
print("The Multiplication of",n,"and",m,"is",ans3)
ans4=n/m
print("The Division of",n,"and",m,"is",ans4)
#Explicit Type Casting
k="15"
L="10"
print(int(k)+int(L))
# Implicit Type Casting
c=9.5
d=5
print(c+d)
# String
apple='HE SAID "HE WAS IN 10th Grade"'
print(apple)
# Multiline String 
pk="""Pakistan, officially the Islamic Republic of Pakistan, is a country in South Asia.
 'It is the fifth-most populous country, with a population of over 241.5 million, having the second-largest
   Muslim population as of 2023.'
 Islamabad is the nation's capital, while Karachi is its largest city and financial centre"""
print(pk)
# Indexing
name="Hanzla"
print(name[0])
print(name[1])
print("Lets use a for loop/n to print all the characters of the string")
for char in apple:
    print(char) 
# '''names=  "HANZLA,HUZAIFA,HAMZA,ESHAN"
# print(len(names))
# print(names[0:6])'''
# # Slicing
fruit = "Mango"
len1=len(fruit)
print("The length of the string is",len1)
print(fruit[0:4])
print(fruit[1:4])
print(fruit[:5])
# Including 0 But Not -3
print(fruit[0:-3])
# nn="Harry"
# print(nn[-4:-2])
# Strings are immutable AND STRING METHODS
z="!! Hanzla !!!"
print(z.upper())
print(z.lower())
# rstrip only after Words sign it work 
print(z.rstrip("!"))
print(z.replace("Hanzla","BEST"))
print(z.split(" "))
blogheading="hanzla is a gOod StuDent"
print(blogheading.capitalize())
str1="Welcome to the world of Python Programming"
print(len(str1))
print(len(str1.center(25)))
print(z.count("!"))
str1="Welcome to the world of Python Programming"
# Important String Method
print(str1.startswith("Welcome"))
print(str1.endswith("Programming"))
print(str1.endswith("to",4,10))
str1="Python is helpful"
print(str1.find("is"))
print(str1.index("is"))
str1="PythonisBEST"
print(str1.isalnum())
print(str1.isalpha())
print(str1.islower())
print(str1.isprintable())
str2="   "
print(str2.isspace())
print(str1.istitle())
print(str1.isupper())
print(str1.title())
print(str1.swapcase())
a=int(input("Enter Your Age: "))
print("Your age is",a)
print(a==18)
print(a<=18)
print(a>=18)
print(a<18)
print(a!=18)
# Conditional operators
# >=,<=,==,>,<,!=
if a>=18:
    print("You can Drive")
else:
     print("You cannot Drive")
# Example of elif
# '''Almond=1000
# budget=1500
# if (budget-Almond>=200):
#     print("You can buy the Almond")
# elif (budget-Almond>=200):
#     print("You can buy the Almond ")
# else:
#     print("You cannot buy the Almond")'''
try:
    num = int(input("Enter Number: "))
except ValueError:
    print("Please enter numbers only")
if(num<0):
    print("The number is negative")
elif(num==0):
    print("The number is zero")
elif(num==7):
    print("The number is special")
else:
    print("The number is positive")
nun=int(input("Enter a number For Even Odd check: "))
if(nun%2==0):
    print("The number is even")
else:
    print("The number is odd")
try:
    time_input = input("Enter Time (e.g., 2:22 AM): ")
    time_part, period = time_input.split()
    hours, minutes = map(int, time_part.split(":"))
    # Convert to 24-hour scale for the greeting check
    if period.upper() == "PM" and hours != 12:
        hours += 12
    elif period.upper() == "AM" and hours == 12:
        hours = 0
    # Determine the greeting
    if 5 <= hours < 12:
        print("Good Morning")
    elif 12 <= hours < 17:
        print("Good Afternoon")
    elif 17 <= hours < 21:
        print("Good Evening")
    elif (0 <= hours < 24) and (0 <= minutes < 60):
        print("Good Night")
    else:
        print("Invalid time values entered.")
except ValueError:
    print("Please use the correct format (HH:MM AM/PM)")
    print(input("Press Enter to exit..."))
        # Match Case
try:
    x=int(input("Enter the Value of x: "))
except ValueError:
    print("Enter Numbers Only")
# X is a variable which match the value of x with the cases
match x:
    case 0:
        print("The value of x is zero")
    case 1:
        print("The value of x is one")
    case 7:
        print("The value of x is seven and Special")
    case _ if x!=90:
        print(x," is not equal to 90")
    case _ if x>100:
        print(x," is greater than 100")
    case _ if x<100:
        print(x," is less than 100")
# For Loop ///// 
colors="Blue","Green","Yellow","Red","Black"
for color in colors:
    print(color)
for i in colors:
    print(i)
for k in range(1,11,2):
    print(k)
# While Loop /////
i=0
while (i<5):
    print(i)
    i=i+1
'''f=int(input("Enter a number: "))    
while (f<20):
    f=int(input("Enter a number: "))
    print(f)   
    print("Done By Loop") '''
count=10
while (count>0):
    print(count)
    count=count-1
# Break and Continue
for i in range(12):
    if i == 10:
        break
    print("5 X", i+1, "=", 5*(i+1))    
print("Loop Exited")
for i in (2,4,6,8,0):
    if(i%2!=0):
        continue
    print(i)
while True:
    print(i)
    i=i+1
    if(i%100== 0 ):
        break 
print("For Exit type a negative Number")
while True:
    number=int(input("Enter an positive Number:"))
    print(number)
    if not number>0:
        break

# Nested Loops
rows=int(input("Enter The # of Rows:"))
columns=int(input("Enter The # of Coloumns:"))
symbol=input("Enter A symbol To use :")


for x in range(rows):
    for y in range(columns):
        print(symbol,end="")

    print()



# Functions
def isgreater(a,b):
    if a>=b:
        print("The value of a is greater than or equal to b")
    else:
        print("The value of a is less than b")
a=int(input("Enter the value of a: "))
b=100
isgreater(a,b)  
def islesser(a,b):
    pass 
a=9
b=5
gmean=(a*b)**0.5
print("The Geometric Mean of",a,"and",b,"is",gmean)
isgreater(a,b)
# Function Arguments
def average(a,b):
    print("The Average is", (a+b)/2)
average(a=7,b=3)    
# Default Arguments
def name(fname,mname="Huzaifa",iname="Hamza"):
    print("Helo",fname,mname,iname)
name("Hanzla","Huzaifa","Hamza")
def avg(*numbers):
    sum=0
    for i in numbers:
        sum =sum+i
    return sum/len(numbers)
c=avg(1,3,5,7,9)
print(c)
# lists,Indexing and Slicing
l=["Hanzla","Huzaifa","Hamza","Abdul Rehman","Adil"]
print(l)
if "Hanzla" in l:
    print("Yes")
else:
    print("No")
# Positive indexing
print(l[0])
print(l[1])
print(l[2])   
print(l[3])
print(l[4])
# Negative indexing
print(l[-2])
# Cpnvert the negative indexing into Positive By This 
print(l[len(l)-3])
print(l[1:4:2])
# List Comprehension
lst=[i*i for i in range(7)]
print(lst)
# List Methods 
l=["MY BEST PLAYERS JERSEY NUMBERS",7,10,56,28,18,]
print(l)
l.append(42)
# l.sort()It canot sort the list because it contains both string and integer
# l.sort(reverse=True)
l.reverse()
print(l.index(56))
print(l.count(7))
m=l.copy()
m[0]=0
l.insert(0,"Hanzla")
m=[10,3,14,8,55]
m.extend(l)
# Another way to extend the list
k=l+m
print(k)
print(l)
x=[10,3,14,8,55]
x.sort()
# Tuples
# It cannot be changed Or using comma is necessary in tuple
tup=("Hanzla","Huzaifa","Hamza")
print(type(tup),tup)
print(tup[0])
print(tup[1])
print(tup[2])
print(tup[-1])
if "Hanzla" in tup:
    print("Yes")
else:
    print("No")
tup2=tup[0:2]
print(tup2)
countries=("Pakistan","India","Bangladesh","Afghanistan")
countries2=("Iran","Iraq","Saudi Arabia")
SouthAsia=countries+countries2
print(SouthAsia)
# Tuples methods
tuple1=(0,2,3,3,3,4,5,6,7,8,9)
res=tuple1.count(3)
print("Count of three in tuples is:",res)
res=tuple1.index(3)
print("The index of 3 in tuple is:",res)
res=len(tuple1)
print("The length of the tuple is:",res)
k=(1,2,3,4,5,5)
k=list(k)
k.append(6)
print(k)
# Exercise
# KBC Like  Quiz Show Program
# This is my Logic and i also take the help of Ai but i tried it manually and all designs give me Ai.
# 1. Lists to store our data
questions = [
    "Which company made Free Fire?",
    "Who is the Best Free Fire Pc Player?",
    "What is the largest desert in the world?",
    "Which is the largest continent on Earth?",
    "What is the longest river in the world?"
]
answers = [
    "Garena",
    "White444",
    "Sahara Desert",
    "Asia",
    "Nile River"
]
# 2. Variable to keep track of total money won
money = 0
print("=== WELCOME TO  HANZLA SHOW ===")
print("You will get to answer all questions. Let's see how much you can win!\n")
# --- QUESTION 1 ---
print("Question 1:", questions[0])
user = input("Enter your answer: ")
if user.lower() == answers[0].lower():
    money = money + 1000
    print("Correct! You earned $1000. Total money: $", money)
else:
    print("Wrong answer! The correct answer was:", answers[0])
print("-----------------------------------")
# --- QUESTION 2 ---
print("Question 2:", questions[1])
user = input("Enter your answer: ")
if user.lower() == answers[1].lower():
    money = money + 1000
    print("Correct! You earned $1000. Total money: $", money)
else:
    print("Wrong answer! The correct answer was:", answers[1])
print("-----------------------------------")
# --- QUESTION 3 ---
print("Question 3:", questions[2])
user = input("Enter your answer: ")
if user.lower() == answers[2].lower():
    money = money + 1000
    print("Correct! You earned $1000. Total money: $", money)
else:
    print("Wrong answer! The correct answer was:", answers[2])
print("-----------------------------------")
# --- QUESTION 4 ---
print("Question 4:", questions[3])
user = input("Enter your answer: ")
if user.lower() == answers[3].lower():
    money = money + 1000
    print("Correct! You earned $1000. Total money: $", money)
else:
    print("Wrong answer! The correct answer was:", answers[3])
print("-----------------------------------")
# --- QUESTION 5 ---
print("Question 5:", questions[4])
user = input("Enter your answer: ")
if user.lower() == answers[4].lower():
    money = money + 1000
    print("Correct! You earned $1000. Total money: $", money)
else:
    print("Wrong answer! The correct answer was:", answers[4])
# 3. Final closing message showing total prize money
print("\n=========================================")
print("GAME OVER! Total money you win: $", money)
print("=========================================")
# F Strings
letter="My name is{}and i am From {}"
country="Pakistan"
name="Hanzla"
# print(letter.format(name,country)) This is the old way to use format method
print(f"My name is {name} and I am from {country}")
print(f"My name is {{name}} and I am from {{country}}")
price=49.991
txt=f"for only {price:.2f} dollars!"
print(txt)
print(type(f"{2*30}"))
# Doc Strings
def square(n):
    """Take a number n,returns the square of n"""
    print(n**2)
square(3)
print(square.__doc__)
# It only work when we run the python file in terminal or command prompt because
#  it is not supported in jupyter notebook
# /Recursion/
# In Python, recursion is used when a function solves a problem by breaking it down
#  into smaller subproblems and calling itself to solve those subproblems. 
# It is a powerful alternative to loops
# (for and while) when handling tasks with a repetitive or nested structure
# factorial of a number is the product of all positive integers less than or equal to that number
# factorial(5)= 5*4*3*2*1
# factorial(4)= 4*3*2*1
# factorial(3)= 3*2*1
# factorial(2)= 2*1
# factorial(1)= 1
# factorial(0)= 1
# factorial(n)= n*factorial(n-1) 
def factorial(n):
    if n==0 or n==1:
        return 1
    else:
        return n * factorial(n-1)
print(factorial(5))
# 5*factorial(4)
# 5*4*factorial(3)
# 5*4*3*factorial(2)
# 5*4*3*2*factorial(1)
# 5*4*3*2*1
# Febonicchi Sequence
# f0=0
# f1=1
# f2=f0+f1 
def fibonacci_iterative(n):
    if n <= 0:
        return []
    elif n == 1:
        return [0]
    sequence = [0, 1]
    while len(sequence) < n:
        sequence.append(sequence[-1] + sequence[-2])
    return sequence
# Example: Get the first 10 numbers
print(fibonacci_iterative(10))
# Output: [0, 1, 1, 2, 3, 5, 8, 13, 21, 34}
# fn=f(n-1)+f(n-2)
# /Sets/
s={2,2,3,4,5,6,"Hanzla"}
print(s)
Hanzla=set()
print(type(Hanzla))
for value in s:
    print(value)
# In Sets order are not Maintain 
# Sets Methods
from logging import info


S1={1,2,5,6}
S2={3,6,7}
print(S1.union(S2))
S1.update(S2)
cities={"Tokyo","Lahore","Islamabad","Karachi"}
if "Islamabad" in cities:
    print("It is The Capital of Pakistan")
else:
    print("Nope")
# Important  
# cities.add("Chishtian")
# cities.remove("Tokyo") Its raise an error
# cities.discrad("Tokyo2")
cities.pop()
# del cities
# cities.clear() /Imp
cities2={"Karachi","Peshawar","Dubai"}
cities3=cities.union(cities2)
print(cities3)
cities4=cities.intersection(cities2)
print(cities4)
cities5=cities.symmetric_difference(cities2)
print(cities5)
#  cities5=cities.isdisjoint(cities2)
# cities5=cities.difference(cities2)
#  cities5=cities.issuperset(cities2),
# cities5=cities.issubset(cities2)
# Dictionaries/
dic={
    "Hanzla":"Human Being",
    "Spoon":"Object",
    7:"Hanzla",
    10:"Hamza"
}
print(dic["Hanzla"])
print(dic[7])
print(dic.get(10))
# Get do not throw error 
print(dic.keys())
for key in dic.keys():
    print(f"The value corresponding to the key {key} is {dic[key]}")
print(dic.items())
for key, value in dic.items():
    print(f"The value corresponding to the key {key} is {value}") 
# Dictionary Methods
ep={1:100,2:50,3:40,4:60}
ep2={5:10,6:75}
ep.update(ep2)
# ep.clear()
ep.pop(1)
ep.popitem()
# del ep
print(ep)
# for loop with else
for x in range(5):
    print("iteration no{}in for loop".format(x+1))
else:
    print("else block in loop")
    print("Out of loop")
# Example Another
# for i in range(5):
#     print(i)
# else:
#     print("Sorry I is over")
# # Else only works in loop when the loops end Not break 
# i=0
# while i<7:
#     print(i)
#     i=i+1
#     if i==5:
#         break
# else:
#     print("Sorry I is over")
# Exception Handling
a=input("Enter The Number:")
print(f"Multiplication Table of {a} is :")
try:
    a=int(a)
    for i in range(1,11):
        print(f"{int(a)} X{i}={int(a*i)}")
except:
    print("Invalid Input!!")
print("End Of Program")
try:
    num=int(input("Enter an Integer:"))
    b=[2,6]
    print(b[num])
except ValueError:
    print("Number is Not An integer")
except IndexError:
    print("Index Error")
# Final Keyword It is Always print where it is call in function or arnywhere 
# Important Interview Question
def func1():
    try:
        l=[1,2,3,4,5]
        i=int(input("Enter an Index:"))
        print(l[i])
        return 1
    except:
        print("Some error Occured")
        return 0
    finally:
        print("I am Always Executed")
x=func1()
print(x) 
# Raising custom Errors   
a=int(input("Enter a number between 1 and 10:"))
if a<1 or a>10:
    raise ValueError("The number is not in the range of 1 to 10")
class CustomError(Exception):
    pass
try:
    num=int(input("Enter a number:"))
    if num<0:
        raise CustomError("Negative numbers are not allowed")
except CustomError as e:
    print(f"Error: {e}")
# Custom Exception
# class CustomError(Exception):
#     # Code
#     pass
# try:
#         # Code that may raise an exception
#     except CustomError:
#    # Code
import os
st=input("Enter message: ")
words=st.split() 
try:
    coding=int(input("Enter 1 to code or 0 to decode: "))
    coding=True if (coding==1) else False
except ValueError:
        print("Invalid input. Please enter 1 to code or 0 to decode.")
print("Coding" )
if(coding): 
    nwords=[]
    for word in words:
        if(len(word)>=3):
            # Uses your imported os module to get 3 random characters
            r1=os.urandom(3).hex()[:3]
            r2=os.urandom(3).hex()[:3]
            stnew= r1+word[1:]+word[0] +r2
            nwords.append(stnew)
            print(" ".join(nwords))
        else:
            print(" ".join(nwords))
else:
    nwords = []
    for word in words:
        if(len(word)>=9):
            stnew= word[3:-3]
            stnew=stnew[-1]+stnew[:-1]
            nwords.append(stnew)
            print(" ".join(nwords))
        else:
            nwords.append(word[::-1])
    print(" ".join(nwords))
# It IS an Exercise 4 BY Code with HArry 
'''
print("Encoding and Decoding Program")
# /Exercise 4  I done this with the help of Ai but i tried it manually and I give all designs to AI /
try:
    # User se sirf message input lena
    message = input("Apna message likhein: ")
    # --- 1. ENCODE (Har lafz apne 3rd agle word se replace hoga) ---
    encoded = ""
    for char in message:
        if char.isalpha():
            start = ord('A') if char.isupper() else ord('a')
            # +3 ka matlab hai A banega D, B banega E
            encoded += chr((ord(char) - start + 3) % 26 + start)
        else:
            encoded += char
    print("Apka Secret Code:", encoded)
    print("-" * 30)
    # --- 2. DECODE OPTION (Aakhir mein 7 dabane par wapas banega) ---
    choice = input("Agar decode karna chahty hn to 7 likho: ")
    if choice == "7":
        decoded = ""
        for char in encoded:
            if char.isalpha():
                start = ord('A') if char.isupper() else ord('a')
                # Wapas laane ke liye -3 kiya hai
                decoded += chr((ord(char) - start - 3) % 26 + start)
            else:
                decoded += char
        print("Decoded Message:", decoded)
    else:
        print("Program khatam!")'''
# except Exception as e:
    # Agar koi bhi error aayega toh code crash nahi hoga, balki yeh message dikhayega
    # print("\nKuch ghalat hua ya program zabardasti band kiya gaya!")
# Short hand if else statements
a=10
b=20
print("A") if a>b else print("=") if a==b else print("B")
c=50 if a>b else 0
print(c)
# Enumerate Function
marks=[12,33,50,99,98,97]
for index, marks in enumerate(marks, start=1):
    print(marks)
    if( index == 3):
        print("Hanzla marks ")
        index=+1
# Virtual Environment Not need Now Later, when you start installing libraries like pygame,
#  Flask, Django, or requests, come back to virtual environments. 
# At that point, the concept will feel much more useful.We can make an NEw file and activate it 
# our new venv ready ANd we can install ANy libaraires in it and work like same 
# /Import/
import math
result=math.sqrt(9)
print(result)
from math import pi,exp
result=pi*exp(1)
print(result)
# from math import * Not Recomended
from math import floor as f
result=f(3)
print(result)
# print(dir(math)) It tells all the Functions in math We can also import any function
# from another file we save functions 
# 
# if __name__ == "__main__" 
import Paractice
Paractice.welcome() 
Paractice.ff()
# /////Os Module //////
#  It have so many functions to work with files and directories.
# I can explore it in future and I will make a file for it and I will learn it in future.
'''import os
if(not os.path.exists("Learning")):
    os.mkdir("Learning") 
for i in range(0,2):
    # os.mkdir(f"Learning/day{i+1}")
    # os.rename(f"Learning/day{i+1}",f"Learning/Bro{i+1}")
    folders=os.listdir("Learning")
print(folders)
for folders in folders:
    print(f"Folder Name is {folders}")
print(os.getcwd())
# print(os.remove("Learning/Bro1"))It is also an fuction to remove the file but it is not work in folder because it is not empty
'''
# Local and Global Variables
# A local variable is a variable that is defined within a function and can only be accessed within that function. 
# A global variable is a variable that is defined outside of any function and can be accessed from anywhere in the program.
"""x=4 Example
print(x)
def hello():
    x=5
    print(f"The Local x is: {x}")
    print("Hello Hanzla")
print(f"The Global x is: {x}")
hello()
x=5
print(f"The Global x is: {x}")
"""
x=10  # Global Variable

def my_function():
    global x
    x=4
    y=5  # Local variable
    print(y)
# my_function()
print(x)  # This will print the global variable x
# # print(y)  # This will raise an error because y is a local variable and is not accessible outside the function.
# # It's important to note that using global variables can make code harder to understand and maintain, so it's generally best to limit their use when possible.
'''
# # ///File IO ///
# # f=open("myfile.txt","r")
# # f=open("myfile.txt"rb)")
# # # r is default mode, so you can omit it. It is used to read the file.
# # # f=open("myfile.txt","a")
# # # f=open("myfile.txt","w")   
# # text=f.read()
# # print(text)
# # f.close()
# # f.create("HanzlaCoder.txt")
# # Writing to a file
# # f=open("myfile.txt","w")
# # f.write("Hanzla is a good boy\n")
# # f.close()
# # # With is a better way to open a file because it automatically closes the file after the block of code is executed.
# # # And it is also called context manager.
# # with open("myfile.txt","a")as f:   
# #     f.write("He is a good student\n")
# #     f.write("He is a good coder\n")
# #     f.write("He is a good programmer\n")

# # File Handling is best to use when i want to make Games and store the high score 
# # and other etc like marks of students and other things in file and read it when i want to use it.
# #  /////File Handling Methods/////
# 
# f=open("myfile.txt","r")
# i=0
# while True:
#     i=i+1
#     line=f.readline()
#     if not line:
#         break
#     m1=int(line.split(",")[0])
#     m2=int(line.split(",")[1])
#     m3=int(line.split(",")[2])
#     print(f"Marks of Student {i} in Math is :{m1*2}")
#     print(f"Marks of Student {i} in Physics is :{m2*2}")
#     print(f"Marks of Student {i} in Chemistry is :{m3*2}")
#     print(line) 
# f=open("myfile2.txt","w")
# lines=["Hanzla is a good boy\n","He is a good student\n","He is a good coder\n","He is a good programmer\n"]
# f.writelines(lines)
# f.close()
# //seek tell and other functions//'''
with open("paractice.txt","r")as f:
    print(type(f))
  # Move to the 10th byte in the file
    f.seek(10)
    print(f.tell())  # Print the current position in the file
  # Read the next 5 bytes
    data = f.read(5)
    print(data)
with open("paractice.txt","w")as f:
    f.write("Hello Hanzla")
    f.truncate(5)  # Truncate the file to 5 bytes
# # Allhumdulillah I have completed Half my Python Journey from zero to 51 DAys.



