#!/usr/bin/env python3
"""Works out an invoice's address with nothing but Python's standard library.

A second implementation, written from spec/README.md, so the format doesn't
depend on our TypeScript or on the Stellar SDK. No network.

  python3 spec/check.py                  checks every case in spec/vectors.json
  python3 spec/check.py "<invoice link>" says whether that invoice was edited
"""
import base64
import hashlib
import json
import pathlib
import struct
import sys

TESTNET = "Test SDF Network ; September 2015"
FACTORY = "CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK"
ACCOUNT, CONTRACT, MUXED_CONTRACT = 6 << 3, 2 << 3, 22 << 3  # SEP-23 version bytes: G, C, W


def sha(data):
    return hashlib.sha256(data).digest()


def crc(data):
    value = 0
    for byte in data:
        value ^= byte << 8
        for _ in range(8):
            value = (value << 1 ^ 0x1021 if value & 0x8000 else value << 1) & 0xFFFF
    return struct.pack("<H", value)


def strkey(version, payload):
    body = bytes([version]) + payload
    return base64.b32encode(body + crc(body)).decode().rstrip("=")


def unstrkey(text):
    raw = base64.b32decode(text + "=" * (-len(text) % 8))
    if strkey(raw[0], raw[1:-2]) != text:
        raise ValueError(f"not a Stellar address: {text}")
    return raw[0], raw[1:-2]


def sc_address(text):
    version, key = unstrkey(text)
    if version == ACCOUNT:
        return struct.pack(">II", 0, 0) + key
    if version == CONTRACT:
        return struct.pack(">I", 1) + key
    raise ValueError(f"not an account or a contract: {text}")


def details(invoice):
    fields = ["memoless-invoice-1"] + [invoice[k] for k in ("number", "from", "to", "concept", "parts", "secret")]
    if "website" in invoice:
        fields.append(invoice["website"])
    return sha(json.dumps(fields, separators=(",", ":"), ensure_ascii=False).encode())


def terms_xdr(invoice):
    """The contract's Terms struct as an ScVal map, keys in alphabetical order."""
    amount = sum(int(p) for p in invoice["parts"])
    values = [
        ("amount", struct.pack(">IqQ", 10, amount >> 64, amount & (2**64 - 1))),
        ("details", struct.pack(">II", 13, 32) + details(invoice)),
        ("due", struct.pack(">IQ", 5, invoice["due"])),
        ("payee", struct.pack(">I", 18) + sc_address(invoice["payee"])),
        ("token", struct.pack(">I", 18) + sc_address(invoice["token"])),
    ]
    out = struct.pack(">III", 17, 1, len(values))
    for name, value in values:
        out += struct.pack(">II", 15, len(name)) + name.encode().ljust((len(name) + 3) // 4 * 4, b"\0") + value
    return out


def invoice_address(invoice, factory=FACTORY, network=TESTNET):
    preimage = struct.pack(">I", 8) + sha(network.encode()) + struct.pack(">I", 0) + sc_address(factory)
    return strkey(CONTRACT, sha(preimage + sha(terms_xdr(invoice))))


def payment_address(contract, payment):
    return strkey(MUXED_CONTRACT, unstrkey(contract)[1] + struct.pack(">Q", payment))


def phone_code(address):
    """Twenty digits to read over the phone. Another invoice has others."""
    number = int.from_bytes(sha(b"memoless-phone-code-1" + address.encode())[:16], "big") % 10**20
    digits = f"{number:020d}"
    return " ".join(digits[i:i + 5] for i in range(0, 20, 5))


def read_link(text):
    code = text.split("#i=")[-1].strip()
    link = json.loads(base64.urlsafe_b64decode(code + "=" * (-len(code) % 4)))
    return link["invoice"], link["address"]


def check_vectors():
    data = json.loads(pathlib.Path(__file__).with_name("vectors.json").read_text("utf-8"))
    for case in data["valid"]:
        got = invoice_address(case["invoice"], data["factory"], data["network"])
        assert got == case["address"], f"{case['name']}: {got}"
        assert phone_code(got) == case["phone_code"], f"{case['name']}: {phone_code(got)}"
        for number, w in enumerate(case["payments"], 1):
            assert payment_address(got, number) == w, f"{case['name']}, payment {number}"
    for case in data["edited"]:
        got = invoice_address(case["invoice"], data["factory"], data["network"])
        assert got != case["address"], f"{case['name']}: an edit kept the address"
    real = data["mainnet"]
    got = invoice_address(real["invoice"], real["factory"], real["network"])
    assert got == real["address"] and payment_address(got, 1) == real["payments"][0], real["name"]
    for case in data["mainnet_more"]:
        other = invoice_address(case["invoice"], real["factory"], real["network"])
        assert other == case["address"], f"{case['name']}: {other}"
        assert [payment_address(other, n) for n in range(1, len(case["invoice"]["parts"]) + 1)] == case["payments"], case["name"]
    print(f"{len(data['valid'])} invoices give their address, {len(data['edited'])} edited ones don't.")
    print(f"The {1 + len(data['mainnet_more'])} paid on mainnet give theirs too. The first one: {got}")


def main():
    if len(sys.argv) < 2:
        return check_vectors()
    invoice, written = read_link(sys.argv[1])
    real = invoice_address(invoice)
    print(f"Written in the link:    {written}\nWhat the invoice gives: {real}")
    if real != written:
        sys.exit("Don't pay. This invoice was edited after it was made.")
    print(f"Not edited. It pays {invoice['payee']}.\nWhether that account is really theirs is a second question: call the business, on a number\nyou already had, and ask for the code of this invoice: {phone_code(real)}")


if __name__ == "__main__":
    main()
