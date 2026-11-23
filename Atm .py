import sqlite3
import hashlib
import secrets
import hmac
from datetime import datetime, date


# ============================================================
#                    CONFIGURATION
# ============================================================

DATABASE_NAME = "atm_database.db"

MAX_PIN_ATTEMPTS = 3
DAILY_WITHDRAWAL_LIMIT = 50000

# ATM cash denominations
ATM_NOTES = {
    5000: 10,
    1000: 30,
    500: 40,
    100: 50
}


# ============================================================
#                    HELPER FUNCTIONS
# ============================================================

def money(amount):
    return f"Rs. {amount:,.2f}"


def pause():
    input("\nPress ENTER to continue...")


def get_amount(prompt):
    while True:
        try:
            amount = int(input(prompt))

            if amount <= 0:
                print("❌ Amount must be greater than 0.")
                continue

            return amount

        except ValueError:
            print("❌ Please enter a valid number.")


def hash_pin(pin, salt=None):

    if salt is None:
        salt = secrets.token_bytes(16)

    password = pin.encode()

    hashed = hashlib.pbkdf2_hmac(
        "sha256",
        password,
        salt,
        100_000
    )

    return salt.hex(), hashed.hex()


def verify_pin(pin, stored_salt, stored_hash):

    salt = bytes.fromhex(stored_salt)

    _, new_hash = hash_pin(pin, salt)

    return hmac.compare_digest(
        new_hash,
        stored_hash
    )


def valid_pin(pin):

    return (
        len(pin) == 4
        and pin.isdigit()
    )


# ============================================================
#                    DATABASE CLASS
# ============================================================

class Database:

    def __init__(self):

        self.connection = sqlite3.connect(
            DATABASE_NAME
        )

        self.connection.row_factory = sqlite3.Row

        self.create_tables()

    # --------------------------------------------------------

    def create_tables(self):

        self.connection.execute("""
            CREATE TABLE IF NOT EXISTS accounts (

                account_number TEXT PRIMARY KEY,

                name TEXT NOT NULL,

                pin_salt TEXT NOT NULL,

                pin_hash TEXT NOT NULL,

                balance INTEGER NOT NULL DEFAULT 0,

                failed_attempts INTEGER NOT NULL DEFAULT 0,

                locked INTEGER NOT NULL DEFAULT 0,

                daily_withdrawn INTEGER NOT NULL DEFAULT 0,

                last_withdraw_date TEXT
            )
        """)

        self.connection.execute("""
            CREATE TABLE IF NOT EXISTS transactions (

                id INTEGER PRIMARY KEY AUTOINCREMENT,

                account_number TEXT NOT NULL,

                transaction_type TEXT NOT NULL,

                amount INTEGER NOT NULL,

                balance_after INTEGER NOT NULL,

                description TEXT,

                transaction_time TEXT NOT NULL
            )
        """)

        self.connection.commit()

    # --------------------------------------------------------

    def get_account(self, account_number):

        return self.connection.execute(
            """
            SELECT *
            FROM accounts
            WHERE account_number = ?
            """,
            (account_number,)
        ).fetchone()

    # --------------------------------------------------------

    def create_account(
        self,
        account_number,
        name,
        pin,
        balance
    ):

        salt, hashed = hash_pin(pin)

        try:

            self.connection.execute(
                """
                INSERT INTO accounts
                (
                    account_number,
                    name,
                    pin_salt,
                    pin_hash,
                    balance
                )
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    account_number,
                    name,
                    salt,
                    hashed,
                    balance
                )
            )

            self.connection.commit()

            return True

        except sqlite3.IntegrityError:

            return False

    # --------------------------------------------------------

    def update_account(
        self,
        account_number,
        **values
    ):

        if not values:
            return

        columns = ", ".join(
            f"{key} = ?"
            for key in values
        )

        parameters = list(values.values())

        parameters.append(account_number)

        self.connection.execute(
            f"""
            UPDATE accounts
            SET {columns}
            WHERE account_number = ?
            """,
            parameters
        )

        self.connection.commit()

    # --------------------------------------------------------

    def add_transaction(
        self,
        account_number,
        transaction_type,
        amount,
        balance_after,
        description
    ):

        self.connection.execute(
            """
            INSERT INTO transactions
            (
                account_number,
                transaction_type,
                amount,
                balance_after,
                description,
                transaction_time
            )
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                account_number,
                transaction_type,
                amount,
                balance_after,
                description,
                datetime.now().strftime(
                    "%Y-%m-%d %H:%M:%S"
                )
            )
        )

        self.connection.commit()

    # --------------------------------------------------------

    def get_transactions(
        self,
        account_number,
        limit=10
    ):

        return self.connection.execute(
            """
            SELECT *
            FROM transactions
            WHERE account_number = ?
            ORDER BY id DESC
            LIMIT ?
            """,
            (
                account_number,
                limit
            )
        ).fetchall()

    # --------------------------------------------------------

    def close(self):

        self.connection.close()


# ============================================================
#                    ATM CASH SYSTEM
# ============================================================

