# """Secret language example for two people using a shared key."""

# import string


# def build_secret_alphabet(key: str) -> str:
#     """Build a substitution alphabet from a shared secret key."""
#     key = key.lower()
#     alphabet = string.ascii_lowercase
#     secret_chars = []

#     for ch in key:
#         if ch in alphabet and ch not in secret_chars:
#             secret_chars.append(ch)

#     for ch in alphabet:
#         if ch not in secret_chars:
#             secret_chars.append(ch)

#     return "".join(secret_chars)


# def encode_message(message: str, key: str) -> str:
#     """Encode a message into the secret language."""
#     secret_alphabet = build_secret_alphabet(key)
#     normal_alphabet = string.ascii_lowercase
#     encoded = []

#     for ch in message:
#         if ch.isalpha():
#             is_upper = ch.isupper()
#             mapped = secret_alphabet[normal_alphabet.index(ch.lower())]
#             encoded.append(mapped.upper() if is_upper else mapped)
#         elif ch.isdigit():
#             # optional digit shifting by the key length
#             encoded.append(str((int(ch) + len(key)) % 10))
#         else:
#             encoded.append(ch)

#     return "".join(encoded)


# def decode_message(secret_message: str, key: str) -> str:
#     """Decode a secret message using the same shared key."""
#     secret_alphabet = build_secret_alphabet(key)
#     normal_alphabet = string.ascii_lowercase
#     decoded = []

#     for ch in secret_message:
#         if ch.isalpha():
#             is_upper = ch.isupper()
#             mapped = normal_alphabet[secret_alphabet.index(ch.lower())]
#             decoded.append(mapped.upper() if is_upper else mapped)
#         elif ch.isdigit():
#             decoded.append(str((int(ch) - len(key)) % 10))
#         else:
#             decoded.append(ch)

#     return "".join(decoded)


# def main() -> None:
#     shared_key = "hanzla"  # change this to your own secret key

#     print("Secret Language Example")
#     print("Shared key:", shared_key)
#     print()

#     original = "Hello, this is our secret code 123!"
#     secret = encode_message(original, shared_key)
#     revealed = decode_message(secret, shared_key)

#     print("Original:", original)
#     print("Encoded :", secret)
#     print("Decoded :", revealed)

#     if original == revealed:
#         print("\nSuccess: only users with the same key can decode the message.")
#     else:
#         print("\nSomething went wrong. Check the key and message.")


# if __name__ == "__main__":
#     main()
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
