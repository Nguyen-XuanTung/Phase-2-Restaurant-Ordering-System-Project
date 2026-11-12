import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "10s", target: 20 },
    { duration: "20s", target: 50 },
    { duration: "20s", target: 100 },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<300", "p(99)<600"],
    http_req_failed: ["rate<0.01"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:8080";

export function setup() {
  const users = [
    "an.customer@byteme.example",
    "binh.customer@byteme.example",
    "chi.customer@byteme.example",
  ];
  const tokens = [];
  for (const email of users) {
    const res = http.post(
      `${BASE_URL}/api/auth/token`,
      JSON.stringify({ email, password: "ByteMeDemo!2026" }),
      { headers: { "Content-Type": "application/json" } }
    );
    if (res.status === 200) {
      tokens.push(JSON.parse(res.body).accessToken);
    }
  }
  return { tokens };
}

export default function (data) {
  if (!data.tokens || data.tokens.length === 0) return;
  const token = data.tokens[__VU % data.tokens.length];
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const action = Math.random();
  if (action < 0.5) {
    const resGet = http.get(`${BASE_URL}/api/cart`, { headers });
    check(resGet, { "GET /api/cart status is 200": (r) => r.status === 200 });
  } else {
    const foodId = Math.floor(Math.random() * 18) + 1;
    const resPost = http.post(
      `${BASE_URL}/api/cart/items`,
      JSON.stringify({ foodId, quantity: 1 }),
      { headers }
    );
    check(resPost, { "POST /api/cart/items status is 200": (r) => r.status === 200 });
  }

  sleep(0.05);
}
