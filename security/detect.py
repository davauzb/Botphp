#!/usr/bin/env python3
"""
IDOR / traversal / razvedka hujumini access-logdan topuvchi skript.

Ishlatish:
    python3 security/detect.py /var/log/nginx/access.log

Nginx standart (combined) log formatini kutadi:
    IP - - [vaqt] "METHOD /path HTTP/1.1" status size "ref" "user-agent"

Nimani belgilaydi:
  - IDOR-SCAN : bitta IP bitta endpoint shabloniga ko'p turli id bilan
  - TRAVERSAL : URL ichida ../  yoki kodlangan variantlari, /etc/, .env
  - RECON     : /openapi.json, /docs, /.env, /.git ga murojaat
  - BRUTE-404 : bitta IP qisqa vaqtda ko'p 404 oldi (id taxmin qilyapti)
"""
from __future__ import annotations

import re
import sys
from collections import defaultdict

LOG_RE = re.compile(
    r'(?P<ip>\S+) \S+ \S+ \[(?P<time>[^\]]+)\] '
    r'"(?P<method>\S+) (?P<path>\S+) [^"]*" (?P<status>\d{3}) \S+'
)

# Bir segment id'ga o'xshaydimi? (sof son, uzun hex/token, yoki harf+raqam aralash)
def _is_id(seg: str) -> bool:
    if not seg:
        return False
    if seg.isdigit():                       # 42, 1001
        return True
    if len(seg) >= 16:                      # uzun token
        return True
    has_d = any(c.isdigit() for c in seg)
    has_a = any(c.isalpha() for c in seg)
    if has_d and has_a and len(seg) >= 4:   # job123, a1b2c3
        return True
    if has_d and len(seg) >= 6 and all(c in "0123456789abcdefABCDEF-" for c in seg):
        return True                         # uuid/hex
    return False
TRAVERSAL = re.compile(r'(\.\./|\.\.%2f|%2e%2e|/etc/|\.env|\.\.\\)', re.I)
RECON = re.compile(r'/(openapi\.json|docs|redoc|\.env|\.git|robots\.txt)\b', re.I)

# chegaralar
IDOR_MIN_DISTINCT = 20   # bitta IP+endpoint bo'yicha shuncha turli id = shubhali
BRUTE_404_MIN = 15       # bitta IP shuncha 404 = id taxmin qilyapti


def template(path: str) -> str:
    path = path.split("?")[0]
    parts = path.split("/")
    out = ["{id}" if _is_id(p) else p for p in parts]
    return "/".join(out)


def main(logfile: str) -> int:
    # IP+endpoint -> turli id'lar to'plami
    idor = defaultdict(set)
    traversal = []
    recon = defaultdict(set)
    not_found = defaultdict(int)

    try:
        f = open(logfile, encoding="utf-8", errors="replace")
    except OSError as e:
        print(f"Log ochilmadi: {e}", file=sys.stderr)
        return 2

    with f:
        for line in f:
            m = LOG_RE.search(line)
            if not m:
                continue
            ip = m.group("ip")
            path = m.group("path")
            status = m.group("status")

            if TRAVERSAL.search(path):
                traversal.append((ip, path))
            if RECON.search(path):
                recon[ip].add(path.split("?")[0])
            if status == "404":
                not_found[ip] += 1

            tmpl = template(path)
            if tmpl != path:  # id bor edi
                idor[(ip, tmpl)].add(path)

    print("=" * 60)
    print("XAVFSIZLIK TAHLILI:", logfile)
    print("=" * 60)

    flagged = False

    # IDOR
    hits = [(ip, t, len(ids)) for (ip, t), ids in idor.items() if len(ids) >= IDOR_MIN_DISTINCT]
    if hits:
        flagged = True
        print("\n🔴 IDOR-SCAN (bitta IP ko'p turli id so'ragan):")
        for ip, t, n in sorted(hits, key=lambda x: -x[2]):
            print(f"   {ip:16}  {t:40}  {n} ta turli id")

    # Traversal
    if traversal:
        flagged = True
        print("\n🔴 PATH TRAVERSAL urinishi:")
        for ip, path in traversal[:30]:
            print(f"   {ip:16}  {path}")

    # Brute 404
    brute = [(ip, c) for ip, c in not_found.items() if c >= BRUTE_404_MIN]
    if brute:
        flagged = True
        print("\n🟠 KO'P 404 (id taxmin qilish belgisi):")
        for ip, c in sorted(brute, key=lambda x: -x[1])[:20]:
            print(f"   {ip:16}  {c} ta 404")

    # Recon
    if recon:
        print("\n🟡 RAZVEDKA (xarita/maxfiy yo'llarga murojaat):")
        for ip, paths in list(recon.items())[:20]:
            print(f"   {ip:16}  {', '.join(sorted(paths))}")

    if not flagged:
        print("\n✅ Aniq hujum naqshi topilmadi.")
    print()
    return 1 if flagged else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Ishlatish: python3 security/detect.py <access.log>")
        sys.exit(2)
    sys.exit(main(sys.argv[1]))
