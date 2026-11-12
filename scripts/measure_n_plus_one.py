import urllib.request
import json
import subprocess

def get_mysql_questions():
    cmd = ["docker", "exec", "byteme-bench-mysql", "mysql", "-uroot", "-proot-only", "-sse", "SHOW GLOBAL STATUS LIKE 'Questions';"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    for line in res.stdout.splitlines():
        if "Questions" in line:
            return int(line.split()[1])
    return 0

# 1. Login employee (Huong)
login_req = urllib.request.Request(
    "http://localhost:8080/api/auth/token",
    data=json.dumps({"email": "huong.employee@byteme.example", "password": "ByteMeDemo!2026"}).encode(),
    headers={"Content-Type": "application/json"}
)
res = urllib.request.urlopen(login_req)
token = json.loads(res.read())["accessToken"]

q_before = get_mysql_questions()

# 2. Call GET /api/orders
orders_req = urllib.request.Request(
    "http://localhost:8080/api/orders?page=0&size=20",
    headers={"Authorization": f"Bearer {token}"}
)
res_orders = urllib.request.urlopen(orders_req)
orders_data = json.loads(res_orders.read())

q_after = get_mysql_questions()
num_queries = q_after - q_before

print(f"Orders count returned: {len(orders_data['content'])}")
print(f"Total elements: {orders_data['totalElements']}")
print(f"MySQL Questions count delta: {num_queries}")
