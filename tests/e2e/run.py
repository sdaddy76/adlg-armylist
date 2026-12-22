"""Esegue tutte le prove nel browser (Playwright) contro il sito servito in locale su :8771.
Ogni prova stampa "errs [...]": fallisce se compaiono errori JavaScript o un'eccezione Python."""
import glob, os, subprocess, sys, time, socket

here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(os.path.dirname(here))
def up():
    try: socket.create_connection(("localhost", 8771), 1).close(); return True
    except OSError: return False
srv = None
if not up():
    srv = subprocess.Popen([sys.executable, "-m", "http.server", "8771"], cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        if up(): break
        time.sleep(0.1)
bad = []
def once(f):
    try: out = subprocess.run([sys.executable, f], capture_output=True, text=True, timeout=300); out = out.stdout + out.stderr
    except subprocess.TimeoutExpired: return False, "timeout"
    errs = [l for l in out.splitlines() if l.startswith("errs ")]
    return bool(errs and all(l.strip() == "errs []" for l in errs)), out
for f in sorted(glob.glob(os.path.join(here, "t*.py"))):
    name = os.path.basename(f)
    # i server di GitHub a volte sono lenti e una prova scade per tempo: si riprova fino a 2 volte prima di darla per fallita
    for attempt in range(3):
        ok, out = once(f)
        if ok: break
        if attempt < 2: print("RIPROVO " + name)
    print(("OK  " if ok else "ERR ") + name + ("" if ok else "\n" + out[-1500:]))
    if isinstance(out, str): print("\n".join(l for l in out.splitlines() if l.startswith("DIAG"))[:20000])
    if not ok: bad.append((name, out[-300:]))
if srv: srv.terminate()
print(f"\n{len(bad)} prove fallite" if bad else "\nTutte le prove sono passate")
sys.exit(1 if bad else 0)
