import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";
import { options as mixedOptions } from "./b7_mixed.js";

export const options = { ...mixedOptions, thresholds: {
  ...mixedOptions.thresholds, checks: ["rate==1"],
} };
const base = __ENV.BASE_URL || "http://localhost:8080";
const tokens = new SharedArray("mixed-users", () => JSON.parse(open(__ENV.TOKEN_FILE)));
if (tokens.length !== 200) throw new Error("B7-W requires 200 customer tokens");
const terms = ["phở", "bún", "cơm", "trà", "gà"].map(s => encodeURIComponent(s));

export default function () {
  const opts = { headers: {
    Authorization: "Bearer " + tokens[(__VU - 1) % tokens.length],
    "Content-Type": "application/json",
  } };
  const roll = Math.random();
  if (roll < 0.60) {
    check(http.get(base + "/api/foods"), { menu: r => r.status === 200 });
  } else if (roll < 0.75) {
    const q = terms[Math.floor(Math.random() * terms.length)];
    check(http.get(base + "/api/foods/search?q=" + q), { search: r => r.status === 200 });
  } else if (roll < 0.85) {
    check(http.get(base + "/api/cart", opts), { cart: r => r.status === 200 });
  } else if (roll < 0.95) {
    check(http.get(base + "/api/orders?page=0&size=10", opts), { orders: r => r.status === 200 });
  } else {
    // One account per VU and at most one pending unit per customer.
    const item = { foodId: 14 + (__VU % 5), quantity: 1 };
    const add = http.post(base + "/api/cart/items", JSON.stringify(item), opts);
    if (check(add, { add: r => r.status === 200 })) {
      const body = { orderType: "DINE_IN", tableNumber: "T-" + __VU, paymentMethod: "CASH" };
      const order = http.post(base + "/api/orders", JSON.stringify(body), opts);
      if (check(order, { checkout: r => r.status === 201 })) {
        const cancel = http.del(base + "/api/orders/" + order.json("id"), null, opts);
        check(cancel, { refund: r => r.status === 200 && r.json("status") === "CANCELLED" });
      }
    }
  }
  sleep(0.05);
}
