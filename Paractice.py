def welcome():
    print("You are welcome from Hanzla")


if __name__ == "__main__":
    welcome()
def ff():
    try:
        a = int(input("Enter a number: "))
        if a == 7:
            print("Goat")
        else:
            print("Not Goat")
    except ValueError:
        print("Enter number")
ff()