class ATMCash:

    def __init__(self):

        self.notes = ATM_NOTES.copy()

    # --------------------------------------------------------

    def total_cash(self):

        return sum(
            denomination * quantity
            for denomination, quantity
            in self.notes.items()
        )

    # --------------------------------------------------------

    def calculate_notes(self, amount):

        remaining = amount
        selected = {}

        for denomination in sorted(
            self.notes.keys(),
            reverse=True
        ):

            available = self.notes[denomination]

            count = min(
                remaining // denomination,
                available
            )

            if count > 0:

                selected[denomination] = count

                remaining -= (
                    denomination * count
                )

        if remaining != 0:
            return None

        return selected

    # --------------------------------------------------------

    def can_dispense(self, amount):

        return (
            self.calculate_notes(amount)
            is not None
        )

    # --------------------------------------------------------

    def dispense(self, amount):

        selected = self.calculate_notes(amount)

        if selected is None:
            return None

        for denomination, count in selected.items():

            self.notes[denomination] -= count

        return selected

    # --------------------------------------------------------

    def display_cash(self):

        print("\n" + "=" * 45)
        print("                 ATM CASH")
        print("=" * 45)

        for denomination in sorted(
            self.notes.keys(),
            reverse=True
        ):

            print(
                f"Rs. {denomination:<5}"
                f" : {self.notes[denomination]} notes"
            )

        print("-" * 45)

        print(
            f"Total Cash: "
            f"{money(self.total_cash())}"
        )


# ============================================================
#                    BANK ACCOUNT
# ============================================================

