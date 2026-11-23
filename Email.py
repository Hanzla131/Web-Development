import smtplib
import time
from email.message import EmailMessage


# ============================================================
# GMAIL EMAIL SENDER — LEARNING PROJECT
# ============================================================

SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587


def send_email(sender, app_password, receiver, subject, message):

    email = EmailMessage()

    email["From"] = sender
    email["To"] = receiver
    email["Subject"] = subject

    email.set_content(message)

    with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:

        # Secure the connection
        server.starttls()

        # Login using Gmail App Password
        server.login(sender, app_password)

        # Send email
        server.send_message(email)


# ============================================================
# MAIN PROGRAM
# ============================================================

try:

    print("=" * 50)
    print("       PYTHON GMAIL EMAIL SENDER")
    print("=" * 50)

    # --------------------------------------------------------
    # ACCOUNT
    # --------------------------------------------------------

    sender = input(
        "\nEnter your Gmail address:"
    ).strip()

    app_password = input(
        "Enter your Gmail App Password: "
    ).strip()


    # --------------------------------------------------------
    # RECEIVER
    # --------------------------------------------------------

    receiver = input(
        "\nEnter receiver email: "
    ).strip()


    # --------------------------------------------------------
    # SUBJECT
    # --------------------------------------------------------

    subject = input(
        "Enter email subject: "
    ).strip()


    # --------------------------------------------------------
    # MESSAGE
    # --------------------------------------------------------

    print("\nEnter your message.")

    message = input(
        "Message: "
    )


    # --------------------------------------------------------
    # NUMBER OF EMAILS
    # --------------------------------------------------------

    count = int(
        input(
            "\nHow many times should it send? "
        )
    )


    # --------------------------------------------------------
    # SAFETY LIMIT
    # --------------------------------------------------------

    if count < 1:

        raise ValueError(
            "Number of emails must be at least 1."
        )

    # Keep this learning example intentionally small.
    if count > 10000000000:

        raise ValueError(
            "For this learning project, use 10000000000 or fewer."
        )


    # --------------------------------------------------------
    # CONFIRM
    # --------------------------------------------------------

    print("\n" + "=" * 50)

    print("EMAIL PREVIEW")
    print("=" * 50)

    print(f"From    : {sender}")
    print(f"To      : {receiver}")
    print(f"Subject : {subject}")
    print(f"Message : {message}")
    print(f"Count   : {count}")

    print("=" * 50)


    confirm = input(
        "\nSend these emails? (yes/no): "
    ).strip().lower()


    if confirm != "yes":

        print("\nCancelled.")

    else:

        print("\nStarting...\n")

        for number in range(1, count + 1):

            try:

                send_email(
                    sender,
                    app_password,
                    receiver,
                    subject,
                    message
                )

                print(
                    f"✓ Email {number}/{count} sent successfully."
                )

            except smtplib.SMTPAuthenticationError:

                print(
                    "\n✗ Gmail authentication failed."
                )

                print(
                    "Check your Gmail address and App Password."
                )

                break

            except smtplib.SMTPException as error:

                print(
                    f"\n✗ SMTP error: {error}"
                )

                break

            # Small delay between sends
            if number < count:

                time.sleep(0.5)


        print("\nFinished.")


# ============================================================
# ERROR HANDLING
# ============================================================

except ValueError as error:

    print(
        f"\nInput Error: {error}"
    )

except KeyboardInterrupt:

    print(
        "\n\nProgram stopped by user."
    )

except Exception as error:

    print(
        f"\nUnexpected error: {error}"
    )