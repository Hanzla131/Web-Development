a= input("Enter your Name:")
print("My Name is",a)
print("+")
try:   
    x=input("Enter Number:")
    y=input("Enter another Number:")
    print(int(x)+int(y))
except ValueError:
    print("❌ Oops! Please enter valid numbers.")
print("-")
try:
    s=input("Enter Number:")
    h=input("Enter another Number:")
    print(int(s)-int(h))
except ValueError:
    print("❌ Oops! Please enter valid numbers.")
print("*")
try:
    b=input("Enter Number:")
    c=input("Enter another Number:")
    print(int(b)*int(c))
except ValueError:
    print("❌ Oops! Please enter valid numbers.")
print("/")
try:
    d=input("Enter Number:")
    e=input("Enter another Number:")
    print(int(d)/int(e))
except ZeroDivisionError:
    print("❌ Oops! You can't divide by zero. Please Enter another number.")
    print("//")
try:
    f=input("Enter Number:")
    g=input("Enter another Number:")
    print(int(f)//int(g))
except ZeroDivisionError:
      print("❌ Oops! You can't divide by zero. Please Enter another number.")
      print("**")
i=input("Enter Number:")
j=input("Enter another Number:")
print(int(i)**int(j))
print("%")
try:
    k=input("Enter Number:")
    l=input("Enter another Number:")
    print(int(k)%int(l))
except ZeroDivisionError:
    print("❌ Oops! You can't divide by zero. Please Enter another number.")