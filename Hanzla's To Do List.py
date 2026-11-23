tasks = []

while True:
    print("\n" + "=" * 50)
    print("          📝 HANZLA'S TO DO LIST")
    print("=" * 50)

    if len(tasks) == 0:
        print("No Tasks Available!")
    else:
        print("Your Tasks:")
        for i, task in enumerate(tasks, start=1):
            print(f"{i}. {task[0]}  [{task[1]}]")

    print("\n" + "-" * 50)
    print("1. Add Task")
    print("2. Edit Task")
    print("3. Delete Task")
    print("4. Mark Completed")
    print("5. Mark Pending")
    print("6. Search Task")
    print("7. Total Tasks")
    print("8. Delete All Tasks")
    print("9. Exit")
    print("-" * 50)

    choice = input("Enter your choice: ")

    # Add Task
    if choice == "1":
        name = input("Enter Task Name: ")
        tasks.append([name, "Pending"])
        print("✅ Task Added Successfully!")

    # Edit Task
    elif choice == "2":
        if len(tasks) == 0:
            print("No Tasks Available!")
        else:
            num = int(input("Enter Task Number: "))
            if 1 <= num <= len(tasks):
                new_name = input("Enter New Task Name: ")
                tasks[num - 1][0] = new_name
                print("✅ Task Updated!")
            else:
                print("Invalid Task Number!")

    # Delete Task
    elif choice == "3":
        if len(tasks) == 0:
            print("No Tasks Available!")
        else:
            num = int(input("Enter Task Number: "))
            if 1 <= num <= len(tasks):
                deleted = tasks.pop(num - 1)
                print(f"'{deleted[0]}' Deleted Successfully!")
            else:
                print("Invalid Task Number!")

    # Mark Completed
    elif choice == "4":
        if len(tasks) == 0:
            print("No Tasks Available!")
        else:
            num = int(input("Enter Task Number: "))
            if 1 <= num <= len(tasks):
                tasks[num - 1][1] = "Completed"
                print("✅ Task Marked Completed!")
            else:
                print("Invalid Task Number!")

    # Mark Pending
    elif choice == "5":
        if len(tasks) == 0:
            print("No Tasks Available!")
        else:
            num = int(input("Enter Task Number: "))
            if 1 <= num <= len(tasks):
                tasks[num - 1][1] = "Pending"
                print("⏳ Task Marked Pending!")
            else:
                print("Invalid Task Number!")

    # Search Task
    elif choice == "6":
        search = input("Enter Task Name: ").lower()
        found = False

        for i, task in enumerate(tasks, start=1):
            if search in task[0].lower():
                print(f"{i}. {task[0]} [{task[1]}]")
                found = True

        if not found:
            print("Task Not Found!")

    # Total Tasks
    elif choice == "7":
        completed = 0

        for task in tasks:
            if task[1] == "Completed":
                completed += 1

        print("Total Tasks:", len(tasks))
        print("Completed:", completed)
        print("Pending:", len(tasks) - completed)

    # Delete All
    elif choice == "8":
        confirm = input("Are you sure? (yes/no): ").lower()

        if confirm == "yes":
            tasks.clear()
            print("🗑 All Tasks Deleted!")

    # Exit
    elif choice == "9":
        print("Thank You For Using Hanzla's To Do List!")
        break

    else:
        print("Invalid Choice! Please Try Again.")