import json
from pathlib import Path

target_dir = Path("Phase-2-Restaurant-Ordering-System-Project/target/benchmarks")
results_file = target_dir / "all_results.json"
b0_file = target_dir / "B0_summary.json"

results = []
if results_file.exists():
    with open(results_file, "r", encoding="utf-8") as f:
        results = json.load(f)

# If B0 is not first entry, load it
if not any(r["id"] == "B0" for r in results) and b0_file.exists():
    with open(b0_file, "r", encoding="utf-8") as f:
        d = json.load(f)
    metrics = d.get("metrics", {})
    http_reqs = metrics.get("http_reqs", {})
    duration = metrics.get("http_req_duration", {})
    failed = metrics.get("http_req_failed", {})
    b0_entry = {
        "id": "B0",
        "name": "Historical Replication (Foods+Search+Cart+Auth Loop)",
        "total_reqs": http_reqs.get("count", 0),
        "rps": http_reqs.get("rate", 0.0),
        "avg_ms": duration.get("avg", 0.0),
        "p50_ms": duration.get("med", 0.0),
        "p90_ms": duration.get("p(90)", 0.0),
        "p95_ms": duration.get("p(95)", 0.0),
        "p99_ms": duration.get("p(99)", duration.get("max", 0.0)),
        "max_ms": duration.get("max", 0.0),
        "fail_rate": failed.get("rate", 0.0) * 100,
    }
    results.insert(0, b0_entry)

with open(results_file, "w", encoding="utf-8") as f:
    json.dump(results, f, indent=2)

print(f"Total benchmarks recorded: {len(results)}")
for r in results:
    print(f"{r['id']:<4} | {r['name']:<50} | {r['rps']:>8.2f} RPS | P50={r['p50_ms']:>6.2f}ms | P95={r['p95_ms']:>6.2f}ms | P99={r['p99_ms']:>6.2f}ms | Fail={r['fail_rate']:>5.2f}%")