class BankAccount:

    def __init__(self, database, account_number):

        self.db = database
        self.account_number = account_number

    # --------------------------------------------------------

    @property
    def data(self):

        return self.db.get_account(
            self.account_number
        )

    # --------------------------------------------------------

    @property
    def name(self):

        return self.data["name"]

    # --------------------------------------------------------

    @property
    def balance(self):

        return self.data["balance"]

    # --------------------------------------------------------

    def login(self):

        account = self.data

        if account is None:

            print("❌ Account not found.")
            return False

        if account["locked"]:

            print("\n🔒 ACCOUNT LOCKED")
            print(
                "Too many incorrect PIN attempts."
            )
            return False

        for attempt in range(
            MAX_PIN_ATTEMPTS
        ):

            pin = input(
                "Enter your 4-digit PIN: "
            ).strip()

            if verify_pin(
                pin,
                account["pin_salt"],
                account["pin_hash"]
            ):

                self.db.update_account(
                    self.account_number,
                    failed_attempts=0
                )

                return True

            remaining = (
                MAX_PIN_ATTEMPTS
                - attempt
                - 1
            )

            if remaining > 0:

                print(
                    f"❌ Incorrect PIN."
                    f" {remaining} attempt(s) left."
                )

            else:

                self.db.update_account(
                    self.account_number,
                    locked=1
                )

                print(
                    "\n🔒 Account has been locked."
                )

        return False

    # --------------------------------------------------------

    def check_balance(self):

        print("\n" + "=" * 50)
        print("                 BALANCE")
        print("=" * 50)

        print(
            f"Account : {self.account_number}"
        )

        print(
            f"Name    : {self.name}"
        )

        print(
            f"Balance : {money(self.balance)}"
        )

    # --------------------------------------------------------

    def deposit(self):

        amount = get_amount(
            "\nEnter deposit amount: Rs. "
        )

        new_balance = (
            self.balance + amount
        )

        self.db.update_account(
            self.account_number,
            balance=new_balance
        )

        self.db.add_transaction(
            self.account_number,
            "DEPOSIT",
            amount,
            new_balance,
            "Cash deposit"
        )

        print("\n✅ Deposit successful.")

        print(
            f"Deposited   : {money(amount)}"
        )

        print(
            f"New Balance : {money(new_balance)}"
        )

    # --------------------------------------------------------

    def withdraw(self, atm):

        amount = get_amount(
            "\nEnter withdrawal amount: Rs. "
        )

        # Check balance
        if amount > self.balance:

            print(
                "\n❌ Insufficient funds."
            )

            return

        # Check daily limit
        account = self.data

        today = str(date.today())

        if account["last_withdraw_date"] != today:

            daily_withdrawn = 0

        else:

            daily_withdrawn = (
                account["daily_withdrawn"]
            )

        if (
            daily_withdrawn + amount
            > DAILY_WITHDRAWAL_LIMIT
        ):

            remaining = (
                DAILY_WITHDRAWAL_LIMIT
                - daily_withdrawn
            )

            print(
                "\n❌ Daily withdrawal limit exceeded."
            )

            print(
                f"Remaining limit: "
                f"{money(remaining)}"
            )

            return

        # Check ATM cash
        if not atm.can_dispense(amount):

            print(
                "\n❌ ATM cannot dispense this amount."
            )

            print(
                "Try another amount."
            )

            return

        # Calculate notes
        notes = atm.dispense(amount)

        new_balance = (
            self.balance - amount
        )

        new_daily_amount = (
            daily_withdrawn + amount
        )

        self.db.update_account(
            self.account_number,
            balance=new_balance,
            daily_withdrawn=new_daily_amount,
            last_withdraw_date=today
        )

        self.db.add_transaction(
            self.account_number,
            "WITHDRAWAL",
            amount,
            new_balance,
            "ATM cash withdrawal"
        )

        print("\n" + "=" * 50)
        print("             CASH DISPENSED")
        print("=" * 50)

        for denomination, count in notes.items():

            print(
                f"Rs. {denomination:,}"
                f" × {count}"
            )

        print("-" * 50)

        print(
            f"Amount      : {money(amount)}"
        )

        print(
            f"New Balance : {money(new_balance)}"
        )

        print("=" * 50)

    # --------------------------------------------------------

    def transfer(self):

        receiver_number = input(
            "\nEnter receiver account number: "
        ).strip()

        if receiver_number == self.account_number:

            print(
                "❌ You cannot transfer to yourself."
            )

            return

        receiver = self.db.get_account(
            receiver_number
        )

        if receiver is None:

            print(
                "❌ Receiver account not found."
            )

            return

        print("\nReceiver Information")
        print("-" * 30)

        print(
            f"Name    : {receiver['name']}"
        )

        print(
            f"Account : {receiver['account_number']}"
        )

        confirmation = input(
            "\nConfirm receiver? (Y/N): "
        ).strip().lower()

        if confirmation != "y":

            print(
                "❌ Transfer cancelled."
            )

            return

        amount = get_amount(
            "Enter transfer amount: Rs. "
        )

        if amount > self.balance:

            print(
                "❌ Insufficient funds."
            )

            return

        sender_balance = (
            self.balance - amount
        )

        receiver_balance = (
            receiver["balance"] + amount
        )

        self.db.update_account(
            self.account_number,
            balance=sender_balance
        )

        self.db.update_account(
            receiver_number,
            balance=receiver_balance
        )

        self.db.add_transaction(
            self.account_number,
            "TRANSFER",
            amount,
            sender_balance,
            f"Transfer to {receiver_number}"
        )

        self.db.add_transaction(
            receiver_number,
            "RECEIVED",
            amount,
            receiver_balance,
            f"Received from {self.account_number}"
        )

        print("\n" + "=" * 50)
        print("             TRANSFER SUCCESSFUL")
        print("=" * 50)

        print(
            f"Receiver : {receiver['name']}"
        )

        print(
            f"Amount   : {money(amount)}"
        )

        print(
            f"Balance  : {money(sender_balance)}"
        )

    # --------------------------------------------------------

    def mini_statement(self):

        transactions = (
            self.db.get_transactions(
                self.account_number,
                10
            )
        )

        print("\n" + "=" * 100)
        print("                    MINI STATEMENT")
        print("=" * 100)

        if not transactions:

            print("No transactions available.")

            return

        print(
            f"{'DATE':<20}"
            f"{'TYPE':<15}"
            f"{'AMOUNT':<18}"
            f"{'BALANCE':<18}"
            f"DESCRIPTION"
        )

        print("-" * 100)

        for transaction in reversed(
            transactions
        ):

            print(
                f"{transaction['transaction_time']:<20}"
                f"{transaction['transaction_type']:<15}"
                f"{money(transaction['amount']):<18}"
                f"{money(transaction['balance_after']):<18}"
                f"{transaction['description']}"
            )

        print("=" * 100)

    # --------------------------------------------------------

    def change_pin(self):

        account = self.data

        current_pin = input(
            "\nEnter current PIN: "
        ).strip()

        if not verify_pin(
            current_pin,
            account["pin_salt"],
            account["pin_hash"]
        ):

            print(
                "❌ Current PIN is incorrect."
            )

            return

        new_pin = input(
            "Enter new 4-digit PIN: "
        ).strip()

        if not valid_pin(new_pin):

            print(
                "❌ PIN must contain exactly "
                "4 digits."
            )

            return

        if new_pin == current_pin:

            print(
                "❌ New PIN must be different."
            )

            return

        confirm = input(
            "Confirm new PIN: "
        ).strip()

        if new_pin != confirm:

            print(
                "❌ PINs do not match."
            )

            return

        salt, hashed = hash_pin(
            new_pin
        )

        self.db.update_account(
            self.account_number,
            pin_salt=salt,
            pin_hash=hashed
        )

        print(
            "\n✅ PIN changed successfully."
        )

    # --------------------------------------------------------

    def account_details(self):

        account = self.data

        print("\n" + "=" * 50)
        print("                ACCOUNT DETAILS")
        print("=" * 50)

        print(
            f"Account Number : "
            f"{account['account_number']}"
        )

        print(
            f"Account Holder : "
            f"{account['name']}"
        )

        print(
            f"Balance        : "
            f"{money(account['balance'])}"
        )

        status = (
            "LOCKED"
            if account["locked"]
            else "ACTIVE"
        )

        print(
            f"Status         : {status}"
        )

        print(
            f"Daily Limit    : "
            f"{money(DAILY_WITHDRAWAL_LIMIT)}"
        )


# ============================================================
#                    ATM APPLICATION
# ============================================================

class ATMApplication:

    def __init__(self):

        self.db = Database()

        self.atm = ATMCash()

        self.current_account = None

        self.create_demo_accounts()

    # ----------------------